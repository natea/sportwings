## Context

- The app is plain ES modules with no build step, served by GitHub Pages from a public repo. Anything the page loads can be downloaded by anyone.
- `lib/hall.js` already builds a hall in code for a sim whose environment says `"venue": "hall"`. It returns the room, both halves of the court and the far hoop position, and bakes one reflection picture for the floor. It is in the working tree, not committed.
- The source model, read on 2026-12-29: glTF 2.0, 22 meshes, 21 materials, 11 WebP textures, `KHR_draco_mesh_compression` and `EXT_texture_webp` both required. Hall parts are at scale 0.02 and hoop parts at 0.01. The floor is 27.4 by 38.9 m and sits 0.48 m above the model's origin. One mesh, `BackBoardTrims_WhiteBackboardShader_0`, holds both the hall walls and the backboard trims.
- Vendored three.js is r160. It has no glTF loader.

## Goals / Non-Goals

**Goals:**
- The jump shot plays inside the model's building, on a court of real size, with the shot still dropping through our rim.
- The screen is never blank or broken while the model loads, or when it cannot load.
- Works from the Home Screen copy without a connection.
- The license position is settled and written down before the file enters the repo.

**Non-Goals:**
- Using the model's floor, tape lines or hoops.
- Changing the stage's lights for other sims.
- New pictures for the hub card, landing page or video.
- A hall for tennis or any other sim.

## Decisions

1. **License first.** Buy the model, read the terms that come with the purchase, and ask Studio Lab in writing whether the prepared file may be served from a public site and kept in a public repo. If the answer is no, stop and take one of the alternatives below. *Why*: the Standard license, as I read it, bars handing out the raw file, and a public repo does exactly that.

2. **Building only.** Keep our lines, lane paint and both hoops from `lib/hall.js` and `lib/specplayer.js`. *Why*: the model's court is too small and its rims are in the wrong place, so the 15-foot shot would miss its lines. It also keeps the NBA and Spalding logos out. *Alternative*: rescale the model's court. Rejected, because the hoops would scale with it.

3. **Prepare the file offline.** `dev/make-hall.mjs` uses glTF Transform (dev tool, MIT, not shipped) to drop the floor, tape, hoop meshes and the logo texture, cut the backboard trims out of the mixed wall mesh by position, move the floor to y = 0, centre the hall on the court, and write `lib/models/hall.glb` without Draco, with quantized positions. *Why*: no decoder to ship, and the cleanup is done once and can be reviewed. *Alternative*: ship `DRACOLoader` and its WebAssembly decoder (about 300 KB more, one more thing to save for offline). Rejected unless the file comes out over budget.

4. **Draw first, upgrade after.** The hall drawn in code shows at once. When the model arrives, its building replaces the drawn walls, roof and furniture, and the floor's reflection picture is taken again. If the load fails, nothing changes. *Why*: 3 MB on a phone connection must not hold up the shot.

5. **Model materials take no stage shadows and cast none.** The stage's shadow box only covers the athlete. *Why*: a roof inside that box would shade the whole court.

6. **Offline.** The model goes in the offline kit (the sized list in `sw.js`), not the core list, so the app shell stays small and the saved-size message stays honest.

## Risks / Trade-offs

- [The seller says no, or does not answer] → Keep the hall drawn in code, or use a hall model with a license that allows redistribution (CC0 or CC BY, credited).
- [The match to the Studio Lab model is by look, material list and mesh names, not by a statement from pmndrs] → Ask in the pmndrs/examples repo where the file came from before buying.
- [File over 3 MB without Draco] → Resize textures in the dev script, then fall back to Draco with the decoder vendored.
- [Too slow on phones] → Load the model only on screens wider than a phone, or drop the small high-count meshes (bolts, bulb connectors, lights: about 88,000 vertices).
- [The model's walls do not sit where the drawn hall's do, so reflections shift] → The reflection box takes its size from the loaded model.
- [Camera presets end up inside lockers or stairs] → Check all six cameras, and hide model parts between the camera and the athlete the way walls already are.

## Migration Plan

Additive. Commit the hall drawn in code first, as its own change. Then this change adds the model on top. To undo it, delete `lib/models/hall.glb` and run `bun dev/make-offline.mjs`: the screen falls back to the drawn hall.

## Open Questions

- Will Studio Lab allow the prepared file on a public site and in a public repo?
- Is the purchase now on Fab under the Fab Standard License, and does that change the answer?
- Is 3 MB more acceptable for the offline copy?
- Should the model load on phones at all?
