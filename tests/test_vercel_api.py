"""Real HTTP contracts for the native Python deployment handlers."""

import json
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from threading import Thread
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from api.health import handler as HealthHandler
from api.simulate import handler as SimulationHandler


class VercelApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.servers = []
        for handler in (HealthHandler, SimulationHandler):
            server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            cls.servers.append((server, thread))
        cls.health = f"http://127.0.0.1:{cls.servers[0][0].server_port}/api/health"
        cls.simulate = f"http://127.0.0.1:{cls.servers[1][0].server_port}/api/simulate"

    @classmethod
    def tearDownClass(cls):
        for server, thread in cls.servers:
            server.shutdown()
            server.server_close()
            thread.join()

    def request(self, payload=None, *, query="", raw=None, method=None, health=False):
        data = json.dumps(payload).encode() if payload is not None else raw
        request = Request((self.health if health else self.simulate) + query,
                          data=data, method=method,
                          headers={"Content-Type": "application/json"})
        try:
            response = urlopen(request, timeout=10)
        except HTTPError as error:
            response = error
        with response:
            self.assertEqual(response.headers.get_content_type(), "application/json")
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            return response.status, json.load(response)

    def test_health_executes_python(self):
        status, body = self.request(health=True)
        self.assertEqual(status, 200)
        self.assertTrue(body["ok"])
        self.assertEqual(body["engine"], "python3")

    def test_definition_and_operation_for_all_lessons(self):
        cases = (
            ("dynamic_array", "delete", [7, 8], {"insertIndex": 0}, [8]),
            ("singly_linked_list", "insert", [7, 8], {"insertIndex": 1, "insertValue": 9}, [7, 9, 8]),
            ("doubly_linked_list", "delete", [7, 8], {"insertIndex": 0}, [8]),
            ("stack", "push", [], {"insertValue": 7}, [7]),
            ("queue", "dequeue", [7, 8], {}, [8]),
            ("binary_tree", "delete", [4, 2, 6], {"insertValue": 4}, [6, 2]),
            ("hash_table", "insert", [1, 6], {"insertValue": 11, "capacity": 5}, [1, 6, 11]),
            ("graph", "add_edge", [0, 1], {"edges": [], "insertValue": 0, "targetVertex": 1}, [0, 1]),
        )
        for structure, operation, values, params, expected in cases:
            with self.subTest(structure=structure):
                status, trace = self.request({"structure": structure, "operation": "define", "values": []})
                self.assertEqual(status, 200)
                self.assertEqual(trace["metadata"]["final_values"], [])
                status, trace = self.request({"structure": structure, "operation": operation, "values": values, **params})
                self.assertEqual(status, 200)
                self.assertEqual(trace["metadata"]["final_values"], expected)
                self.assertTrue(trace["python_code"])
                self.assertIn("auxiliary_space", trace["analysis"])
                self.assertEqual([step["step_index"] for step in trace["steps"]], list(range(1, len(trace["steps"]) + 1)))
                if structure == "graph":
                    self.assertEqual(trace["metadata"]["edges"], [[0, 1]])

    def test_get_empty_values_negative_integer_and_graph_edges(self):
        for query, expected in (
            ("?structure=stack&operation=push&values=&insertValue=-7", [-7]),
            ("?structure=dynamic_array&operation=delete&values=-7,8&insertIndex=0", [8]),
            ("?structure=graph&operation=bfs&values=0,1&edges=%5B%5B0,1%5D%5D&insertValue=0", [0, 1]),
        ):
            with self.subTest(query=query):
                status, trace = self.request(query=query)
                self.assertEqual(status, 200)
                self.assertEqual(trace["metadata"]["final_values"], expected)

    def test_integral_json_numbers_and_useful_engine_errors(self):
        status, trace = self.request({"structure": "stack", "operation": "push", "values": [], "insertValue": 7.0})
        self.assertEqual(status, 200)
        self.assertEqual(trace["metadata"]["final_values"], [7])
        status, body = self.request({"structure": "stack", "operation": "pop", "values": []})
        self.assertEqual(status, 400)
        self.assertIn("empty", body["error"].lower())

    def test_legacy_insertions(self):
        for structure in ("singly_linked_list", "doubly_linked_list", "dynamic_array", "binary_tree"):
            with self.subTest(structure=structure):
                status, trace = self.request({"structure": structure})
                self.assertEqual(status, 200)
                self.assertEqual(trace["structure"], structure)
                self.assertTrue(trace["steps"])
        status, trace = self.request(query="?structure=dynamic_array&values=10,20&insertValue=99&insertIndex=1&capacity=4")
        self.assertEqual(status, 200)
        self.assertEqual([node["val"] for node in trace["steps"][-1]["nodes"] if node["val"] is not None], [10, 99, 20])

    def test_invalid_inputs_are_clean_json_errors(self):
        valid = {"structure": "dynamic_array", "operation": "define", "values": [1]}
        invalid = (
            {**valid, "structure": "unknown"}, {**valid, "structure": []},
            {**valid, "operation": "unknown"}, {**valid, "operation": {}},
            {**valid, "values": "bad"}, {**valid, "values": [True]},
            {**valid, "values": [1.5]}, {**valid, "values": [1] * 25},
            {**valid, "values": [1000001]}, {**valid, "capacity": 1000000},
            {**valid, "insertIndex": False}, {**valid, "insertValue": "2"},
            {"structure": "stack", "operation": "pop", "values": []},
            {"structure": "graph", "operation": "define", "values": [0, 1], "edges": [[0, 99]]},
            {"structure": "graph", "operation": "define", "values": [0, 1], "edges": "bad"},
            {**valid, "edges": [[0, 1]] * 49},
            {"structure": "dynamic_array", "capacity": 1000000},
        )
        for payload in invalid:
            with self.subTest(payload=payload):
                status, body = self.request(payload)
                self.assertEqual(status, 400)
                self.assertIsInstance(body["error"], str)
                self.assertNotIn("Traceback", body["error"])
        for query in ("?operation=define&values=1.5", "?operation=define&edges=oops", "?operation=define&values=1&values=2"):
            self.assertEqual(self.request(query=query)[0], 400)

    def test_malformed_and_oversized_bodies(self):
        for raw in (b"{", b"[]", b"null", b"", b'{"values":[NaN]}'):
            self.assertEqual(self.request(raw=raw, method="POST")[0], 400)
        # A declared oversized body must be rejected before the server reads it.
        # Sending the body anyway can cause the stdlib test server to reset TCP
        # when closing with unread bytes; Vercel buffers the incoming body.
        connection = HTTPConnection("127.0.0.1", self.servers[1][0].server_port, timeout=5)
        try:
            connection.putrequest("POST", "/api/simulate")
            connection.putheader("Content-Type", "application/json")
            connection.putheader("Content-Length", str(100 * 1024 + 1))
            connection.endheaders()
            response = connection.getresponse()
            self.assertEqual(response.status, 413)
            self.assertIn("error", json.loads(response.read()))
        finally:
            connection.close()

    def test_unsupported_methods_and_internal_errors(self):
        self.assertEqual(self.request(method="PUT")[0], 405)
        with patch("python_engine.http_api.generate_learning_trace", side_effect=RuntimeError("private path/token")):
            status, body = self.request({"structure": "stack", "operation": "define", "values": []})
        self.assertEqual(status, 500)
        self.assertNotIn("private", body["error"])

    def test_response_budget_returns_json_error(self):
        with patch("python_engine.http_api.MAX_RESPONSE_BYTES", 512):
            status, body = self.request({"structure": "stack", "operation": "define", "values": []})
        self.assertEqual(status, 400)
        self.assertIn("fewer", body["error"])


if __name__ == "__main__":
    unittest.main()
