// An indoor sports hall for a basketball sim: a varnished maple floor that mirrors the room, tall windows down both
// long walls, sun lying in patches on the boards, a dark roof with a skylight, trusses and hanging lamps, and the far
// half of the court with its own hoop. Everything is drawn here in code: there is no model file to download or license.
//
// The walls and the roof only have an inside face, so a camera that backs out through one still sees the whole room.
import { THREE, mat, mesh, surfaceTexture } from './stage.js';

const H = 9;                                   // wall height (m)
const SIDE = 4.9, END = 3.3;                   // floor between the court and the long walls, and behind each baseline
const LANE = { width: 4.877, length: 5.791 };  // the painted lane: 16 ft wide, 19 ft from the baseline to the free-throw line
const CIRCLE = 1.829;                          // centre circle radius (6 ft)
const WALL_DIM = 0.25;                         // the wall paint is drawn at a quarter of its brightness, leaving room above it for the sky
const SIDE_WIN = [3.4, 8.2], END_WIN = [6.5, 8.2]; // window bottom and top on the long walls and the end walls (m)
const WIN_INSET = 0.5, PANES = 3, PANE_H = 1.6; // a window stops this far short of each edge of its bay, has this many panes across, and a glazing bar about every PANE_H up
// How far a sunbeam travels along x and z for each metre it drops. The stage's sun sits at (-8, 8.5, 7) from whatever it
// lights (Stage.shadowFocus), so the patches lie the same way as the athlete's shadow.
const SUN = { x: 8 / 8.5, z: -7 / 8.5 };
const GREEN = 0x0b6b4c;                        // the Sportswing court green: the lanes and the wall pads

const cache = new Map();

/**
 * The hall around a court. `lines` are the court's painted lines ({from:[x,z], to:[x,z]}) for the half with the hoop,
 * `hoop` is that hoop's fixture. Returns { group, lines, farHoop, mirrorZ }: `lines` now cover both halves and the centre
 * circle, `farHoop` is where the other rim goes, `mirrorZ` is the halfway line. Built once and kept.
 */
export function hallFor(stage, lines, hoop) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const l of lines) for (const p of [l.from, l.to]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  const key = [x0, x1, z0, z1, ...hoop.pos].map(v => v.toFixed(3)).join();
  if (!cache.has(key)) cache.set(key, build(stage, lines, hoop, x0, x1, z0, z1));
  return cache.get(key);
}

