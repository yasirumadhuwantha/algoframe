"""Vercel native Python simulation function, sharing the local engine."""

from python_engine.http_api import JsonHandler, query_payload


class handler(JsonHandler):
    def do_GET(self):
        self.run_simulation(lambda: query_payload(self.path))

    def do_POST(self):
        self.run_simulation(self.read_payload)
