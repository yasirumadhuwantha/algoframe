import unittest
import json
import threading
from http.server import ThreadingHTTPServer
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from api.simulate import handler as SimulationHandler
from api.telemetry import handler as TelemetryHandler
from unittest.mock import patch
from python_engine.protection import WindowLimiter, validate_events, client_key, check_origin

class LaunchProtectionTests(unittest.TestCase):
    def test_windows_expire_and_unknown_clients_cannot_evict_active_limits(self):
        limiter=WindowLimiter(max_keys=2)
        self.assertEqual(limiter.take('one',2,now=0),0)
        self.assertEqual(limiter.take('one',2,now=1),0)
        self.assertGreater(limiter.take('one',2,now=2),0)
        self.assertEqual(limiter.take('two',2,now=2),0)
        self.assertGreater(limiter.take('three',2,now=2),0)
        self.assertEqual(limiter.take('one',2,now=61),0)

    def test_diagnostics_allow_numbers_and_codes_never_arbitrary_payloads(self):
        self.assertEqual(validate_events({'events':[{'name':'LCP','value':1500}]}),[{'name':'LCP','value':1500}])
        for data in [{'events':[{'name':'LCP','value':float('nan')}]},{'events':[{'name':'arbitrary','value':1}]},{'events':[{'name':'LCP','value':10,'url':'secret'}]},{'events':[]},{'events':[{'name':'CLS','value':True}]}]:
            with self.assertRaises(ValueError):validate_events(data)

    def test_forwarded_identity_only_trusted_on_vercel_and_origins_are_checked(self):
        with patch.dict('os.environ',{'VERCEL':''}):
            self.assertEqual(client_key({'x-forwarded-for':'8.8.8.8'},'127.0.0.1'),'127.0.0.1')
        with patch.dict('os.environ',{'VERCEL':'1'}):
            self.assertEqual(client_key({'x-forwarded-for':'8.8.8.8'},'127.0.0.1'),'8.8.8.8')
        self.assertTrue(check_origin(None,'localhost:3000'))
        self.assertTrue(check_origin('https://algoframe.yasiru.dev','algoframe.yasiru.dev'))
        self.assertFalse(check_origin('https://evil.test','algoframe.yasiru.dev'))

class SharedLimitTests(unittest.TestCase):
    def test_atomic_shared_window_uses_hmac_keys_and_bounded_fail_closed_errors(self):
        from python_engine.protection import rate_limit, LimitUnavailable
        from unittest.mock import MagicMock
        response=MagicMock();response.__enter__.return_value.read.return_value=b'{"result":[121,13]}'
        with patch.dict('os.environ',{'UPSTASH_REDIS_REST_URL':'https://example.upstash.io','UPSTASH_REDIS_REST_TOKEN':'fixture-token','RATE_LIMIT_SECRET':'x'*32}):
            with patch('python_engine.protection.build_opener') as opener:
                opener.return_value.open.return_value=response
                self.assertEqual(rate_limit('8.8.8.8','simulate',120),13)
                command=opener.return_value.open.call_args.args[0].data.decode()
                self.assertNotIn('8.8.8.8',command)
                self.assertIn('EVAL',command)
            with patch('python_engine.protection.build_opener',side_effect=OSError),patch('python_engine.protection.record'):
                with self.assertRaises(LimitUnavailable):rate_limit('8.8.8.8','simulate',120)

class LaunchHTTPTests(unittest.TestCase):
    def request(self, handler, payload, origin=None):
        server=ThreadingHTTPServer(('127.0.0.1',0),handler)
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        try:
            headers={'Content-Type':'application/json'}
            if origin:headers['Origin']=origin
            request=Request(f'http://127.0.0.1:{server.server_port}/api',data=b'' if payload is None else json.dumps(payload).encode(),headers=headers)
            try:response=urlopen(request,timeout=5)
            except HTTPError as error:response=error
            with response:return response.status,json.load(response),response.headers
        finally:server.shutdown();server.server_close();thread.join()

    def test_rate_limit_returns_retry_after_before_running_python(self):
        with patch('python_engine.http_api.rate_limit',return_value=17),patch('python_engine.http_api.simulate') as simulate,patch('python_engine.http_api.record') as record:
            status,body,headers=self.request(SimulationHandler,None)
        self.assertEqual(status,429);self.assertEqual(headers['Retry-After'],'17');simulate.assert_not_called()
        self.assertEqual(record.call_args.kwargs['status'],429)

    def test_shared_limit_outage_fails_closed(self):
        from python_engine.protection import LimitUnavailable
        with patch('python_engine.http_api.rate_limit',side_effect=LimitUnavailable),patch('python_engine.http_api.simulate') as simulate,patch('python_engine.http_api.record'):
            status,body,headers=self.request(SimulationHandler,None)
        self.assertEqual(status,503);self.assertEqual(headers['Retry-After'],'5');simulate.assert_not_called()

    def test_telemetry_drops_unknown_fields_and_foreign_origins_without_logging_them(self):
        with patch('api.telemetry.rate_limit',return_value=0),patch('api.telemetry.record') as record:
            self.assertEqual(self.request(TelemetryHandler,{'events':[{'name':'LCP','value':100}]})[0],200)
            record.assert_called_once_with('client_metric',name='LCP',value=100)
            record.reset_mock()
            self.assertEqual(self.request(TelemetryHandler,{'events':[{'name':'LCP','value':100,'url':'private'}]})[0],400)
            self.assertEqual(self.request(TelemetryHandler,None,'https://evil.test')[0],403)
            record.assert_not_called()
