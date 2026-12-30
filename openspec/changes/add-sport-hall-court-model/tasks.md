## 1. License (blocks everything below)

- [ ] 1.1 Ask in pmndrs/examples where `court.glb` came from
- [ ] 1.2 Buy "School Basketball Court / Gymnasium" by Studio Lab and save the receipt and license text
- [ ] 1.3 Get Studio Lab's written answer on serving the prepared file from a public site and public repo
- [ ] 1.4 Record the outcome in design.md; stop here if the answer is no

## 2. Prepare the model

- [ ] 2.1 Write `dev/make-hall.mjs` with glTF Transform: drop floor, tape, hoops and the logo texture
- [ ] 2.2 Cut the backboard trims out of the mixed wall mesh
- [ ] 2.3 Put the floor at y = 0 and centre the hall on the full court
- [ ] 2.4 Write `lib/models/hall.glb` without Draco and confirm it is 3 MB or less

## 3. Load it

- [ ] 3.1 Vendor `GLTFLoader.js` and `BufferGeometryUtils.js` from three.js r160 into `lib/vendor/`
- [ ] 3.2 In `lib/hall.js`, load the model after the drawn hall is on screen and swap the building in
- [ ] 3.3 Turn off shadow casting and receiving on the model's meshes
- [ ] 3.4 Retake the floor's reflection picture and resize its box to the model
- [ ] 3.5 Leave the drawn hall in place when the load fails

## 4. Offline and credits

- [ ] 4.1 Put `lib/models/` in the offline kit list in `dev/make-offline.mjs` and run it
- [ ] 4.2 Add the model and its license to `THIRD_PARTY_NOTICES.md` and the credits line in `app.html`
- [ ] 4.3 Add `dev/make-hall.mjs` to the README

## 5. Check

- [ ] 5.1 All six cameras at desktop and phone sizes, no console errors
- [ ] 5.2 The shot still drops through the rim and the lines are unchanged
- [ ] 5.3 With the model file blocked, the drawn hall still shows
- [ ] 5.4 From the saved Home Screen copy with no connection
- [ ] 5.5 Frame rate on a real phone
