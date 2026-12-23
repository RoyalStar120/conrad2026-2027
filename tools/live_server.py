#!/usr/bin/env python3
"""Scamdog live demo server: for presenting only, on your own Wi-Fi.

It does two things:
  1. Serves the site (like `python3 -m http.server`).
  2. Passes simulated demo messages between the presenter laptop and the phone,
     so the phone can be Rose's phone while the laptop shows Maya and the bank.

Nothing is stored or logged, and nothing leaves your network. Python standard library only.
The public site does not need this: without it, /phone/?live still runs everything on one screen.

Run from the project folder:   python3 tools/live_server.py
"""
import json
import queue
import socket
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent.parent
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
MAX_BODY = 256 * 1024
ROLES = ('host', 'phone')

lock = threading.Lock()
listeners = {r: set() for r in ROLES}


def push(role, text):
    with lock:
        targets = list(listeners[role])
    for q in targets:
        q.put(text)


def counts():
    with lock:
        return {r: len(listeners[r]) for r in ROLES}


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):  # keep the terminal quiet; nothing is logged
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_GET(self):
        url = urlparse(self.path)
        if url.path == '/live/events':
            return self.events(parse_qs(url.query).get('role', [''])[0])
        if url.path == '/live/status':
            info = counts()
            info['url'] = f'http://{lan_ip()}:{PORT}/phone/?live=join'
            body = json.dumps(info).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        return super().do_GET()

    def do_POST(self):
        url = urlparse(self.path)
        to = parse_qs(url.query).get('to', [''])[0]
        n = int(self.headers.get('Content-Length') or 0)
        if url.path != '/live/send' or to not in ROLES or n <= 0 or n > MAX_BODY:
            self.send_error(400)
            return
        raw = self.rfile.read(n)
        try:
            json.loads(raw)
        except ValueError:
            self.send_error(400)
            return
        push(to, raw.decode('utf-8'))
        self.send_response(204)
        self.end_headers()

    def events(self, role):
        if role not in ROLES:
            self.send_error(400)
            return
        q = queue.Queue()
        self.send_response(200)
        self.send_header('Content-Type', 'text/event-stream')
        self.send_header('Connection', 'keep-alive')
        self.end_headers()
        with lock:
            listeners[role].add(q)
        # Tell the other side someone arrived, so the laptop can send the current screen at once.
        other = 'phone' if role == 'host' else 'host'
        push(other, json.dumps({'type': 'hello', 'from': role}))
        try:
            self.wfile.write(b': connected\n\n')
            self.wfile.flush()
            while True:
                try:
                    text = q.get(timeout=15)
                    self.wfile.write(('data: ' + text.replace('\n', ' ') + '\n\n').encode('utf-8'))
                except queue.Empty:
                    self.wfile.write(b': ping\n\n')
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass
        finally:
            with lock:
                listeners[role].discard(q)
            push(other, json.dumps({'type': 'bye', 'from': role}))


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(('10.255.255.255', 1))  # no packet is sent; this only picks the Wi-Fi address
        return s.getsockname()[0]
    except OSError:
        return '127.0.0.1'
    finally:
        s.close()


def main():
    sys.stdout.reconfigure(line_buffering=True)
    class QuietServer(ThreadingHTTPServer):
        daemon_threads = True

        def handle_error(self, request, client_address):  # a browser closing its tab is normal
            if not isinstance(sys.exc_info()[1], (ConnectionResetError, BrokenPipeError, TimeoutError)):
                super().handle_error(request, client_address)

    server = QuietServer(('0.0.0.0', PORT), partial(Handler, directory=str(ROOT)))
    ip = lan_ip()
    print('Scamdog live demo (simulation only)')
    print(f'  Laptop (side by side):  http://localhost:{PORT}/phone/?live')
    print(f"  Phone (Rose's phone):   http://{ip}:{PORT}/phone/?live=join")
    print('  Phone and laptop must be on the same Wi-Fi (or the phone on the laptop hotspot).')
    print('  Press Ctrl+C to stop.')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