function build(stage, lines, hoop, x0, x1, z0, z1) {
  // the halfway line is the end of the marked half that is further from the hoop; everything is mirrored in it
  const hz = hoop.pos[2], mirrorZ = Math.abs(hz - z0) > Math.abs(hz - z1) ? z0 : z1, flip = z => 2 * mirrorZ - z;
  const nearBase = mirrorZ === z0 ? z1 : z0, farBase = flip(nearBase);
  const all = lines.slice();
  for (const l of lines) if (Math.abs(l.from[1] - mirrorZ) > 1e-6 || Math.abs(l.to[1] - mirrorZ) > 1e-6) all.push({ from: [l.from[0], flip(l.from[1])], to: [l.to[0], flip(l.to[1])] });
  const cx = (x0 + x1) / 2, N = 32;
  for (let i = 0; i < N; i++) { const a = i / N * 2 * Math.PI, b = (i + 1) / N * 2 * Math.PI; all.push({ from: [cx + CIRCLE * Math.cos(a), mirrorZ + CIRCLE * Math.sin(a)], to: [cx + CIRCLE * Math.cos(b), mirrorZ + CIRCLE * Math.sin(b)] }); }

  const X0 = x0 - SIDE, X1 = x1 + SIDE, Z0 = Math.min(nearBase, farBase) - END, Z1 = Math.max(nearBase, farBase) + END;
  const W = X1 - X0, L = Z1 - Z0, mx = (X0 + X1) / 2, mz = (Z0 + Z1) / 2;
  const group = new THREE.Group(), add = (m, x, y, z) => { m.position.set(x, y, z); group.add(m); return m; };
  const flat = (w, d, material, opts) => { const m = mesh(new THREE.PlaneGeometry(w, d), material, opts); m.rotation.x = -Math.PI / 2; return m; };

  // ---- floor: maple strips running the length of the court, varnished; the lanes and the centre circle painted ----
  const wood = surfaceTexture('wood', 0xc99a62); wood.repeat.set(W / 2, L / 2); wood.rotation = Math.PI / 2;
  const floorM = new THREE.MeshStandardMaterial({ map: wood, color: 0xe6e6e6, roughness: 0.1, metalness: 0 });
  add(flat(W, L, floorM, { cast: false, receive: true }), mx, 0.002, mz);
  const paintM = new THREE.MeshStandardMaterial({ color: GREEN, roughness: 0.14, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  for (const base of [nearBase, farBase]) { const into = Math.sign(mirrorZ - base); add(flat(LANE.width, LANE.length, paintM, { cast: false, receive: true }), hoop.pos[0], 0.003, base + into * LANE.length / 2); }
  { const disc = mesh(new THREE.CircleGeometry(CIRCLE, 48), paintM, { cast: false, receive: true }); disc.rotation.x = -Math.PI / 2; add(disc, cx, 0.003, mirrorZ); }
  // the ground outside, for a camera that has backed out through a wall
  add(flat(400, 400, mat(0x2b2f34, { rough: 1 }), { cast: false }), mx, -0.03, mz);

  // ---- walls: one drawn bay, repeated ----
  // A wall is not lit by the stage's lights (a low sun and a blue rim light, set up for an athlete outdoors, leave one wall
  // white and the next one navy). It glows by its own picture instead: `lit` is how bright the paint is, and the sky in
  // the panes comes out 1 / WALL_DIM times brighter than that, which is what the floor picks up as reflections.
  const wall = (len, win, x, z, turn, bays, lit, tint) => {
    const t = bayTexture(len / bays, win); t.repeat.x = bays;
    const m = new THREE.MeshStandardMaterial({ color: 0x000000, emissiveMap: t, emissive: tint, emissiveIntensity: lit / WALL_DIM, roughness: 1 });
    const p = mesh(new THREE.PlaneGeometry(len, H), m, { cast: false }); p.rotation.y = turn; return add(p, x, H / 2, z);
  };
  const sideBays = Math.round(L / 5), endBays = Math.round(W / 5), WARM = 0xfff6e8, COOL = 0xe9eefa;
  wall(L, SIDE_WIN, X0, mz, Math.PI / 2, sideBays, 0.5, COOL); wall(L, SIDE_WIN, X1, mz, -Math.PI / 2, sideBays, 0.68, WARM); // the sun comes in over the -x wall and falls on the +x one
  wall(W, END_WIN, mx, Z0, 0, endBays, 0.62, WARM); wall(W, END_WIN, mx, Z1, Math.PI, endBays, 0.5, COOL);
  // pads on the wall behind each hoop, and a pair of doors in each corner of the far wall
  const padM = new THREE.MeshBasicMaterial({ map: padTexture(), color: 0xd0d0d0 }); padM.map.repeat.x = 6; // drawn like the walls, not lit by the stage
  const doorM = new THREE.MeshBasicMaterial({ map: doorTexture(), color: 0xd8d8d8 });
  for (const [z, turn, s] of [[Z0, 0, 1], [Z1, Math.PI, -1]]) {
    const pad = mesh(new THREE.PlaneGeometry(7.2, 1.9), padM, { cast: false }); pad.rotation.y = turn; add(pad, hoop.pos[0], 1.07, z + s * 0.03);
  }
  for (const sx of [-1, 1]) { const d = mesh(new THREE.PlaneGeometry(2, 2.25), doorM, { cast: false }); add(d, mx + sx * (W / 2 - 3.2), 1.125, Z0 + 0.03); }
  // a bench against each long wall, by the halfway line
  const seatM = mat(0xb98a55, { rough: 0.5 }), legM = mat(0x2a2d31, { rough: 0.5, metal: 0.4 });
  for (const sx of [-1, 1]) for (const dz of [-4.2, 4.2]) {
    const x = sx > 0 ? X1 - 0.55 : X0 + 0.55, z = mirrorZ + dz;
    add(mesh(new THREE.BoxGeometry(0.42, 0.05, 6), seatM, { cast: false, receive: true }), x, 0.46, z);
    for (const k of [-2.6, 0, 2.6]) add(mesh(new THREE.BoxGeometry(0.36, 0.44, 0.06), legM, { cast: false }), x, 0.22, z + k);
  }

  // ---- sun through the windows, lying on the boards ----
  {
    const rowsOf = win => Math.max(1, Math.round((win[1] - win[0]) / PANE_H));
    const lay = (win, quads) => {
      const pos = [], uv = [], idx = [];
      for (const [ax, az, bx, bz] of quads) { // a pane's two bottom corners on the wall; every corner slides along the sunbeam to the floor
        const c = [[ax, az, win[0]], [bx, bz, win[0]], [bx, bz, win[1]], [ax, az, win[1]]].map(([x, z, y]) => [x + y * SUN.x, z + y * SUN.z]);
        if (c.some(([x, z]) => x < X0 + 0.2 || x > X1 - 0.2 || z < Z0 + 0.2 || z > Z1 - 0.2)) continue;
        const n = pos.length / 3; for (const [x, z] of c) pos.push(x, 0, z);
        uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(n, n + 2, n + 1, n, n + 3, n + 2);
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
      const sunM = new THREE.MeshBasicMaterial({ map: patchTexture(rowsOf(win)), color: 0xffe2b0, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const m = new THREE.Mesh(geo, sunM); m.position.y = 0.0035; m.renderOrder = 1; group.add(m);
    };
    const panes = (len, bays, each) => { const out = [], bw = len / bays, pw = (bw - 2 * WIN_INSET) / PANES; for (let b = 0; b < bays; b++) for (let p = 0; p < PANES; p++) { const a = b * bw + WIN_INSET + p * pw + 0.05; out.push(each(a, a + pw - 0.1)); } return out; };
    lay(SIDE_WIN, panes(L, sideBays, (a, b) => [X0, Z0 + a, X0, Z0 + b])); // the sun is on the -x side and the +z end
    lay(END_WIN, panes(W, endBays, (a, b) => [X0 + a, Z1, X0 + b, Z1]));
  }

  // ---- roof: dark deck, a skylight down the middle, trusses and lamps ----
  const deck = mesh(new THREE.PlaneGeometry(W, L), mat(0x1d2024, { rough: 1 }), { cast: false }); deck.rotation.x = Math.PI / 2; add(deck, mx, H, mz);
  const skyT = skylightTexture(); skyT.repeat.set(1, Math.round((L - 6) / 2.4));
  const sky = mesh(new THREE.PlaneGeometry(3.4, L - 6), new THREE.MeshBasicMaterial({ map: skyT, color: new THREE.Color(1.5, 1.6, 1.75) }), { cast: false }); sky.rotation.x = Math.PI / 2; add(sky, mx, H - 0.02, mz);
  const steel = new THREE.Group(); group.add(steel); // hidden from above, so the overhead camera looks straight down at the shot
  const trussM = new THREE.MeshStandardMaterial({ map: trussTexture(), color: 0x3a4047, roughness: 0.6, metalness: 0.3, alphaTest: 0.5, side: THREE.DoubleSide }); trussM.map.repeat.x = Math.round(W / 2.5);
  const bw = L / sideBays, spots = [];
  for (let i = 1; i < sideBays; i++) {
    const z = Z0 + i * bw, t = mesh(new THREE.PlaneGeometry(W, 1.1), trussM, { cast: false }); t.position.set(mx, H - 0.6, z); steel.add(t);
    for (const fx of [-0.34, -0.12, 0.12, 0.34]) spots.push([mx + fx * W, z]);
  }
  const shade = new THREE.InstancedMesh(new THREE.ConeGeometry(0.3, 0.26, 20, 1, true), mat(0x2a2d31, { rough: 0.5, metal: 0.4, extra: { side: THREE.DoubleSide } }), spots.length);
  const glow = new THREE.InstancedMesh(new THREE.CircleGeometry(0.27, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 1.6) }), spots.length);
  const cord = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 1, 0.02), mat(0x2a2d31), spots.length);
  const o = new THREE.Object3D();
  spots.forEach(([x, z], i) => {
    o.rotation.set(0, 0, 0); o.position.set(x, H - 2.07, z); o.updateMatrix(); shade.setMatrixAt(i, o.matrix);
    o.position.set(x, H - 1.6, z); o.updateMatrix(); cord.setMatrixAt(i, o.matrix);
    o.rotation.set(Math.PI / 2, 0, 0); o.position.set(x, H - 2.18, z); o.updateMatrix(); glow.setMatrixAt(i, o.matrix);
  });
  steel.add(shade, glow, cord);
  stage.onFrame(() => { const v = stage.camera.position.y < H - 2.4; if (v !== steel.visible) { steel.visible = v; stage.invalidate(); } });

  // ---- the floor mirrors the room: photograph it once from the middle of the court, then bend each reflection to the walls ----
  try {
    const probe = new THREE.Vector3(mx, 1.6, mz), env = photograph(stage.renderer, group, probe);
    for (const m of [floorM, paintM]) { m.envMap = env; m.envMapIntensity = 1.25; boxProject(m, probe, new THREE.Vector3(X0, 0, Z0), new THREE.Vector3(X1, H, Z1)); }
  } catch (e) { console.warn('hall reflections off', e); }

  return { group, lines: all, mirrorZ, farHoop: [hoop.pos[0], hoop.pos[1], flip(hz)] };
}

/** One picture of the whole room in every direction, blurred in steps so a rougher surface can use a softer copy. */
function photograph(renderer, group, at) {
  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
  const cam = new THREE.CubeCamera(0.1, 200, rt); cam.position.copy(at);
  const scene = new THREE.Scene(), parent = group.parent;
  const sun = new THREE.DirectionalLight(0xffdcb0, 1.6); sun.position.set(-8, 8.5, 7);
  scene.add(group, new THREE.HemisphereLight(0xdfe8f5, 0x8a7458, 1.5), sun);
  cam.update(renderer, scene);
  if (parent) parent.add(group); else scene.remove(group);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromCubemap(rt.texture).texture;
  pm.dispose(); rt.dispose();
  return env;
}

/**
 * A reflection map is a picture taken from one spot, so by itself it shows the same windows wherever on the floor you
 * look. This follows each reflected ray to where it meets the room's walls and looks that point up instead, which puts
 * every window's reflection under its own window.
 */
function boxProject(m, probe, lo, hi) {
  const find = 'reflectVec = inverseTransformDirection( reflectVec, viewMatrix );', chunk = THREE.ShaderChunk && THREE.ShaderChunk.envmap_physical_pars_fragment;
  if (!chunk || !chunk.includes(find)) return; // a different three.js: keep the plain reflection
  const glow = 'return PI * envMapColor.rgb * envMapIntensity;';
  // the room also lights the floor evenly from every side; most of that is left out, or it would wash out the athlete's shadow
  const fixed = chunk.replace(glow, 'return PI * envMapColor.rgb * envMapIntensity * 0.12;').replace(find, find + `
    { vec3 hd = normalize( reflectVec ); vec3 ha = ( hallHi - vHallPos ) / hd; vec3 hb = ( hallLo - vHallPos ) / hd; vec3 hk = max( ha, hb );
      reflectVec = vHallPos + hd * min( min( hk.x, hk.y ), hk.z ) - hallProbe; }`);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { hallProbe: { value: probe }, hallLo: { value: lo }, hallHi: { value: hi } });
    sh.vertexShader = 'varying vec3 vHallPos;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n\tvHallPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    sh.fragmentShader = 'varying vec3 vHallPos;\nuniform vec3 hallProbe;\nuniform vec3 hallLo;\nuniform vec3 hallHi;\n' + sh.fragmentShader.replace('#include <envmap_physical_pars_fragment>', fixed);
  };
  m.customProgramCacheKey = () => 'hall-box';
}

