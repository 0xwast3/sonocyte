import * as THREE from 'three';
import { Pipeline } from './post.js';
import { studio } from './env.js';
import { Mats, U, glassMat } from './mats.js';
import { buildInstrument, screenTexture, O, NODES, BASE_TOP } from './model.js';
import { buildCell, updateCell, loadCellMaps, CU } from './cell.js';
import { buildFigures, updateFigures } from './figures.js';
import * as TL from './timeline.js';
import { TXT } from './text.js';

const qs = new URLSearchParams(location.search);
const num = (k, d) => (qs.has(k) && qs.get(k) !== '' ? parseFloat(qs.get(k)) : d);
const $ = (s) => document.querySelector(s);
const FIG_W = 1028, FIG_H = 700;
const DEG = Math.PI / 180, TAU = Math.PI * 2;
const W = (k) => (TAU * k) / 25;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const { sm, jr } = TL;

// ---------- page fit ----------
function fit() {
  const f = Math.max(0.2, Math.min(innerWidth / 1028, innerHeight / 1440));
  document.documentElement.style.setProperty('--fit', f.toFixed(4));
  return f;
}
let FIT = fit();

// ---------- callouts ----------
const coRoot = $('.callouts');
TXT.parts.forEach((p, i) => {
  const el = document.createElement('i');
  el.className = 'co';
  el.innerHTML = `<b>${i + 1}</b><span>${p.name}</span>`;
  coRoot.appendChild(el);
});
const CO = [...document.querySelectorAll('.co')];
const STATUS = $('.foot .status');

// ---------- renderer and the room ----------
const canvas = $('.fig canvas');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.info.autoReset = false;

const scene = new THREE.Scene();
studio(renderer, scene, { env: num('env', 0.62), key: num('key', 2.0), rim: num('rim', 0.75) });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.ShadowMaterial({ opacity: 0.14, depthWrite: false }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.renderOrder = -2; scene.add(ground);
const softTex = (w, h, r) => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.shadowColor = '#000'; x.shadowBlur = 30; x.shadowOffsetX = 512; x.fillStyle = '#000';
  x.beginPath(); x.roundRect(-512 + 128 - w / 2, 128 - h / 2, w, h, r); x.fill();
  return new THREE.CanvasTexture(c);
};
const blob = new THREE.Mesh(new THREE.PlaneGeometry(5.0 * 1.3, 1.5 * 1.9), new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: softTex(190, 150, 30), transparent: true, opacity: 0.26, depthWrite: false }));
blob.rotation.x = -Math.PI / 2; blob.position.set(0, 0.003, 0); blob.renderOrder = -1; scene.add(blob);

// ---------- the levitator ----------
const mats = new Mats();
const { parts, live } = buildInstrument(mats);
const G = {};
for (const p of parts) { scene.add(p.node); G[p.name] = p; }
const dish = new THREE.Mesh(live.dish, glassMat({ base: 0.05, edge: 0.6, iri: 0.15 })); dish.renderOrder = 3; scene.add(dish);
// LEDs on the front panel each get their own light
const ledMats = live.leds.map((m) => (m.material = new THREE.MeshBasicMaterial({ color: '#ffffff' })));
// the screen: frequency and where the drop is
const scrTex = screenTexture((x, f, pos) => {
  x.fillStyle = '#7fd8ff'; x.font = '500 44px "JetBrains Mono", monospace'; x.textBaseline = 'middle'; x.textAlign = 'left';
  x.fillText(f, 18, 38); x.font = '500 17px "JetBrains Mono", monospace'; x.fillStyle = '#ff7ac8'; x.fillText('kHz', 150, 28);
  x.fillStyle = '#9fb3c4'; x.fillText(pos, 18, 76);
});
{ const m = live.screen.material; m.map = scrTex; m.emissiveMap = scrTex; m.emissive = new THREE.Color(1, 1, 1); m.emissiveIntensity = 1.3; m.needsUpdate = true; }
let scrLast = '';
if (document.fonts) document.fonts.ready.then(() => { scrLast = ''; });

