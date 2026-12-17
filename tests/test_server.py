"""Dependency-free loopback tests using disposable fictional files."""
import http.client
import json
from functools import partial
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import unittest

from serve import Handler, HOST, STATIC, ThreadingHTTPServer, allowed_paths


class ServerTests(unittest.TestCase):
    def setUp(self):
        self.temp = TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name).resolve()
        self.asset = 'assets/icons/hub/customers.svg'
        self.logo = 'assets/branding/nordek-logo-dark-ui.svg'
        self.manifest = {'icons': {'hub': {'customers': {'path': self.asset}}},
                         'logos': {'logo': {'path': self.logo}},
                         'routes': {'#hub0': self.asset}}
        for path in (STATIC - {'/'}) | {'/' + self.asset, '/' + self.logo, '/.env', '/private.svg'}:
            target = self.root / path.lstrip('/')
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text('fictional fixture', encoding='utf-8')
        self.write_manifest()
        self.server = ThreadingHTTPServer((HOST, 0), partial(Handler, directory=str(self.root), allowed=allowed_paths(self.root)))
        self.thread = Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.addCleanup(self.stop)

    def write_manifest(self):
        (self.root / 'assets/manifest.json').write_text(json.dumps(self.manifest), encoding='utf-8')

    def stop(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=3)

    def request(self, path, method='GET'):
        conn = http.client.HTTPConnection(HOST, self.server.server_port, timeout=3)
        try:
            conn.request(method, path)
            response = conn.getresponse()
            return response.status, {key.lower(): value for key, value in response.getheaders()}, response.read()
        finally:
            conn.close()

    def test_static(self):
        for path in STATIC:
            with self.subTest(path=path):
                self.assertEqual(self.request(path)[0], 200)

    def test_assets_and_headers(self):
        for path in (self.asset, self.logo):
            status, headers, body = self.request('/' + path + '?v=1')
            self.assertEqual(status, 200)
            self.assertEqual(headers['content-type'], 'image/svg+xml')
            self.assertEqual(headers['cache-control'], 'no-store')
            self.assertEqual(headers['x-content-type-options'], 'nosniff')
            self.assertTrue(body)

    def test_head(self):
        status, headers, body = self.request('/' + self.asset, 'HEAD')
        self.assertEqual(status, 200)
        self.assertEqual(body, b'')

    def test_denied_paths(self):
        for path in ('/.env', '/private.svg', '/serve.py', '/.git/config', '/assets/', '/assets/icons/', '/assets/../.env', '/assets/%2e%2e/.env', '/assets/icons/hub/missing.svg'):
            with self.subTest(path=path):
                self.assertEqual(self.request(path)[0], 404)

    def test_unsupported_write(self):
        self.assertEqual(self.request('/index.html', 'POST')[0], 501)

    def test_invalid_manifest_path(self):
        self.manifest['routes']['#bad'] = '../private.svg'
        self.write_manifest()
        with self.assertRaises(ValueError):
            allowed_paths(self.root)

    def test_missing_manifest_asset(self):
        (self.root / self.asset).unlink()
        with self.assertRaises(ValueError):
            allowed_paths(self.root)
        self.assertEqual(self.request('/' + self.asset)[0], 404)

    def test_redirected_file_denied(self):
        target = self.root / self.asset
        target.unlink()
        try:
            target.symlink_to(self.root / '.env')
        except (OSError, NotImplementedError):
            self.skipTest('Symlink creation not permitted on this host')
        with self.assertRaises(ValueError):
            allowed_paths(self.root)
        self.assertEqual(self.request('/' + self.asset)[0], 404)


if __name__ == '__main__':
    unittest.main(verbosity=2)
