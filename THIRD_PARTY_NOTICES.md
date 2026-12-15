# Third-party software and assets

Sportswing is built on [Sportifacts 3D](https://github.com/dicksontsai/sportifacts-3d) by Dickson Tsai, MIT licensed (see `LICENSE`). It also uses the work below. Thank you to everyone who made it.

## Shipped with the page

| What | Version | Used for | License | Where the license lives |
| --- | --- | --- | --- | --- |
| [three.js](https://github.com/mrdoob/three.js) by the three.js authors | r160 | The 3D renderer, in `lib/vendor/three.module.min.js`. The orbit camera in `lib/vendor/OrbitControls.js` comes from the same project (`examples/jsm/controls`). Both are unmodified. | MIT | `lib/vendor/THREE-LICENSE.txt` |
| [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) (`@mediapipe/tasks-vision`) by Google LLC | 0.10.34 | Runs the pose model in the page for Fix my swing (`lib/posevideo.js`). In `lib/vendor/mediapipe/`. Unmodified. | Apache 2.0 | `lib/vendor/MEDIAPIPE-LICENSE.txt`, `lib/vendor/MEDIAPIPE-NOTICE.txt` |
| [MediaPipe Pose Landmarker models (lite and full)](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) by Google LLC | bundled with the above | Finds 33 body landmarks in each frame of a recorded or chosen video. Redistributed unmodified, base64-encoded only so the page's host will serve it. | Apache 2.0 | `lib/vendor/MEDIAPIPE-LICENSE.txt`, `lib/vendor/MEDIAPIPE-NOTICE.txt` |
| [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) by hexgrad | v1.0, voice `af_heart` | Made the Shot coach's spoken sentences in `voice/`, with `dev/make-voice.mjs`, and the explainer video's narration, with `dev/make-narration.mjs`. The model itself is not shipped. | Apache 2.0 | The model page |
| [Archivo](https://github.com/Omnibus-Type/Archivo) by Omnibus-Type | variable | The landing page (`site/archivo.woff2`) and the explainer video | SIL Open Font License 1.1 | `site/ARCHIVO-OFL.txt` |

## Loaded at run time, not redistributed

The app (`app.html`) links these typefaces from Google Fonts. Their files are not stored in this repository.

| What | Used for | License |
| --- | --- | --- |
| [Newsreader](https://fonts.google.com/specimen/Newsreader) by Production Type | Headlines | [SIL Open Font License 1.1](https://openfontlicense.org/open-font-license-official-text/) |
| [Barlow](https://fonts.google.com/specimen/Barlow) by Jeremy Tribby | Body text and controls | [SIL Open Font License 1.1](https://openfontlicense.org/open-font-license-official-text/) |
| [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed) by Jeremy Tribby | Labels and readouts | [SIL Open Font License 1.1](https://openfontlicense.org/open-font-license-official-text/) |

## Development tools, not shipped

| What | Used for | License |
| --- | --- | --- |
| [Playwright](https://github.com/microsoft/playwright) by Microsoft, driving Chromium | The scripts in `dev/` that screenshot screens and render the pictures in `art/` and `sims/premier/art/` | Apache 2.0 |
| [Node.js](https://nodejs.org) | Running `npm test` and the `dev/` scripts | MIT |
| [Remotion](https://www.remotion.dev) by Remotion AG | Rendering `media/explainer.mp4` and `site/og.jpg` from `video/` | [Remotion License](https://www.remotion.dev/license): free for individuals and small companies, paid for larger ones |

## Keeping this file honest

The hub's footer has a Credits and licenses section: a short credit line in `app.html`, and a button that shows this file and the license texts beside it (`lib/vendor/THREE-LICENSE.txt`, `MEDIAPIPE-NOTICE.txt`, `MEDIAPIPE-LICENSE.txt`), so all four must be published with the page.

When you add, remove or upgrade anything that someone else wrote (a library, a model, a font, an image), update this file in the same change, and keep the library's own license text next to the vendored copy. Anything redistributed under Apache 2.0 also needs its NOTICE published alongside it.
