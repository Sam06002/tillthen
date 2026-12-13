"""Read-only preview of the bundled UI on a single private interface."""
import argparse
import ipaddress
import mimetypes
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ASSETS = Path(__file__).resolve().parents[1] / 'app/src/main/assets'
FILES = {
    '/': 'index.html', '/index.html': 'index.html', '/style.css': 'style.css',
    '/shell.css': 'shell.css', '/shell.js': 'shell.js',
    '/core.js': 'core.js', '/backup.js': 'backup.js', '/backup-ui.js': 'backup-ui.js',
    '/insights.js': 'insights.js', '/setup.js': 'setup.js', '/app.js': 'app.js', '/intro.js': 'intro.js',
    '/intro-poster.jpg': 'intro-poster.jpg', '/intro.webm': 'intro.webm',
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
        end = len(data) - 1
        first = 0
        range_value = self.headers.get('Range') if name == 'intro.webm' else None
        if range_value:
            match = re.fullmatch(r'bytes=(\d*)-(\d*)', range_value)
            if match and (match[1] or match[2]):
                if match[1]:
                    first = int(match[1])
                    if match[2]:
                        end = min(end, int(match[2]))
                else:
                    first = max(0, len(data) - int(match[2]))
            if not match or not (match[1] or match[2]) or first > end:
                self.send_response(416)
                self.send_header('Content-Range', f'bytes */{len(data)}')
                self.send_header('Content-Length', '0')
                self.end_headers()
                return
        self.send_response(206 if range_value else 200)
        self.send_header('Content-Type', mimetypes.guess_type(name)[0] or 'application/octet-stream')
        self.send_header('Content-Length', str(end-first+1))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        if name == 'intro.webm':
            self.send_header('Accept-Ranges', 'bytes')
        if range_value:
            self.send_header('Content-Range', f'bytes {first}-{end}/{len(data)}')
        self.end_headers()
        if include_body:
            try:
                self.wfile.write(data[first:end+1])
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
