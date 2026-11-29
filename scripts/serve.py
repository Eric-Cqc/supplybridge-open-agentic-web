#!/usr/bin/env python3
"""Serve five independent local origins with CORS for public agent artifacts."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
import threading, os
ROOT=Path(__file__).resolve().parents[1]
SITES={"buyer":8100,"supplier_alpha":8101,"supplier_beta":8102,"quality":8103,"logistics":8104}
class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        if self.path.endswith((".json",".network.json")) or self.path.endswith("/"):
            self.send_header("Access-Control-Allow-Origin","*")
            self.send_header("Access-Control-Allow-Methods","GET, OPTIONS")
            self.send_header("Access-Control-Allow-Headers","Content-Type")
        super().end_headers()
    def do_OPTIONS(self):
        self.send_response(204); self.end_headers()
if __name__=="__main__":
    servers=[]
    for site,port in SITES.items():
        directory=ROOT/"sites"/site
        server=ThreadingHTTPServer(("127.0.0.1",port),partial(Handler,directory=str(directory)))
        t=threading.Thread(target=server.serve_forever,daemon=True);t.start();servers.append(server)
        print(f"{site}: http://127.0.0.1:{port}/")
    print("Press Ctrl+C to stop.")
    try:
        threading.Event().wait()
    except KeyboardInterrupt:
        for server in servers: server.shutdown()
