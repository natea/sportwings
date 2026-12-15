# Sportswing

A jump shot coach that runs in your browser. Prop up a phone or laptop, shoot, and it tells you out loud the one thing to work on first.

**[sportswing.app](https://sportswing.app)** · [Open the coach](https://sportswing.app/app.html) · [Watch the video](media/explainer.mp4)

[![Sportswing: film one shot, hear what to fix](site/og.jpg)](https://sportswing.app)

- Records with the phone's camera, a laptop webcam or an external webcam, or opens a video you already have.
- Finds each shot in the clip, then checks up to ten parts of your form: legs, release, set point, elbow, timing, follow-through, arc, balance, rhythm and stance.
- The video never leaves the device. Body tracking (MediaPipe) runs inside the page, and no sound is recorded.
- Also has a jump shot in 3D that you can slow down and walk around.

The measurements are estimates from ordinary video. When the angle or the light hides something, the coach says it could not judge it.

## Run it on your computer

There is nothing to build. The page needs a web server, because browsers do not load modules from a `file://` address:

```sh
python3 -m http.server 8417
# then open http://localhost:8417/app.html
```

On a Mac you can double-click `start.command` instead. `start-phone.command` serves it over https on your Wi-Fi, so a phone can use its camera. The phone warns about the certificate the first time, because your Mac made it.

## Film a shot

1. Stand the camera on your shooting-hand side, about 4 m away and level with your hips.
2. Get your whole body in, from your feet to your fingertips at the top of the shot.
3. Press **Record a shot**, wait for the countdown, and shoot.

**Lite** tracking is faster and is chosen on phones. **Full** places the joints more precisely and is chosen on computers.

## What is where

| Path | What it is |
| --- | --- |
| `index.html`, `site/` | The landing page |
| `app.html`, `app.js` | The app |
| `bball-coach.js` | Finds the shot, measures it and picks what to fix |
| `lib/` | Camera recording, pose tracking, speech, the 3D player and vendored libraries |
| `worker/` | The contact form's Cloudflare Worker, at `api.sportswing.app` |
| `sims/` | The 3D simulations |
| `voice/` | The coach's sentences, made ahead of time with Kokoro |
| `video/` | The explainer video (Remotion) |
| `dev/` | Scripts that make the voice clips and the narration |

```sh
bun dev/make-voice.mjs        # after changing the coaching text
bun dev/make-narration.mjs    # after changing the video's script
cd video && bun install && bunx remotion render src/index.ts Explainer ../media/explainer.mp4
```

Pushing to `main` publishes the site with GitHub Pages.

## The contact form

The landing page's form posts to a small Cloudflare Worker, because GitHub Pages cannot receive anything. It emails each message to the address in the secret `CONTACT_TO` and keeps a copy in KV for 90 days.

```sh
bun test worker
cd worker && wrangler dev --var ALLOWED_ORIGIN:http://localhost:8417   # the form on localhost:8417 posts here
wrangler deploy
wrangler kv key list --binding MESSAGES --prefix contact: --remote      # the kept messages
```

## Credits

Sportswing is built on [Sportifacts 3D](https://github.com/dicksontsai/sportifacts-3d) by Dickson Tsai, which also has the tennis, golf and baseball simulations. MIT licensed, see [LICENSE](LICENSE). Everything else it uses is in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
