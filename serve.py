"""Loopback-only NORDEK prototype server. No API or operational data."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import json
import os
import re
import webbrowser

ROOT = Path(__file__).resolve().parent
HOST = "127.0.0.1"
STATIC = {"/", "/index.html", "/assets/index.html", "/assets/manifest.json",
          "/assets/styles.css", "/assets/core.js", "/assets/app.js",
          "/assets/navigation.js", "/assets/simulation.js", "/assets/operations.js", "/assets/catalogue.js", "/assets/guided.js", "/assets/field-flow.js", "/assets/workspace.js", "/assets/uat-feedback.js"}
SVG_PATH = re.compile(r"assets/(?:branding|icons/(?:portals|hub|field|executive|control-studio|actions|plc-symbols))/[a-z0-9-]+\.svg")

def allowed_paths(root):
    manifest = json.loads((root / "assets/manifest.json").read_text(encoding="utf-8"))
    items = [entry["path"] for group in manifest["icons"].values() for entry in group.values()]
    items += [entry["path"] for entry in manifest["logos"].values()]
    items += list(manifest["routes"].values())
    for path in items:
        if not SVG_PATH.fullmatch(path):
            raise ValueError("Invalid asset path in manifest: " + path)
        target = root / path
        if not target.is_file() or target.resolve() != target:
            raise ValueError("Missing or redirected asset: " + path)
    return STATIC | {"/" + path for path in items}

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, directory, allowed, **kwargs):
        self.allowed = allowed
        self.root = Path(directory).resolve()
        super().__init__(*args, directory=directory, **kwargs)

    def _allowed(self):
        path = urlsplit(self.path).path
        if path not in self.allowed:
            self.send_error(404)
            return False
        target = self.root / ("index.html" if path == "/" else path.lstrip("/"))
        if not target.is_file() or target.resolve() != target:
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
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

def main():
    try:
        port = int(os.environ.get("NORDEK_PORT", "8771"))
        if not 1 <= port <= 65535:
            raise ValueError("NORDEK_PORT must be between 1 and 65535")
        allowed = allowed_paths(ROOT)
        server = ThreadingHTTPServer((HOST, port), partial(Handler, directory=str(ROOT), allowed=allowed))
    except (OSError, ValueError, KeyError, TypeError) as exc:
        print(f"Unable to start NORDEK HUB: {exc}")
        return 1
    url = f"http://{HOST}:{port}/"
    with server:
        print(f"NORDEK HUB v0.10 candidate: {url}")
        print(f"Application root: {ROOT}")
        print(f"Process ID: {os.getpid()}")
        print("Keep this window open. Press Ctrl+C to stop.")
        if os.environ.get("NORDEK_NO_BROWSER") != "1":
            try:
                if not webbrowser.open(url):
                    print(f"Open {url} manually.")
            except Exception:
                print(f"Open {url} manually.")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
