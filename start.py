"""Run the three static sites on separate loopback ports, with local-only URL substitutions."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from io import BytesIO
import webbrowser

root = Path(__file__).resolve().parent
import os
port = int(os.environ.get("SHIFT_PORT", "8730"))
a,b,c = [f"http://127.0.0.1:{port+i}" for i in range(3)]
class Local(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', a)
        self.send_header('Cache-Control','no-store')
        super().end_headers()

    def send_head(self):
        path = Path(self.translate_path(self.path))
        if path.is_dir():
            path = path / 'index.html'
        if not path.is_file() or path.suffix not in ('.html','.js','.mjs','.json'):
            return super().send_head()
        text = path.read_text(encoding='utf-8')
        text = text.replace('https://eastside.invalid', c)
        text = text.replace('https://second-shift-rescue.congenialacorn32.chatgpt.site', a)
        text = text.replace('https://willow-pantry-demo.congenialacorn32.chatgpt.site', b)
        text = text.replace('willow-pantry-demo.congenialacorn32.chatgpt.site', b)
        if path.name == 'runtime.js':
            text = text.replace('u.origin === location.origin', f'u.origin === "{b}" || u.origin === "{c}" || u.origin === location.origin')
        if path.name == 'relay.js':
            for quote in ['"', "'"]:
                token = '!origin.startsWith('+quote+'https://'+quote+')'
                text = text.replace(token, f'({token} && !["{a}","{b}","{c}"].includes(origin))')
        data = text.encode()
        self.send_response(200)
        self.send_header('Content-Type','text/html; charset=utf-8' if path.suffix=='.html' else 'application/json' if path.suffix=='.json' else 'text/javascript; charset=utf-8')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        return BytesIO(data)

def server(port, name):
    return ThreadingHTTPServer(('127.0.0.1',port),partial(Local,directory=str(root/name/'dist')))

if __name__ == '__main__':
    import sys
    with server(port,'second') as planner, server(port+1,'willow') as partner, server(port+2,'eastside') as kitchen:
        Thread(target=kitchen.serve_forever,daemon=True).start()
        Thread(target=partner.serve_forever,daemon=True).start()
        print('Planner',a,'  Pantry',b,'  Press Ctrl+C to stop.')
        if '--no-browser' not in sys.argv:
            webbrowser.open(a)
        try:
            planner.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            partner.shutdown()
            kitchen.shutdown()
