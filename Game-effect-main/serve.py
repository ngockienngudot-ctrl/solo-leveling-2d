#!/usr/bin/env python3
"""Zero-dependency multi-threaded local HTTP server for PixelFX Studio."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import urllib.parse
import webbrowser

ROOT = Path(__file__).resolve().parent

MIME_MAP = {
    ".html": "text/html; charset=utf-8",
    ".htm": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".woff2": "font/woff2",
    ".woff": "font/woff",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".gif": "image/gif",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".mp4": "video/mp4",
    ".md": "text/plain; charset=utf-8",
}


class PixelFxHandler(SimpleHTTPRequestHandler):
    """Serve repo files with explicit ES-module MIME types and no-store caching."""

    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        **MIME_MAP,
        "": "application/octet-stream",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def guess_type(self, path):
        ext = Path(urllib.parse.urlsplit(path).path).suffix.lower()
        if ext in MIME_MAP:
            return MIME_MAP[ext]
        return super().guess_type(path)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlsplit(self.path)
        if parsed.path == "/":
            self.send_response(302)
            self.send_header("Location", "/viewer/")
            self.end_headers()
            return
        super().do_GET()

    def do_HEAD(self):
        parsed = urllib.parse.urlsplit(self.path)
        if parsed.path == "/":
            self.send_response(302)
            self.send_header("Location", "/viewer/")
            self.end_headers()
            return
        super().do_HEAD()

    def log_message(self, format, *args):
        pass


def start_server(preferred_port=8080, open_browser=False):
    server = None
    port = preferred_port
    for offset in range(20):
        candidate = preferred_port + offset
        try:
            server = ThreadingHTTPServer(("127.0.0.1", candidate), PixelFxHandler)
            port = candidate
            break
        except OSError:
            continue
    if server is None:
        raise RuntimeError(f"Could not bind any port starting at {preferred_port}")

    url = f"http://127.0.0.1:{port}/viewer/"
    print(f"PixelFX Studio running at: {url}", flush=True)
    if open_browser:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    args = sys.argv[1:]
    open_flag = "--open" in args
    port_args = [a for a in args if a != "--open"]
    port = int(port_args[0]) if port_args else 8080
    start_server(port, open_browser=open_flag)
