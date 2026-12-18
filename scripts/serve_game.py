"""Serve the game locally, including parallel module and sprite requests."""

import sys
import webbrowser
from functools import partial
from http.client import HTTPConnection
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class GameServer(ThreadingHTTPServer):
    request_queue_size = 128
    # Windows otherwise allows two servers to listen on the same port.
    allow_reuse_address = sys.platform != "win32"


class GameHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    handler = partial(GameHandler, directory=str(root))
    address = ("127.0.0.1", 8081)
    url = "http://127.0.0.1:8081/"
    try:
        server = GameServer(address, handler)
    except OSError:
        # A second launch should open the existing game, not start a rival server.
        if "--open" not in sys.argv:
            raise
        conn = HTTPConnection(*address, timeout=2)
        try:
            conn.request("GET", "/index.html")
            response = conn.getresponse()
            index = (root / "index.html").read_bytes()
            if response.status != 200 or response.read(len(index) + 1) != index:
                raise SystemExit("Port 8081 is in use by another application.")
        finally:
            conn.close()
        webbrowser.open(url)
        sys.exit(0)
    with server:
        print(f"Serving {url} (Ctrl+C to stop)", flush=True)
        if "--open" in sys.argv:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
