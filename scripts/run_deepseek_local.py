#!/usr/bin/env python3
"""Run the SupplyBridge demo and a local, bounded DeepSeek connection."""

import argparse
import getpass
import http.client
import json
from pathlib import Path
import re
import signal
import subprocess
import sys
import tempfile
import threading
import time
import warnings
from functools import partial
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


ROOT = Path(__file__).resolve().parents[1]
BUYER = "http://127.0.0.1:8100"
PROVIDER = "api.deepseek.com"
MODEL = "deepseek-flash"
ENDPOINT = "/v1/chat/completions"
MAX_BYTES = 64 * 1024
MAX_TOKENS = 768
STREAM_SECONDS = 90


def upstream_request(api_key, body):
    connection = http.client.HTTPSConnection(PROVIDER, timeout=30)
    try:
        connection.request("POST", "/chat/completions", body=body, headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "Accept": "text/event-stream",
        })
        return connection, connection.getresponse()
    except BaseException:
        connection.close()
        raise


class Router(BaseHTTPRequestHandler):
    def setup(self):
        self.request.settimeout(5)
        super().setup()

    def log_message(self, format, *args):
        pass

    def allowed(self):
        return (self.path == ENDPOINT and self.headers.get("Origin") == BUYER
                and self.headers.get("Host") == f"127.0.0.1:{self.server.server_port}"
                and "Authorization" not in self.headers)

    def respond(self, status, text="", stream=False):
        self.send_response(status)
        if self.headers.get("Origin") == BUYER:
            self.send_header("Access-Control-Allow-Origin", BUYER)
            self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Vary", "Origin")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", "text/event-stream" if stream else "text/plain; charset=utf-8")
        if not stream:
            body = text.encode()
            self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if not stream and body:
            self.wfile.write(body)

    def do_OPTIONS(self):
        self.respond(204 if self.allowed() else 403)

    def do_POST(self):
        if not self.allowed():
            self.respond(403, "The local demonstration accepts only the SupplyBridge buyer page.")
            return
        if self.headers.get_content_type() != "application/json" or "Transfer-Encoding" in self.headers:
            self.respond(415, "Expected a JSON request with a known size.")
            return
        lengths = self.headers.get_all("Content-Length", [])
        if len(lengths) != 1 or not re.fullmatch(r"[0-9]{1,6}", lengths[0]) or not 0 < int(lengths[0]) <= MAX_BYTES:
            self.respond(413, "Request exceeds the demonstration input limit.")
            return
        try:
            body = json.loads(self.rfile.read(int(lengths[0])))
        except (ValueError, OSError):
            self.respond(400, "Invalid chat input.")
            return
        if (not isinstance(body, dict) or body.get("model") != MODEL or body.get("stream") is not True
                or not isinstance(body.get("messages"), list) or not body["messages"]):
            self.respond(400, "Expected a streaming DeepSeek Flash chat request.")
            return
        payload = {key: body[key] for key in ("messages", "tools", "tool_choice") if key in body}
        payload.update(model=MODEL, stream=True, max_tokens=MAX_TOKENS, thinking={"type": "disabled"})
        with self.server.call_lock:
            if self.server.stopping.is_set():
                self.respond(503, "This local test session is stopping.")
                return
            if self.server.calls_left == 0:
                self.respond(429, "This local test session reached its request limit.")
                return
            self.server.calls_left -= 1
            self.forward(json.dumps(payload).encode())

    def forward(self, payload):
        deadline = time.monotonic() + STREAM_SECONDS
        try:
            connection, result = self.server.send_upstream(payload)
        except (OSError, http.client.HTTPException):
            self.respond(502, "Could not connect to DeepSeek.")
            return
        try:
            if result.status != 200:
                status = result.status if result.status in (400, 401, 402, 403, 429) else 502
                self.respond(status, f"DeepSeek declined the request (HTTP {result.status}).")
                return
            if result.headers.get_content_type() != "text/event-stream":
                self.respond(502, "DeepSeek did not return a streaming response.")
                return
            self.respond(200, stream=True)
            while time.monotonic() < deadline and not self.server.stopping.is_set():
                chunk = result.read1(4096)
                if not chunk:
                    break
                self.wfile.write(chunk)
                self.wfile.flush()
        except (OSError, http.client.HTTPException):
            return
        finally:
            connection.close()


def open_router(port, calls, send_upstream):
    router = ThreadingHTTPServer(("127.0.0.1", port), Router)
    router.calls_left = calls
    router.call_lock = threading.Lock()
    router.stopping = threading.Event()
    router.send_upstream = send_upstream
    return router


def main():
    signal.signal(signal.SIGINT, signal.default_int_handler)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--requests", type=int, choices=tuple(range(1, 41)), default=16,
                        metavar="1-40", help="maximum provider requests in this run (default 16)")
    args = parser.parse_args()
    if not sys.stdin.isatty():
        parser.exit(2, "Run this command in a private interactive Terminal window.\n")
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", getpass.GetPassWarning)
            api_key = getpass.getpass("DeepSeek API key (hidden input): ").strip()
    except (EOFError, getpass.GetPassWarning, KeyboardInterrupt):
        parser.exit(2, "Key entry ended without an interactive hidden input.\n")
    if not api_key or not re.fullmatch(r"[!-~]+", api_key):
        parser.exit(2, "A valid single-line API key is required.\n")

    with tempfile.TemporaryDirectory(prefix="supplybridge-deepseek-") as temp:
        generated = Path(temp) / "demo"
        with open_router(0, args.requests, partial(upstream_request, api_key)) as router:
            subprocess.run([sys.executable, str(ROOT / "scripts/build-site-config.py"), "--output", str(generated),
                            "--judge-router", f"http://127.0.0.1:{router.server_port}/v1", "--judge-model", MODEL], check=True)
            worker = threading.Thread(target=router.serve_forever, daemon=True)
            worker.start()
            launcher = None
            try:
                launcher = subprocess.Popen(["bash", str(ROOT / "scripts/run-local.sh"), str(generated / "sites")],
                                            start_new_session=True)
                return launcher.wait()
            except KeyboardInterrupt:
                return 130
            finally:
                router.stopping.set()
                if launcher and launcher.poll() is None:
                    launcher.terminate()
                    launcher.wait()
                router.shutdown()
                worker.join()


if __name__ == "__main__":
    sys.exit(main())
