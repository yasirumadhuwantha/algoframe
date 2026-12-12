"""Numeric-only, same-origin diagnostic batches; no user payloads or identifiers."""
from python_engine.http_api import JsonHandler, RequestError
from python_engine.protection import check_origin, client_key, rate_limit, validate_events, record, LimitUnavailable

class handler(JsonHandler):
    def do_POST(self):
        try:
            if not check_origin(self.headers.get('Origin'), self.headers.get('Host')):
                raise RequestError('Origin is not allowed', 403)
            retry = rate_limit(client_key(self.headers, self.client_address[0]), 'telemetry', 30)
            if retry:
                self.retry_after = retry
                raise RequestError('Please wait before sending more diagnostics', 429)
            if int(self.headers.get('Content-Length', '0')) > 2048:
                raise RequestError('Diagnostic batch is too large', 413)
            events = validate_events(self.read_payload())
            for event in events:
                record('client_metric', name=event['name'], value=event['value'])
            self.send_json({'ok': True})
        except RequestError as error:
            self.send_json({'error': str(error)}, error.status)
        except (ValueError, OverflowError):
            self.send_json({'error': 'Use a valid diagnostic batch'}, 400)
        except LimitUnavailable:
            self.retry_after = 5
            self.send_json({'error': 'Diagnostics are temporarily unavailable'}, 503)
