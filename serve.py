"""Local-only development server for the NORDEK HUB prototype."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import webbrowser

ROOT = Path(__file__).resolve().parent
HOST, PORT = "127.0.0.1", 8765
URL = f"http://{HOST}:{PORT}/"
ALLOWED = {"/", "/index.html", "/assets/styles.css", "/assets/core.js",
           "/assets/app.js", "/assets/simulation.js"}

class Handler(SimpleHTTPRequestHandler):
    def _allowed(self):
        if urlsplit(self.path).path not in ALLOWED:
            self.send_error(404)
            return False
        return True

    def do_GET(self):
        if self._allowed():
            super().do_GET()

    def do_HEAD(self):
        if self._allowed():
            super().do_HEAD()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

def main():
    try:
        server = ThreadingHTTPServer((HOST, PORT), partial(Handler, directory=str(ROOT)))
    except OSError as exc:
        print(f"Unable to start {URL}: {exc}")
        print("Close any existing NORDEK server or other app using port 8765, then retry.")
        return 1
    with server:
        print(f"NORDEK HUB: {URL}")
        print("Keep this window open. Press Ctrl+C to stop.")
        try:
            if not webbrowser.open(URL):
                print(f"Open {URL} manually in your browser.")
        except Exception:
            print(f"Open {URL} manually in your browser.")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
