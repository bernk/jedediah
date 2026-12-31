import http.server,os,sys
T=os.path.dirname(os.path.abspath(__file__));R=os.path.join(os.path.dirname(T),'game')
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(s,p):
        p=p.split('?')[0].split('#')[0]
        return T+p[4:] if p.startswith('/dev') and p!='/dev' and p.startswith('/dev/') else R+p
    def do_GET(s):
        if s.path.split('?')[0]=='/play':
            b=open(R+'/index.html').read().replace('<head>','<head><base href="/">').replace('<script type="module" src="js/main.js"></script>','<script type="module" src="/dev/play.js"></script>').encode()
            s.send_response(200);s.send_header('Content-Type','text/html');s.send_header('Content-Length',str(len(b)));s.end_headers();s.wfile.write(b);return
        super().do_GET()
    def end_headers(s): s.send_header('Cache-Control','no-store');super().end_headers()
    def log_message(s,*a): pass
http.server.ThreadingHTTPServer(('127.0.0.1',8123),H).serve_forever()
