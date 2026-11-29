"""Vercel native Python health function."""

from python_engine.http_api import JsonHandler


class handler(JsonHandler):
    def do_GET(self):
        self.send_json({"ok": True, "engine": "python3"})
