## Why

The 3D jump shot should play inside the sports hall from the pmndrs "Sport Hall" demo (https://github.com/pmndrs/examples/tree/main/examples/sport-hall). Today the screen uses a hall drawn in code (`lib/hall.js`, uncommitted), which has the feel of the demo but not its building.

The demo's code is MIT, but its building is one file, `src/court.glb`, with no author or license in that repo. It matches "School Basketball Court / Gymnasium" by Studio Lab on Sketchfab (uid `e3795fc204104ba993769cbd4b43364e`), listed at $29 under the Sketchfab Standard license and not free to download. So this change has a license step before any code.

## What Changes

- Add the hall model's building (walls, windows, roof, lights, lockers, doors, stairs) as the room around the jump shot court.
- Keep Sportswing's own floor lines, lane paint and both hoops. The model's court is about 11.7 by 21.8 m with rims 0.25 m from the baseline, so its lines and hoops do not fit a 15-foot shot on a real-size court. Its hoop base also carries NBA and Spalding logos.
- Prepare the model once, offline, with a new dev script: remove the floor, tape lines, hoops and logo texture, and re-encode it so the page needs no Draco decoder.
- Vendor three.js `GLTFLoader` (r160, MIT) and its one helper.
- Load the model after the screen is up. The hall drawn in code shows first and stays if the model is missing or fails to load.
- Photograph the room again for the floor's reflections once the model is in.
- Add the model to the offline kit and to `THIRD_PARTY_NOTICES.md`.
- No change for any other sim.

## Capabilities

### New Capabilities
- `sim-venue`: the room a sim plays in. Covers the `"venue": "hall"` setting, the hall drawn in code, the optional hall model on top of it, loading, fallback, offline use and credits.

### Modified Capabilities

None. There are no specs in this repo yet.

## Impact

- **License and money**: buying the model (about $29) and confirming that its terms allow serving the file from a public repo and public site. This blocks everything else. See design.md.
- **Code**: `lib/hall.js`, `lib/specplayer.js`, new `lib/vendor/GLTFLoader.js` and `lib/vendor/BufferGeometryUtils.js`, new `dev/make-hall.mjs`, new `lib/models/hall.glb`.
- **Size**: the source file is 1.4 MB with Draco. Without Draco it will be larger. Budget: 3 MB in the offline kit, on top of today's 35.7 MB.
- **Speed**: about 190,000 more vertices on screen. Needs a check on a real phone, which has not been done for this app at all.
- **Docs**: `THIRD_PARTY_NOTICES.md`, the credits line in `app.html`, `README.md` (the new dev script).
- **Not touched**: the hub card picture, the landing page pictures and the explainer video. They still show the outdoor court.
