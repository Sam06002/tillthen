"""Read-only preview of the bundled UI on a single private interface."""
import argparse
import ipaddress
import mimetypes
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ASSETS = Path(__file__).resolve().parents[1] / 'app/src/main/assets'
FILES = {
    '/': 'index.html', '/index.html': 'index.html', '/style.css': 'style.css',
    '/appearance.css': 'appearance.css', '/design.js': 'design.js',
    '/shell.css': 'shell.css', '/shell.js': 'shell.js',
    '/core.js': 'core.js', '/backup.js': 'backup.js', '/backup-ui.js': 'backup-ui.js',
    '/insights.js': 'insights.js', '/setup.js': 'setup.js', '/app.js': 'app.js', '/intro.js': 'intro.js',
}
LOCAL = tuple(ipaddress.ip_network(x) for x in
              ('10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '100.64.0.0/10', '127.0.0.0/8'))

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # Do not keep phone or browsing logs.

    def do_HEAD(self):
        self.serve(False)

    def do_GET(self):
        self.serve(True)

    def serve(self, include_body):
        port = self.server.server_port
        if self.headers.get('Host') != f'{self.server.server_address[0]}:{port}':
            self.send_error(400)
            return
        name = FILES.get(urlsplit(self.path).path)
        if name is None:
            self.send_error(404)
            return
        file = ASSETS / name
        if file.is_symlink() or not file.is_file():
            self.send_error(404)
            return
        data = file.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', mimetypes.guess_type(name)[0] or 'application/octet-stream')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self.end_headers()
        if include_body:
            try:
                self.wfile.write(data)
            except (BrokenPipeError, ConnectionResetError):
                pass

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--bind', required=True, type=ipaddress.IPv4Address, help='One LAN, Tailscale, or loopback address')
parser.add_argument('--port', type=int, default=8787)
args = parser.parse_args()
if not any(args.bind in network for network in LOCAL):
    parser.error('Use a private interface; all-interface and public binding are disabled.')
with ThreadingHTTPServer((str(args.bind), args.port), Handler) as server:
    print(f'Preview listening on http://{args.bind}:{args.port}', flush=True)
    server.serve_forever()
