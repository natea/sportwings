#!/bin/bash
# Downloads Google's MediaPipe pose models once, for start.command and start-phone.command.
cd "$(dirname "$0")" || exit 1
for NAME in pose_landmarker_full pose_landmarker_lite; do
  MODEL="lib/vendor/mediapipe/models/$NAME.b64.txt"
  [ -s "$MODEL" ] && continue
  echo "First run: downloading $NAME from Google…"
  TMP=$(mktemp) || exit 1
  curl -fL --progress-bar -o "$TMP" "https://storage.googleapis.com/mediapipe-models/pose_landmarker/$NAME/float16/latest/$NAME.task" \
    || { rm -f "$TMP"; echo "Download failed. Check the internet connection and run this again."; exit 1; }
  base64 -i "$TMP" | tr -d '\n' > "$MODEL"; rm -f "$TMP"
done
