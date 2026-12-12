"""Standard-library HTTP boundary for native Python deployment functions.

Only repository-owned examples execute. Request data never becomes source code.
Local Express development continues to use the CLI.
"""

from http.server import BaseHTTPRequestHandler
import json
import math
import time
from urllib.parse import parse_qs, urlsplit

from .binary_tree import generate_binary_tree_insert_trace
from .doubly_linked_list import generate_doubly_linked_insert_trace
from .dynamic_array import generate_dynamic_array_insert_trace
from .learning import OPERATIONS, generate_learning_trace
from .singly_linked_list import generate_singly_linked_insert_trace
from .protection import client_key, check_origin, rate_limit, record, simulation_slots, LimitUnavailable


MAX_REQUEST_BYTES = 100 * 1024
# Leave headroom below Vercel's 4.5 MB non-streaming response limit.
MAX_RESPONSE_BYTES = 4 * 1024 * 1024
NUMBER_PARAMETERS = ("insertValue", "insertIndex", "capacity", "payloadValue", "frontIndex", "targetVertex")


class RequestError(ValueError):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def integer(value):
    # JSON 1.0 is the same integer input as 1 in the existing JavaScript API.
    if type(value) not in (int, float) or not math.isfinite(value) or value != int(value) or abs(value) > 1_000_000:
        raise ValueError("Use integers between -1000000 and 1000000")
    return int(value)


def reject_constant(_value):
    raise ValueError("Use valid JSON numbers")


def query_integer(value):
    try:
        return integer(float(value))
    except (ValueError, OverflowError):
        raise ValueError("Use integer query parameters between -1000000 and 1000000") from None


def query_payload(path):
    if len(path.encode("utf-8")) > MAX_REQUEST_BYTES:
        raise RequestError("Request is too large", 413)
    query = parse_qs(urlsplit(path).query, keep_blank_values=True, max_num_fields=32)
    if any(len(values) != 1 for values in query.values()):
        raise ValueError("Use each query parameter once")
    payload = {key: values[0] for key, values in query.items()}
    if "values" in payload:
        payload["values"] = [query_integer(value.strip()) for value in payload["values"].split(",")] if payload["values"].strip() else []
    for name in NUMBER_PARAMETERS:
        if name in payload:
            payload[name] = query_integer(payload[name])
    if "edges" in payload:
        try:
            payload["edges"] = json.loads(payload["edges"], parse_constant=reject_constant)
        except (ValueError, RecursionError):
            raise ValueError("Use a JSON array of graph edges") from None
    return payload


def simulate(payload):
    structure = payload.get("structure", "singly_linked_list")
    learning = "operation" in payload
    if not isinstance(structure, str):
        raise ValueError("Choose a supported data structure")
    if structure not in OPERATIONS:
        if learning:
            raise ValueError("Choose a supported data structure")
        structure = "singly_linked_list"
    operation = payload.get("operation")
    if learning and (not isinstance(operation, str) or operation not in OPERATIONS[structure]):
        raise ValueError("Choose a valid operation")
    values = payload.get("values")
    if "values" in payload:
        if not isinstance(values, list) or len(values) > 24:
            raise ValueError("Use at most 24 integer values")
        values = [integer(value) for value in values]
    numbers = {name: integer(payload[name]) for name in NUMBER_PARAMETERS if name in payload}
    capacity = numbers.get("capacity", 6)
    if not 1 <= capacity <= 32:
        raise ValueError("Use capacity between 1 and 32")
    edges = payload.get("edges")
    if "edges" in payload:
        if not isinstance(edges, list) or len(edges) > 48 or any(not isinstance(edge, list) or len(edge) != 2 for edge in edges):
            raise ValueError("Use at most 48 edges with two integer endpoints each")
        edges = [[integer(endpoint) for endpoint in edge] for edge in edges]
    value, index = numbers.get("insertValue", 67), numbers.get("insertIndex", 2)
    if learning:
        return generate_learning_trace(
            structure, operation, values=values, value=value, index=index, capacity=capacity,
            front=numbers.get("frontIndex", 0), payload=numbers.get("payloadValue", 99),
            edges=edges, target=numbers.get("targetVertex", 1),
        ).to_dict()
    # The original CLI treats an empty legacy values array as its default sample.
    arguments = {"initial_values": values or None, "insert_value": value}
    if structure == "binary_tree":
        trace = generate_binary_tree_insert_trace(**arguments)
    elif structure == "dynamic_array":
        trace = generate_dynamic_array_insert_trace(**arguments, insert_index=index, capacity=capacity)
    elif structure in ("singly_linked_list", "doubly_linked_list"):
        generator = generate_singly_linked_insert_trace if structure == "singly_linked_list" else generate_doubly_linked_insert_trace
        trace = generator(**arguments, insert_index=index)
    else:
        raise ValueError("Choose an operation for this structure")
    return trace.to_dict()