// the drop: clear medium, a little flattened along the sound axis
const drop = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), glassMat({ base: 0.012, edge: 0.48, iri: 0.32, env: 0.9, tint: '#e6f2ff' }));
drop.renderOrder = 6; scene.add(drop);
// a soft shadow of the drop on the dish: it never touches it
const dropShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.2), new THREE.MeshBasicMaterial({ color: '#1a2030', alphaMap: softTex(120, 110, 55), transparent: true, opacity: 0.2, depthWrite: false }));
dropShadow.rotation.x = -Math.PI / 2; dropShadow.renderOrder = 2; scene.add(dropShadow);
// the standing wave: faint rings in the pressure nodes either side of the drop
const ringMat = (k) => new THREE.ShaderMaterial({
  uniforms: { uA: { value: 0 }, uK: { value: k } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
  fragmentShader: `uniform float uA; uniform float uK; varying vec3 vN; varying vec3 vV;
    void main(){ float fr = 1. - abs(dot(normalize(vN), normalize(vV)));
      vec3 c = 0.5 + 0.5 * cos(6.2831 * (uK + fr * 0.6 + vec3(0., .33, .67)));
      gl_FragColor = vec4(c * (0.35 + 0.65 * fr) * uA, 1.); }`
});
const nodeRings = [];
for (const s of [-1, 1]) NODES.forEach((x, i) => {
  const m = new THREE.Mesh(new THREE.TorusGeometry(0.26 - i * 0.03, 0.006, 8, 96).rotateY(Math.PI / 2), ringMat(i * 0.2 + (s > 0 ? 0.5 : 0)));
  m.renderOrder = 7; scene.add(m); nodeRings.push({ m, s, x, i });
});

// ---------- the cell, in the drop ----------
const maps = await loadCellMaps();
const cell = buildCell(maps);
const CELL_SCALE = 0.9, FACE_AZ = 76;
cell.group.scale.setScalar(CELL_SCALE);
cell.group.position.copy(O);
cell.group.rotation.y = (90 - FACE_AZ) * DEG;
scene.add(cell.group);
cell.group.updateMatrixWorld(true);
const anchorW = (k) => cell.anchors[k].clone().applyMatrix4(cell.group.matrixWorld);

// ---------- camera ----------
const camera = new THREE.PerspectiveCamera(18, FIG_W / FIG_H, 0.4, 80);
const pipe = new Pipeline(renderer, CU.uRamp.value);
const P8 = TL.P8, at = (v) => [v.x, v.y, v.z];
// each station leans toward its organelle but keeps the whole cell in the frame, the paper round it
const mid = (k, w = 0.38) => at(O.clone().lerp(anchorW(k), w));
const camAt = TL.makeCamera([
  P8(mid('nucleus'), 90, 7, 7.2),
  P8(mid('ribosomes'), 64, 12, 7.4),
  P8(mid('er'), 100, 4, 7.3),
  P8(mid('golgi'), 66, 6, 7.2),
  P8(mid('mito'), 92, 15, 7.4),
  P8(mid('membrane'), 60, 3, 7.5)
]);

// ---------- adaptive size: a ladder of quality tiers ----------
const TIERS = [[1, 4, true], [1, 2, true], [0.86, 2, true], [0.86, 2, false], [0.72, 2, false], [0.6, 2, false]];
let tier = Math.min(TIERS.length - 1, num('tier', 0));
const DPR_CAP = num('dpr', 2);
let PW = 0, PH = 0;
function resize() {
  FIT = fit();
  const T = TIERS[tier];
  const pr = Math.min(window.devicePixelRatio || 1, DPR_CAP) * FIT * T[0] * num('scale', 1);
  PW = Math.round(FIG_W * pr); PH = Math.round(FIG_H * pr);
  renderer.setSize(PW, PH, false);
  pipe.msaa = Math.min(num('msaa', 4), T[1]);
  pipe.aoOn = num('ao', 1) > 0 && T[2];
  pipe.setSize(PW, PH);
}
resize();

// ---------- the levitator at work ----------
const ledCol = new THREE.Color(), tmpC = new THREE.Color();
function updateLevitator(t, dx) {
  // every emitter ring lights by its own phase; while the drop is steered the phase leans toward one side
  const steer = dx / 0.14;
  live.rings.forEach((im, side) => {
    const s = side === 0 ? -1 : 1;
    live.dirs.forEach(({ d, ring, th }, i) => {
      const ph = ring * 0.11 - t * 0.4 + s * steer * d.z * 0.25 + 0.04 * Math.sin(th * 3 + W(5) * t);
      const k = 0.55 + 0.45 * Math.sin(W(25) * t - ring * 0.9);
      tmpC.setHSL(((ph % 1) + 1) % 1, 1, 0.55, THREE.SRGBColorSpace).multiplyScalar(0.6 + 1.4 * k);
      im.setColorAt(i, tmpC);
    });
    im.instanceColor.needsUpdate = true;
  });
  ledMats.forEach((m, i) => {
    const on = 0.5 + 0.5 * Math.sin(W(25) * t - i * 0.8);
    ledCol.setHSL((i / 8 + t / 25) % 1, 1, 0.55, THREE.SRGBColorSpace).multiplyScalar(0.25 + 1.6 * on * on);
    m.color.copy(ledCol);
  });
  G.frame.pulse.value = 0.5 + 0.5 * Math.sin(W(20) * t);
  live.fan.rotation.y = W(40) * t;
  for (const b of live.beads) b.m.position.set(b.s * 1.24 + dx, O.y + 0.012 * Math.sin(W(10) * t + b.s), 0.004 * Math.sin(W(7) * t));
  for (const r of nodeRings) {
    r.m.position.set(r.s * r.x + dx, O.y, 0);
    const k = 0.5 + 0.5 * Math.sin(W(25) * t - r.i * 1.2 + r.s);
    r.m.scale.setScalar(0.92 + 0.14 * k);
    r.m.material.uniforms.uA.value = 0.18 + 0.5 * k;
  }
  const mm = dx * 10;
  const pos = `node ${Math.round(dx / 0.14) >= 0 ? '+' : ''}${Math.round(dx / 0.14)}  ${mm >= 0 ? '+' : '-'}${Math.abs(mm).toFixed(2)} mm`;
  if (pos !== scrLast) { scrLast = pos; scrTex.userData.draw('40.0', pos); }
}

// ---------- callouts, status ----------
const proj = new THREE.Vector3();
const extraAnchors = [new THREE.Vector3(), new THREE.Vector3()];
function updateCallouts(t, win, dx) {
  const act = TL.stationAt(t);
  cell.group.updateMatrixWorld(true);
  const keys = ['nucleus', 'ribosomes', 'er', 'golgi', 'mito', 'membrane'];
  extraAnchors[0].set(-1.34, O.y + 0.62, 0.42);
  extraAnchors[1].set(1.24 + dx, O.y + 0.04, 0.0);
  for (let i = 0; i < CO.length; i++) {
    const el = CO[i];
    if (i < 6) proj.copy(cell.anchors[keys[i]]).applyMatrix4(cell.inner.matrixWorld); else proj.copy(extraAnchors[i - 6]);
    proj.project(camera);
    let v = TL.calloutVis(t, i);
    const on = act === i;
    if (el._on !== on) { el.classList.toggle('on', on); el._on = on; }
    if (win > 0.02 && !on) v *= 1 - Math.min(1, win * 1.4);
    const edge = Math.min(1 - Math.abs(proj.x), 1 - Math.abs(proj.y));
    v *= clamp(edge / 0.06) * (proj.z < 1 ? 1 : 0);
    if (v < 0.01) { if (el._o !== 0) { el.style.opacity = '0'; el._o = 0; } continue; }
    const flip = proj.x > 0.45;
    if (el._f !== flip) { el.classList.toggle('flip', flip); el._f = flip; }
    el.style.transform = `translate3d(${((proj.x * 0.5 + 0.5) * FIG_W).toFixed(2)}px,${((0.5 - proj.y * 0.5) * FIG_H).toFixed(2)}px,0) scale(${(0.6 + 0.4 * v).toFixed(3)})`;
    el.style.opacity = v.toFixed(3); el._o = v;
  }
}
let lastStatus = '';
function updateStatus(t) {
  let e = TXT.events[0]; for (const x of TXT.events) if (t >= x[0]) e = x;
  if (e[1] !== lastStatus) { STATUS.textContent = e[1]; lastStatus = e[1]; }
}
// the scan line crosses the panel every five seconds
function scanU(tm) {
  const p = (((tm - 0.6) % 5) + 5) % 5;
  return p < 3.4 ? -0.06 + 1.4 * p / 3.4 : 9;
}

// ---------- drawings and the three text plates ----------
const FIGS = buildFigures(document);
const PLROOT = $('.plates');
const PL = [...document.querySelectorAll('.pl')].map((el) => ({ el, v: el.querySelector('.v'), u: el.querySelector('s u'), txt: '', w: '', on: false }));
const PLATE_OF = [0, 0, 0, 1, 1, 2];
function updatePlates(t, dx) {
  const st = TL.stationAt(t);
  const act = st >= 0 ? PLATE_OF[st] : 2;
  const back = 1 - sm(jr(t, 22.6, 24.6));          // everything winds back before the loop closes
  const aa = Math.round(312 * sm(jr(t, 2.6, 9.8)) * back);
  const pk = Math.round(9 * sm(jr(t, 10.2, 14.8)) * back);
  const mm = dx * 10;
  const vals = [`${aa} aa`, t >= 15 && t < 17.5 ? 'out' : `${pk}/9`, `${mm >= 0 ? '+' : '-'}${Math.abs(mm).toFixed(2)} mm`];
  const bars = [jr(t, 2.5, 10) * back, jr(t, 10, 17.5) * back, 0.86 + 0.1 * Math.sin(W(5) * t) + 0.04 * Math.abs(dx) / 0.14];
  PL.forEach((P, i) => {
    if (P.txt !== vals[i]) { P.v.textContent = vals[i]; P.txt = vals[i]; }
    const w = (clamp(bars[i]) * 100).toFixed(1) + '%';
    if (P.w !== w) { P.u.style.width = w; P.w = w; }
    const on = act === i;
    if (P.on !== on) { P.el.classList.toggle('on', on); P.on = on; }
  });
  const touring = true;
  if (PLROOT._t !== touring) { PLROOT.classList.toggle('touring', touring); PLROOT._t = touring; }
}

// ---------- one frame ----------
const camV = { t: new THREE.Vector3(), d: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3() };
function frame(t) {
  renderer.info.reset();
  U.uTime.value = t;
  const sw = TL.sweepY(t);
  U.uSweep.value = sw; CU.uSweep.value = sw;
  const { dx, turn } = TL.dropAt(t);
  // the drop and the cell in it
  drop.position.set(O.x + dx, O.y, O.z);
  const wob = Math.sin(W(10) * t);
  drop.scale.set(0.95 + 0.012 * wob, 1.03 - 0.006 * wob, 1.03 - 0.006 * wob);
  cell.group.position.copy(drop.position);
  cell.group.rotation.y = (90 - FACE_AZ) * DEG + turn;
  dropShadow.position.set(dx, BASE_TOP + 0.034, 0.04);
  dropShadow.material.opacity = 0.18 + 0.03 * wob;
  updateLevitator(t, dx);
  // camera
  const z = qs.has('cam') ? qs.get('cam').split(',').map(Number) : camAt(t);
  camV.t.set(z[0], z[1], z[2]);
  const az = z[3] * DEG, el = z[4] * DEG;
  camV.d.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  camera.position.copy(camV.t).addScaledVector(camV.d, z[5]);
  camera.lookAt(camV.t);
  camera.updateMatrix();
  camV.r.setFromMatrixColumn(camera.matrix, 0); camV.u.setFromMatrixColumn(camera.matrix, 1);
  camera.position.addScaledVector(camV.r, -(z[6] || 0)).addScaledVector(camV.u, -(z[7] || 0));
  camera.near = Math.max(0.3, z[5] - 6); camera.far = z[5] + 14;
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  updateCell(cell, t, TL.flowAt(t), (PH / (2 * Math.tan(9 * DEG))) * CELL_SCALE);
  const win = sm(clamp((10.6 - z[5]) / 4));
  updateCallouts(t, win, dx);
  updateStatus(t);
  const sU = scanU(Math.max(0, t - 0.5));
  updateFigures(FIGS, t, TL.stationAt(t), dx, sU);
  updatePlates(t, dx);
  pipe.render(scene, camera, {
    exposure: num('exp', 1.0), ao: num('aos', 0.85), aoRadius: Math.min(0.3, Math.max(0.05, z[5] * 0.012)),
    window: win, bloom: num('bloom', 0.3), scan: sU < 8 ? sU : -9, time: t
  });
}

// ---------- the clock: a 25 s loop, pause on click or space ----------
const FIXED = qs.has('t') ? num('t', 8) : null;
let t0 = performance.now(), paused = false, pausedAt = 0, raf = 0, last = performance.now();
const hint = $('.hint');
const fpsEl = $('.fps');
let showFps = qs.has('fps');
if (showFps) fpsEl.classList.add('on');
const ft = new Float32Array(120); let fi = 0, fn = 0, slow = 0, guard = performance.now() + 2500, lastTier = 0, lastFps = 0;
function watch(now, dt) {
  if (dt > 250 || now < guard) return;
  ft[fi] = dt; fi = (fi + 1) % ft.length; fn = Math.min(fn + 1, ft.length);
  slow = slow * 0.985 + (dt > 21 ? 1 : 0) * 0.015;
  if (!qs.has('lock') && slow > 0.34 && tier < TIERS.length - 1 && now - lastTier > 2200) { tier++; lastTier = now; slow = 0; resize(); }
  if (showFps && now - lastFps > 400) {
    lastFps = now; let s = 0, w = 0; for (let i = 0; i < fn; i++) { s += ft[i]; w = Math.max(w, ft[i]); }
    const a = s / Math.max(1, fn);
    fpsEl.textContent = `${(1000 / a).toFixed(0)} fps · ${a.toFixed(1)} ms avg · ${w.toFixed(1)} ms worst · ${PW}×${PH} · tier ${tier} · ${renderer.info.render.calls} calls · ${(renderer.info.render.triangles / 1000).toFixed(0)}k tris`;
  }
}
function loop(now) {
  raf = requestAnimationFrame(loop);
  const dt = now - last; last = now;
  frame(((((now - t0) / 1000) % TL.LOOP) + TL.LOOP) % TL.LOOP);
  watch(now, dt);
}
function pause(p) {
  if (FIXED !== null || p === paused) return;
  paused = p;
  if (p) { pausedAt = performance.now(); cancelAnimationFrame(raf); hint.classList.add('show'); }
  else { t0 += performance.now() - pausedAt; last = performance.now(); guard = last + 600; raf = requestAnimationFrame(loop); hint.classList.remove('show'); }
}
addEventListener('resize', () => { resize(); if (FIXED !== null || paused) frame(FIXED ?? ((pausedAt - t0) / 1000) % TL.LOOP); });
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'Space') { e.preventDefault(); pause(!paused); }
  if (e.key === 'f' || e.key === 'F') { showFps = !showFps; fpsEl.classList.toggle('on', showFps); }
});
document.addEventListener('click', () => pause(!paused));
window.__seek = (t) => { frame(t); return { t, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, px: [PW, PH] }; };
document.body.classList.add('live');
if (FIXED !== null) frame(FIXED); else { t0 = performance.now(); raf = requestAnimationFrame(loop); }
window.__ready = true;
