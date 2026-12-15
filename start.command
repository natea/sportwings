#!/bin/bash
# Starts Sportswing on this Mac and opens it in the browser. Leave this window open while you use it; close it to stop.
cd "$(dirname "$0")"
./get-models.sh || { read -r; exit 1; }
PORT=8417
command -v python3 >/dev/null || { echo "python3 is needed. Run: xcode-select --install   then start this again."; read -r; exit 1; }
echo "Sportswing is running at http://localhost:$PORT  (close this window to stop it)"
( sleep 1; open "http://localhost:$PORT/app.html#basketball-coach" ) &
exec python3 -m http.server $PORT --bind 127.0.0.1
