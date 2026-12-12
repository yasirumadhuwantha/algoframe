"""Bounded per-instance limits, optional shared Redis limits, and private diagnostics."""
import hashlib
import hmac
import ipaddress
import json
import math
import os
import threading
import time
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler

EVENT_NAMES = frozenset(('LCP', 'INP', 'CLS', 'simulation_ms', 'simulation_failed', 'client_error'))

class WindowLimiter:
    def __init__(self, max_keys=4096):
        self.entries = {}
        self.max_keys = max_keys
        self.lock = threading.Lock()

    def take(self, key, limit, now=None):
        now = time.monotonic() if now is None else now
        with self.lock:
            for old in [k for k, (_, end) in self.entries.items() if end <= now]:
                del self.entries[old]
            count, end = self.entries.get(key, (0, now + 60))
            if key not in self.entries and len(self.entries) >= self.max_keys:
                return 60
            if count >= limit:
                return max(1, math.ceil(end - now))
            self.entries[key] = (count + 1, end)
            return 0

limiter = WindowLimiter()
simulation_slots = threading.BoundedSemaphore(4)

def client_key(headers, peer):
    # Forwarded headers are authoritative only behind Vercel's trusted boundary.
    if os.environ.get('VERCEL') == '1':
        candidate = headers.get('x-forwarded-for', '').split(',')[0].strip()
        try:
            return str(ipaddress.ip_address(candidate))
        except ValueError:
            pass
    return peer

def check_origin(origin, host):
    if not origin:
        return True  # Non-browser API clients remain supported.
    try:
        parsed = urlsplit(origin)
        return parsed.scheme in ('http', 'https') and parsed.netloc == host and not parsed.username
    except ValueError:
        return False

def validate_events(payload):
    if not isinstance(payload, dict) or set(payload) != {'events'} or not isinstance(payload['events'], list) or not 1 <= len(payload['events']) <= 10:
        raise ValueError('Use a bounded diagnostic event batch')
    for event in payload['events']:
        if not isinstance(event, dict) or set(event) != {'name', 'value'} or not isinstance(event['name'], str) or event['name'] not in EVENT_NAMES:
            raise ValueError('Use a supported diagnostic event')
        value = event['value']
        if type(value) not in (int, float) or not math.isfinite(value) or not 0 <= value <= 600000:
            raise ValueError('Use a finite diagnostic measurement')
    return payload['events']

def record(event, **fields):
    print(json.dumps({'event': event, **fields}, separators=(',', ':'), allow_nan=False), flush=True)

class LimitUnavailable(Exception):
    pass

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def rate_limit(key, scope, limit):
    url = os.environ.get('UPSTASH_REDIS_REST_URL')
    token = os.environ.get('UPSTASH_REDIS_REST_TOKEN')
    secret = os.environ.get('RATE_LIMIT_SECRET')
    if not url and not token:
        return limiter.take(f'{scope}:{key}', limit)
    # Configured shared protection fails closed rather than silently losing limits.
    if not url or not token or not secret or len(secret) < 32 or urlsplit(url).scheme != 'https':
        raise LimitUnavailable()
    digest = hmac.new(secret.encode(), key.encode(), hashlib.sha256).hexdigest()
    script = "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],60) end; return {n,redis.call('TTL',KEYS[1])}"
    command = ['EVAL', script, '1', f'algoframe:{scope}:{digest}', str(limit)]
    try:
        request = Request(url.rstrip('/'), data=json.dumps(command).encode(), headers={'Authorization': f'Bearer {token}', 'Content-Type': 'application/json'})
        with build_opener(NoRedirect).open(request, timeout=1.5) as response:
            data = json.loads(response.read(4096))['result']
        count, ttl = data
        if type(count) is not int or type(ttl) is not int or ttl < 0:
            raise ValueError()
        return max(1, min(60, ttl)) if count > limit else 0
    except Exception:
        record('rate_limit_unavailable')
        raise LimitUnavailable() from None
