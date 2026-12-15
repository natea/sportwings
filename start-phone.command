#!/bin/bash
# Starts Sportswing for a phone on the same Wi-Fi, over https (a phone's browser gives the camera to https pages only).
# While this window is open, anyone on the same network can open the app. Videos are never sent to this Mac. Close it to stop.
cd "$(dirname "$0")" || exit 1
./get-models.sh || { read -r; exit 1; }
PORT=8418
command -v python3 >/dev/null || { echo "python3 is needed. Run: xcode-select --install   then start this again."; read -r; exit 1; }
HOST="$(scutil --get LocalHostName).local"
IP=$(ipconfig getifaddr "$(route -n get default 2>/dev/null | awk '/interface:/{print $2}')" 2>/dev/null)
[ -n "$IP" ] || { echo "This Mac is not on a network. Join the same Wi-Fi as the phone and start this again."; read -r; exit 1; }
# The certificate is made here and kept outside the served folder. It is remade when the Mac's name or address changes.
DIR="$HOME/Library/Application Support/Sportifacts 3D"; mkdir -p "$DIR" && chmod 700 "$DIR"
if [ "$(cat "$DIR/names" 2>/dev/null)" != "$HOST $IP" ] || ! /usr/bin/openssl x509 -checkend 86400 -noout -in "$DIR/cert.pem" >/dev/null 2>&1; then
  printf '[req]\ndistinguished_name=dn\nx509_extensions=v3\nprompt=no\n[dn]\nCN=%s\n[v3]\nsubjectAltName=DNS:%s,IP:%s\nextendedKeyUsage=serverAuth\nbasicConstraints=critical,CA:FALSE\n' "$HOST" "$HOST" "$IP" > "$DIR/cert.cnf"
  (umask 077; /usr/bin/openssl req -x509 -newkey rsa:2048 -sha256 -nodes -days 365 -config "$DIR/cert.cnf" -keyout "$DIR/key.pem" -out "$DIR/cert.pem" 2>/dev/null) \
    || { echo "The certificate could not be made."; read -r; exit 1; }
  echo "$HOST $IP" > "$DIR/names"
fi
echo
echo "On the phone (same Wi-Fi), open:   https://$IP:$PORT"
echo "                            or:   https://$HOST:$PORT"
echo
echo "The first time, the phone warns that the connection is not private, because this Mac made the certificate itself."
echo "On an iPhone: Show Details > visit this website > Visit Website. Then allow the camera."
echo "Close this window to stop."
exec python3 - "$PORT" "$DIR/cert.pem" "$DIR/key.pem" <<'PY'
import http.server, ssl, sys, functools
port, cert, key = int(sys.argv[1]), sys.argv[2], sys.argv[3]
tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); tls.load_cert_chain(cert, key)

class App(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/':  # the bare address opens the Shot coach
            self.send_response(302); self.send_header('Location', '/app.html#basketball-coach'); self.send_header('Content-Length', '0'); self.end_headers(); return
        super().do_GET()
    def setup(self):  # the handshake runs in the connection's own thread, so one slow phone does not hold up the rest
        self.request.settimeout(60); self.request.do_handshake(); super().setup()

class Server(http.server.ThreadingHTTPServer):
    def get_request(self):
        s, a = super().get_request(); return tls.wrap_socket(s, server_side=True, do_handshake_on_connect=False), a
    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], OSError): super().handle_error(request, client_address)  # dropped connections are normal

try: Server(('0.0.0.0', port), functools.partial(App, directory='.')).serve_forever()
except KeyboardInterrupt: pass
PY