// ---------- drawn surfaces ----------
function rng(seed) { let a = seed; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function texture(c, repeat = true) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

/**
 * One bay of wall, `bayW` metres wide and the full height: painted block, a pier at each edge, a steel rail, and a
 * window from win[0] to win[1] metres up with the sky in its panes. The paint is drawn WALL_DIM times as bright as it
 * should look and the sky at full brightness; the wall's material turns both back up together.
 */
function bayTexture(bayW, win) {
  const PW = 512, PH = 1024, [c, g] = canvas(PW, PH), r = rng(Math.round(win[0] * 10) + 7);
  const X = m => m / bayW * PW, Y = m => PH - m / H * PH;
  const lin = v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4, srgb = v => v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
  const dim = hex => '#' + [1, 3, 5].map(i => Math.round(255 * srgb(lin(parseInt(hex.slice(i, i + 2), 16) / 255) * WALL_DIM)).toString(16).padStart(2, '0')).join('');
  const rect = (xa, ya, xb, yb, fill) => { g.fillStyle = fill; g.fillRect(X(xa), Y(yb), X(xb) - X(xa), Y(ya) - Y(yb)); };
  rect(0, 0, bayW, H, dim('#e4e0d6'));
  g.strokeStyle = 'rgba(0,0,0,0.13)'; g.lineWidth = 1; // block courses, every other one offset
  for (let y = 0.2, k = 0; y < H; y += 0.2, k++) { g.beginPath(); g.moveTo(0, Y(y)); g.lineTo(PW, Y(y)); g.stroke(); for (let x = (k % 2) * 0.2; x < bayW; x += 0.4) { g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x), Y(y + 0.2)); g.stroke(); } }
  { const sh = g.createLinearGradient(0, Y(H), 0, Y(0)); sh.addColorStop(0, 'rgba(0,0,0,0.30)'); sh.addColorStop(0.3, 'rgba(0,0,0,0)'); sh.addColorStop(0.8, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.22)'); g.fillStyle = sh; g.fillRect(0, 0, PW, PH); } // darker under the roof and down by the floor
  rect(0, 0, 0.2, H, dim('#cfcbc1')); rect(bayW - 0.2, 0, bayW, H, dim('#cfcbc1')); // piers
  rect(0.2, 0, 0.23, H, 'rgba(0,0,0,0.25)'); rect(bayW - 0.23, 0, bayW - 0.2, H, 'rgba(0,0,0,0.25)');
  rect(0, 0, bayW, 0.14, dim('#3a3e44'));           // skirting
  rect(0, 2.9, bayW, 3.06, dim('#474c53'));         // steel rail under the windows
  rect(0, H - 0.45, bayW, H, dim('#474c53'));       // eaves beam
  rect(WIN_INSET - 0.07, win[0] - 0.07, bayW - WIN_INSET + 0.07, win[1] + 0.07, dim('#3a3e44')); // window frame
  const rows = Math.max(1, Math.round((win[1] - win[0]) / PANE_H)), pw = (bayW - 2 * WIN_INSET) / PANES, ph = (win[1] - win[0]) / rows, bar = 0.035;
  const sky = g.createLinearGradient(0, Y(win[1]), 0, Y(win[0])); sky.addColorStop(0, '#a9c9ee'); sky.addColorStop(1, '#eef4fa');
  g.save(); g.beginPath();
  for (let i = 0; i < PANES; i++) for (let j = 0; j < rows; j++) g.rect(X(WIN_INSET + i * pw + bar), Y(win[0] + (j + 1) * ph - bar), X(pw - 2 * bar), (ph - 2 * bar) / H * PH);
  g.clip(); g.fillStyle = sky; g.fillRect(0, 0, PW, PH);
  if (win[0] < 4.5) for (let i = 0; i < 26; i++) { // tree tops across the bottom of a low window, out of focus
    const x = r() * bayW, y = win[0] + r() * 1.1 - 0.2, rad = 0.5 + r() * 0.7, col = `${70 + r() * 30 | 0},${104 + r() * 30 | 0},${72 + r() * 20 | 0}`;
    // drawn again one bay to each side, so the tree line carries on across the piers
    for (const dx of [-bayW, 0, bayW]) { const gr = g.createRadialGradient(X(x + dx), Y(y), 0, X(x + dx), Y(y), X(rad)); gr.addColorStop(0, `rgba(${col},0.9)`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(X(x + dx - rad), Y(y + rad), X(2 * rad), 2 * rad / H * PH); }
  }
  g.restore();
  return texture(c);
}
/** Wall padding: one panel with a seam at its edge. */
function padTexture() {
  const [c, g] = canvas(64, 64); g.fillStyle = '#0b6b4c'; g.fillRect(0, 0, 64, 64);
  const gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(0,0,0,0.35)'); gr.addColorStop(0.08, 'rgba(255,255,255,0.06)'); gr.addColorStop(0.92, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.35)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return texture(c);
}
/** A pair of doors, each with a narrow window. */
function doorTexture() {
  const [c, g] = canvas(128, 144); g.fillStyle = '#23262a'; g.fillRect(0, 0, 128, 144);
  for (const x of [5, 66]) { g.fillStyle = '#3c5a52'; g.fillRect(x, 6, 57, 138); g.fillStyle = '#10130f'; g.fillRect(x + 20, 22, 17, 46); g.fillStyle = '#b9bec6'; g.fillRect(x === 5 ? x + 47 : x + 5, 80, 5, 14); }
  return texture(c, false);
}
/** One patch of sun: bright in the middle, soft at the edges, crossed by the shadows of the glazing bars between a window's `rows` of panes. */
function patchTexture(rows) {
  const N = 64, [c, g] = canvas(N, N);
  for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(255,255,255,${0.22 + i * 0.05})`; g.fillRect(i, i * 0.6, N - 2 * i, N - 1.2 * i); }
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,0.75)'; for (let i = 1; i < rows; i++) g.fillRect(0, i * N / rows - 1, N, 2);
  return texture(c, false);
}
/** The skylight: a row of bright panes between dark bars. */
function skylightTexture() {
  const [c, g] = canvas(64, 64); g.fillStyle = '#1d2024'; g.fillRect(0, 0, 64, 64);
  const gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, '#c6dcf3'); gr.addColorStop(0.5, '#f2f7fc'); gr.addColorStop(1, '#c6dcf3');
  g.fillStyle = gr; g.fillRect(3, 2, 27, 60); g.fillRect(34, 2, 27, 60); return texture(c);
}
/** A steel truss seen side on: two chords with a zigzag of struts between them. Clear where there is no steel. */
function trussTexture() {
  const PW = 128, PH = 64, [c, g] = canvas(PW, PH); g.clearRect(0, 0, PW, PH);
  g.fillStyle = '#fff'; g.fillRect(0, 0, PW, 7); g.fillRect(0, PH - 7, PW, 7);
  g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, PH - 4); g.lineTo(PW / 2, 4); g.lineTo(PW, PH - 4); g.stroke();
  g.fillRect(PW / 2 - 2, 0, 4, PH); g.fillRect(0, 0, 2, PH); g.fillRect(PW - 2, 0, 2, PH);
  return texture(c);
}