class JsonHandler(BaseHTTPRequestHandler):
    """Shared response/error handling; no request contents are logged."""

    def log_message(self, _format, *args):
        pass

    def send_json(self, body, status=200):
        encoded = json.dumps(body, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode("utf-8")
        if status == 200 and len(encoded) > MAX_RESPONSE_BYTES:
            status = 400
            encoded = b'{"error":"Trace is too large; use fewer input values"}'
        self.response_status = status
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if getattr(self, 'retry_after', 0):
            self.send_header('Retry-After', str(self.retry_after))
        if status == 405:
            self.send_header("Allow", ", ".join(method for method in ("GET", "POST") if hasattr(self, f"do_{method}")))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(encoded)

    def send_error(self, code, message=None, explain=None):
        self.send_json({"error": "Method not allowed" if code == 501 else "Request could not be processed"}, 405 if code == 501 else code)

    def run_simulation(self, payload_factory):
        started = time.monotonic()
        acquired = False
        status = 200
        try:
            if not check_origin(self.headers.get('Origin'), self.headers.get('Host')):
                raise RequestError('Origin is not allowed', 403)
            self.retry_after = rate_limit(client_key(self.headers, self.client_address[0]), 'simulate', 120)
            if self.retry_after:
                raise RequestError('Too many operations. Please wait and try again.', 429)
            acquired = simulation_slots.acquire(blocking=False)
            if not acquired:
                self.retry_after = 2
                raise RequestError('The simulator is busy. Please try again.', 503)
            self.send_json(simulate(payload_factory()))
        except RequestError as error:
            status = error.status
            self.send_json({"error": str(error)}, error.status)
        except ValueError as error:
            status = 400
            # Validation messages come from this boundary or repository examples.
            self.send_json({"error": str(error) if len(str(error)) < 200 else "Check your input values"}, 400)
        except OverflowError:
            status = 400
            self.send_json({"error": "Use integers between -1000000 and 1000000"}, 400)
        except LimitUnavailable:
            status = 503
            self.retry_after = 5
            self.send_json({'error': 'The simulator is temporarily unavailable. Please try again.'}, 503)
        except Exception:
            status = 500
            self.send_json({"error": "Simulation could not be completed"}, 500)
        finally:
            if acquired:
                simulation_slots.release()
            record('simulation', status=getattr(self, 'response_status', status), duration_ms=round((time.monotonic() - started) * 1000))

    def read_payload(self):
        if self.headers.get("Transfer-Encoding"):
            raise RequestError("Transfer encoding is not supported")
        if self.headers.get_content_type() != "application/json":
            raise RequestError("Send an application/json request", 415)
        lengths = self.headers.get_all("Content-Length", [])
        if len(lengths) != 1 or not lengths[0].isdigit():
            raise RequestError("Provide a valid Content-Length")
        length = int(lengths[0])
        if length > MAX_REQUEST_BYTES:
            raise RequestError("Request is too large", 413)
        try:
            payload = json.loads(self.rfile.read(length), parse_constant=reject_constant)
        except (ValueError, UnicodeError, RecursionError):
            raise RequestError("Send a valid JSON object") from None
        if not isinstance(payload, dict):
            raise RequestError("Send a JSON object")
        return payload
