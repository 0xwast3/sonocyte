// four textbook drawings under the model, sepia line art on old cream stock, each moving with the loop:
// the standing wave, one emitter dome, a mitochondrion, kinesin on a microtubule
const NS = 'http://www.w3.org/2000/svg';
// sepia ink on cream for the page; tools/plates.mjs swaps in a clean modern set for the repo pictures
export const SEPIA = { INK: '#2B2520', MUTED: '#6E6253', SUBTLE: '#9A8C76', LINE: '#D6C7A4', FILL: '#EADFC3', FILL2: '#E3D5B4', LIGHT: '#F8F0DD', HOT: '#D13A3F' };
let INK, MUTED, SUBTLE, LINE, FILL, FILL2, LIGHT, HOT;
export function useTheme(t) { ({ INK, MUTED, SUBTLE, LINE, FILL, FILL2, LIGHT, HOT } = t); }
useTheme(SEPIA);
const f1 = (v) => +v.toFixed(2);
function smoothPath(pts, close) {
  // a Catmull Rom spline through the points, written as cubic beziers
  const n = pts.length, P = (i) => pts[close ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  let d = `M${f1(P(0)[0])} ${f1(P(0)[1])}`;
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f1(c1[0])} ${f1(c1[1])} ${f1(c2[0])} ${f1(c2[1])} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d + (close ? ' Z' : '');
}
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
// a numbered leader: the number, a hairline to the part, a dot where it lands
function leader(g, n, nx, ny, tx, ty, side) {
  const grp = el('g', { class: 'ld' }, g);
  const ex = side < 0 ? nx + 6 : nx - 6;
  el('line', { x1: ex, y1: ny, x2: tx, y2: ty, stroke: INK, 'stroke-width': 0.55 }, grp);
  el('circle', { cx: tx, cy: ty, r: 0.9, fill: INK }, grp);
  const t = el('text', { x: nx, y: ny + 2.6, 'text-anchor': 'middle', 'font-size': 7.4, 'font-family': 'Inter, sans-serif', 'font-weight': 600, fill: INK }, grp);
  t.textContent = n;
  return grp;
}

function labelTxt(g, txt, x, y, tx, ty) {
  const gg = el('g', {}, g);
  el('line', { x1: x + 12, y1: y - 2.4, x2: tx, y2: ty, stroke: INK, 'stroke-width': 0.5 }, gg);
  el('circle', { cx: tx, cy: ty, r: 0.85, fill: INK }, gg);
  const t = el('text', { x, y, 'font-size': 7, 'font-family': 'Inter, sans-serif', 'font-weight': 600, fill: INK }, gg);
  t.textContent = txt;
  return gg;
}


// ---------- Fig 1: the standing wave between two emitters; the drop in the middle node, beads in the others ----------
const WL = 20.5;                                   // half a wavelength on the plate
function figWave(svg) {
  const g = el('g', {}, svg);
  // emitters at both ends: a plate and five cans facing in
  for (const s of [-1, 1]) {
    const x = s < 0 ? 10 : 190;
    el('rect', { x: s < 0 ? 4 : 190, y: 32, width: 6, height: 86, fill: FILL2, stroke: INK, 'stroke-width': 0.9 }, g);
    for (let i = 0; i < 5; i++) el('rect', { x: s < 0 ? 10 : 184, y: 38 + i * 16, width: 6, height: 10, rx: 1, fill: LIGHT, stroke: INK, 'stroke-width': 0.6 }, g);
    el('line', { x1: x + (s < 0 ? 6 : -6), y1: 75, x2: x + (s < 0 ? 10 : -10), y2: 75, stroke: INK, 'stroke-width': 0.5 }, g);
  }
  el('line', { x1: 18, y1: 75, x2: 182, y2: 75, stroke: SUBTLE, 'stroke-width': 0.5, 'stroke-dasharray': '2 2' }, g);
  const moving = el('g', {}, g);
  const waveA = el('path', { d: '', fill: 'none', stroke: INK, 'stroke-width': 0.9 }, moving);
  const waveB = el('path', { d: '', fill: 'none', stroke: MUTED, 'stroke-width': 0.6, 'stroke-dasharray': '2.2 1.8' }, moving);
  const nodes = [], beads = [];
  for (let k = -3; k <= 3; k++) {
    const x = 100 + k * WL;
    nodes.push(el('text', { x, y: 128, 'text-anchor': 'middle', 'font-size': 6, 'font-family': 'Inter, sans-serif', 'font-weight': 600, fill: MUTED }, moving));
    nodes[nodes.length - 1].textContent = 'N';
    if (k !== 0) beads.push({ e: el('circle', { cx: x, cy: 75, r: 2.1, fill: LIGHT, stroke: INK, 'stroke-width': 0.6 }, moving), x, k });
    if (k < 3) { const a = el('text', { x: x + WL / 2, y: 24, 'text-anchor': 'middle', 'font-size': 6, 'font-family': 'Inter, sans-serif', 'font-weight': 600, fill: SUBTLE }, moving); a.textContent = 'A'; }
  }
  // the drop with a cell in it
  const drop = el('g', {}, moving);
  el('circle', { cx: 100, cy: 75, r: 9.5, fill: LIGHT, stroke: INK, 'stroke-width': 0.9 }, drop);
  el('circle', { cx: 100, cy: 75, r: 6.2, fill: FILL2, stroke: INK, 'stroke-width': 0.6 }, drop);
  el('circle', { cx: 100.6, cy: 73.6, r: 2.3, fill: MUTED }, drop);
  // radiation force arrows into the middle node
  const arrows = el('g', {}, moving);
  for (const s of [-1, 1]) el('path', { d: `M${100 + s * 17} 92 L${100 + s * 11} 92 M${100 + s * 13.5} 89.8 L${100 + s * 11} 92 L${100 + s * 13.5} 94.2`, fill: 'none', stroke: HOT, 'stroke-width': 0.8 }, arrows);
  const L = {};
  L.emit = leader(g, 1, 22, 140, 13, 116, -1);
  L.node = leader(g, 2, 60, 140, 100 - WL * 2, 80, -1);
  L.anti = leader(g, 3, 132, 12, 100 + WL * 1.5, 27, 1);
  L.drop = leader(g, 4, 118, 140, 104, 84, 1);
  L.bead = leader(g, 5, 160, 140, 100 + WL * 2, 77, 1);
  return { waveA, waveB, beads, drop, arrows, moving, L };
}

// ---------- Fig 2: one dome seen from the drop: 91 emitters in six rings, each lit by its phase ----------
function figArray(svg) {
  const g = el('g', {}, svg);
  const cx = 64, cy = 75;
  el('circle', { cx, cy, r: 52, fill: FILL, stroke: INK, 'stroke-width': 1.1 }, g);
  el('circle', { cx, cy, r: 49, fill: 'none', stroke: INK, 'stroke-width': 0.45 }, g);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; el('circle', { cx: f1(cx + Math.cos(a) * 50.5), cy: f1(cy + Math.sin(a) * 50.5), r: 0.9, fill: INK }, g); }
  const em = [], counts = [1, 6, 12, 18, 24, 30];
  counts.forEach((n, k) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + k * 0.37, rr = k * 8.1;
    em.push({ e: el('circle', { cx: f1(cx + Math.cos(a) * rr), cy: f1(cy + Math.sin(a) * rr), r: 3.1, fill: LIGHT, stroke: INK, 'stroke-width': 0.5 }, g), k, a }); } });
  // the waves leaving the dome and closing on the focus
  const waves = []; for (let i = 0; i < 5; i++) waves.push(el('path', { d: '', fill: 'none', stroke: MUTED, 'stroke-width': 0.6 }, g));
  const focus = el('g', {}, g);
  el('circle', { cx: 0, cy: 0, r: 3.4, fill: 'none', stroke: HOT, 'stroke-width': 0.9 }, focus);
  el('path', { d: 'M-6 0 L6 0 M0 -6 L0 6', stroke: HOT, 'stroke-width': 0.6 }, focus);
  const L = {};
  L.emit = leader(g, 1, 20, 140, cx - 16, cy + 6, -1);
  L.rim = leader(g, 2, 14, 14, cx - 34, cy - 37, -1);
  L.wave = leader(g, 3, 150, 14, 140, 52, 1);
  L.focus = leader(g, 4, 178, 140, 172, 80, 1);
  return { em, waves, focus, cx, cy, L };
}

// ---------- Fig 3: a mitochondrion in section: two membranes, cristae, matrix, ATP synthase on the folds ----------
function figMito(svg) {
  const g = el('g', {}, svg);
  const r = rng(29);
  const cap = (cx, cy, w, h) => { const o = []; for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); o.push([cx + Math.sign(c) * Math.pow(Math.abs(c), 0.62) * w, cy + Math.sign(s) * Math.pow(Math.abs(s), 0.9) * h]); } return o; };
  el('path', { d: smoothPath(cap(100, 72, 82, 40), true), fill: FILL, stroke: INK, 'stroke-width': 1.1 }, g);
  // inner membrane: runs round inside and folds into the matrix as cristae, top and bottom in turn
  const N = 9;
  const inner = cap(100, 72, 75, 33);
  // build cristae as separate tongues so they can sway
  const cristae = [];
  el('path', { d: smoothPath(inner, true), fill: FILL2, stroke: INK, 'stroke-width': 0.8 }, g);
  for (let i = 0; i < N; i++) {
    const x = 40 + i * 15, up = i % 2 === 0, y0 = up ? 72 - 31 : 72 + 31, depth = 26 + r() * 14;
    const c = el('path', { d: '', fill: FILL, stroke: INK, 'stroke-width': 0.75 }, g);
    cristae.push({ e: c, x, y0, up, depth, ph: r() * 6 });
  }
  // matrix: granules, a ring of DNA, ribosomes
  const dots = [];
  for (let i = 0; i < 26; i++) dots.push({ e: el('circle', { cx: 0, cy: 0, r: 0.8 + r() * 0.6, fill: MUTED }, g), x: 34 + r() * 132, y: 54 + r() * 36, ph: r() * 6 });
  el('circle', { cx: 132, cy: 80, r: 4.2, fill: 'none', stroke: INK, 'stroke-width': 0.6, 'stroke-dasharray': '1.4 0.9' }, g);
  // ATP synthase heads on the folds, and ATP leaving
  const heads = [], atp = [];
  cristae.forEach((c, i) => { if (i % 2) return; const h = el('g', {}, g); el('line', { x1: 0, y1: 0, x2: 0, y2: 3.2, stroke: INK, 'stroke-width': 0.6 }, h); el('circle', { cx: 0, cy: 4.4, r: 1.6, fill: LIGHT, stroke: INK, 'stroke-width': 0.5 }, h); heads.push({ g: h, c }); });
  for (let i = 0; i < 8; i++) atp.push(el('circle', { cx: 0, cy: 0, r: 1.1, fill: HOT, opacity: 0 }, g));
  const L = {};
  L.outer = leader(g, 1, 14, 14, 36, 42, -1);
  L.inner = leader(g, 2, 46, 140, 44, 101, -1);
  L.crista = leader(g, 3, 104, 140, 100, 104, -1);
  L.matrix = leader(g, 4, 186, 14, 150, 64, 1);
  L.synth = leader(g, 5, 160, 140, 140, 70, 1);
  return { cristae, dots, heads, atp, L };
}

// ---------- Fig 4: kinesin walking a microtubule, a vesicle in tow, 8 nm a step ----------
const STEP = 16, CX = 92;
function figWalk(svg) {
  const g = el('g', {}, svg);
  const defs = el('defs', {}, svg);
  const clip = el('clipPath', { id: 'mtclip' + Math.round(Math.random() * 1e6) }, defs);
  el('rect', { x: 4, y: 96, width: 192, height: 24 }, clip);
  // the microtubule: two walls of tubulin dimers that run past
  el('rect', { x: 4, y: 102, width: 192, height: 14, fill: FILL2, stroke: 'none' }, g);
  const track = el('g', { 'clip-path': `url(#${clip.getAttribute('id')})` }, g);
  const belt = el('g', {}, track);
  for (let i = -2; i < 26; i++) for (const y of [102, 110]) {
    el('rect', { x: i * 8 + 0.4, y, width: 3.6, height: 6, rx: 1.2, fill: i % 2 ? LIGHT : FILL, stroke: INK, 'stroke-width': 0.45 }, belt);
    el('rect', { x: i * 8 + 4.2, y, width: 3.4, height: 6, rx: 1.2, fill: FILL, stroke: INK, 'stroke-width': 0.45 }, belt);
  }
  el('line', { x1: 4, y1: 102, x2: 196, y2: 102, stroke: INK, 'stroke-width': 0.9 }, g);
  el('line', { x1: 4, y1: 116, x2: 196, y2: 116, stroke: INK, 'stroke-width': 0.9 }, g);
  // the motor: two heads, two necks, a stalk, the vesicle
  const neckA = el('path', { d: '', fill: 'none', stroke: INK, 'stroke-width': 0.9 }, g);
  const neckB = el('path', { d: '', fill: 'none', stroke: INK, 'stroke-width': 0.9 }, g);
  const stalk = el('path', { d: '', fill: 'none', stroke: INK, 'stroke-width': 1.1 }, g);
  const headA = el('ellipse', { rx: 4.6, ry: 3.4, fill: LIGHT, stroke: INK, 'stroke-width': 0.8 }, g);
  const headB = el('ellipse', { rx: 4.6, ry: 3.4, fill: LIGHT, stroke: INK, 'stroke-width': 0.8 }, g);
  const ves = el('g', {}, g);
  el('circle', { cx: 0, cy: 0, r: 24, fill: LIGHT, stroke: INK, 'stroke-width': 1 }, ves);
  el('circle', { cx: 0, cy: 0, r: 21.6, fill: 'none', stroke: INK, 'stroke-width': 0.45 }, ves);
  const r = rng(41); for (let i = 0; i < 16; i++) { const a = r() * 6.28, rr = r() * 15; el('circle', { cx: f1(Math.cos(a) * rr), cy: f1(Math.sin(a) * rr), r: 1 + r() * 1.3, fill: i % 4 ? MUTED : FILL2, stroke: INK, 'stroke-width': 0.3 }, ves); }
  const atp = el('circle', { r: 1.4, fill: HOT, opacity: 0 }, g);
  // the step, as a dimension
  const dim = el('g', {}, g);
  el('path', { d: 'M0 0 L0 5 M0 2.5 L16 2.5 M16 0 L16 5', fill: 'none', stroke: HOT, 'stroke-width': 0.6 }, dim);
  const dt = el('text', { x: 8, y: 11.5, 'text-anchor': 'middle', 'font-size': 5.6, 'font-family': 'Inter, sans-serif', 'font-weight': 600, fill: HOT }, dim); dt.textContent = '8 nm';
  const L = {};
  L.mt = leader(g, 1, 186, 140, 170, 116, 1);
  L.head = leader(g, 2, 18, 140, 70, 104, -1);
  L.stalk = leader(g, 3, 150, 92, 104, 78, 1);
  L.ves = leader(g, 4, 18, 18, 76, 36, -1);
  return { belt, neckA, neckB, stalk, headA, headB, ves, atp, dim, L };
}

export function buildFigures(root) {
  const cards = [...root.querySelectorAll('.figc svg')];
  return [figWave(cards[0]), figArray(cards[1]), figMito(cards[2]), figWalk(cards[3])];
}

const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const W25 = Math.PI * 2 / 25;
// index that runs through n items about `rate` times a second and lands back on 0 when the 25 s loop closes
function step(t, n, rate) { const laps = Math.max(1, Math.round(25 * rate / n)); return Math.floor((t / 25) * n * laps) % n; }
function hotLabel(g, on) {
  if (g._on === on) return;
  g._on = on;
  g.querySelectorAll('line,circle').forEach((e) => { e.setAttribute('stroke', on ? HOT : INK); if (e.tagName === 'circle') e.setAttribute('fill', on ? HOT : INK); });
  g.querySelector('text').setAttribute('fill', on ? HOT : INK);
}
function setAttr(e, k, v) { const key = '_' + k; if (e[key] !== v) { e[key] = v; e.setAttribute(k, v); } }

// one frame: t the loop clock, st the camera station (-1 none), dx how far the drop is steered, scan the 3D scan line
export function updateFigures(F, t, st, dx, scan = 9) {
  const hold = st < 0;
  const shift = dx / 0.14 * WL;
  // ---- Fig 1: the wave breathes in and out of phase, the beads tremble in their nodes, the whole pattern walks with the drop
  const A = F[0];
  const c = Math.cos(W25 * 25 * t);
  const pa = [], pb = [];
  for (let x = 18; x <= 182; x += 2) { const y = Math.sin((x - 100 - shift) / WL * Math.PI) * 18; pa.push([x - shift, 75 - y * c]); pb.push([x - shift, 75 + y * c]); }
  A.waveA.setAttribute('d', smoothPath(pa)); A.waveB.setAttribute('d', smoothPath(pb));
  A.moving.setAttribute('transform', `translate(${f1(shift)} 0)`);
  A.beads.forEach((b, i) => setAttr(b.e, 'cy', f1(75 + 1.1 * Math.sin(W25 * 20 * t + i * 1.7))));
  A.drop.setAttribute('transform', `translate(0 ${f1(0.6 * Math.sin(W25 * 10 * t))})`);
  A.arrows.setAttribute('opacity', f1(0.4 + 0.6 * Math.abs(c)));
  hotLabel(A.L.drop, hold); hotLabel(A.L.node, Math.abs(dx) > 0.02); hotLabel(A.L.emit, st === 5);
  // ---- Fig 2: every emitter lit by its phase, rings of wave close on the focus, the focus walks with the drop
  const B = F[1];
  B.em.forEach((m, i) => {
    const ph = ((m.k * 0.11 - t * 0.4 + (dx / 0.14) * Math.cos(m.a) * 0.25) % 1 + 1) % 1;
    setAttr(m.e, 'fill', ph < 0.12 ? HOT : ph < 0.5 ? MUTED : LIGHT);
  });
  const fx = 172 + (dx / 0.14) * 7, fy = 75;
  B.focus.setAttribute('transform', `translate(${f1(fx)} ${fy})`);
  B.waves.forEach((w, i) => {
    const u = ((t * 0.8 + i / B.waves.length) % 1);
    const R = 64 * (1 - u) + 4;
    const a0 = Math.PI - 0.55, a1 = Math.PI + 0.55;
    w.setAttribute('d', `M${f1(fx + Math.cos(a0) * R)} ${f1(fy + Math.sin(a0) * R)} A${f1(R)} ${f1(R)} 0 0 1 ${f1(fx + Math.cos(a1) * R)} ${f1(fy + Math.sin(a1) * R)}`);
    w.setAttribute('opacity', f1(Math.sin(u * Math.PI) * 0.9));
  });
  hotLabel(B.L.focus, Math.abs(dx) > 0.02 || hold); hotLabel(B.L.emit, st === 5);
  // ---- Fig 3: the cristae sway, granules drift, synthase heads turn, ATP leaves the fold
  const M = F[2];
  M.cristae.forEach((cr, i) => {
    const sw = 2.2 * Math.sin(W25 * 5 * t + cr.ph), d = cr.depth * (1 + 0.05 * Math.sin(W25 * 10 * t + i));
    const dir = cr.up ? 1 : -1, x = cr.x, y0 = cr.y0;
    const tip = [x + sw, y0 + dir * d];
    cr.e.setAttribute('d', `M${f1(x - 3.4)} ${f1(y0)} C${f1(x - 3.6 + sw * 0.3)} ${f1(y0 + dir * d * 0.6)} ${f1(tip[0] - 3.6)} ${f1(tip[1])} ${f1(tip[0])} ${f1(tip[1])} C${f1(tip[0] + 3.6)} ${f1(tip[1])} ${f1(x + 3.6 + sw * 0.3)} ${f1(y0 + dir * d * 0.6)} ${f1(x + 3.4)} ${f1(y0)}`);
    cr.tip = tip; cr.dir = dir;
  });
  M.dots.forEach((d, i) => { setAttr(d.e, 'cx', f1(d.x + 1.6 * Math.sin(W25 * 3 * t + d.ph))); setAttr(d.e, 'cy', f1(d.y + 1.4 * Math.cos(W25 * 4 * t + d.ph * 1.3))); });
  M.heads.forEach((h, i) => {
    const cr = h.c, rot = (W25 * 50 * t * 57.3) % 360;
    h.g.setAttribute('transform', `translate(${f1(cr.tip[0] + 3.4)} ${f1(cr.tip[1] - cr.dir * 6)}) rotate(${f1(cr.dir > 0 ? -90 + 30 * Math.sin(W25 * 25 * t + i) : 90)})`);
  });
  const ak = step(t, M.atp.length, 2);
  M.atp.forEach((a, i) => {
    const h = M.heads[i % M.heads.length], u = ((t * 2 + i / M.atp.length) % 1);
    setAttr(a, 'cx', f1(h.c.tip[0] + 6 + u * 10)); setAttr(a, 'cy', f1(h.c.tip[1] - h.c.dir * (4 + u * 6)));
    setAttr(a, 'opacity', f1(Math.sin(u * Math.PI) * (st === 4 ? 1 : 0.55)));
  });
  hotLabel(M.L.crista, st === 4); hotLabel(M.L.synth, st === 4 && ak % 2 === 0);
  // ---- Fig 4: the track runs past, the rear head swings over the front one, the vesicle rides above
  const K = F[3];
  const P = 0.5, u = ((t / P) % 1 + 1) % 1, n = Math.floor(t / P);
  const e = sm(Math.min(1, u / 0.62));
  K.belt.setAttribute('transform', `translate(${f1(-((t / P) * STEP) % STEP)} 0)`);
  const front = [CX + STEP * (1 - u), 104], back = [CX + 2 * STEP * e - STEP * u, 104 - 11 * Math.sin(Math.PI * e)];
  const [hA, hB] = n % 2 ? [back, front] : [front, back];
  setAttr(K.headA, 'cx', f1(hA[0])); setAttr(K.headA, 'cy', f1(hA[1]));
  setAttr(K.headB, 'cx', f1(hB[0])); setAttr(K.headB, 'cy', f1(hB[1]));
  const jx = (front[0] + back[0]) / 2, jy = 88 - 2 * Math.sin(Math.PI * e);
  K.neckA.setAttribute('d', `M${f1(hA[0])} ${f1(hA[1] - 3)} Q${f1(hA[0])} ${f1(jy + 4)} ${f1(jx)} ${f1(jy)}`);
  K.neckB.setAttribute('d', `M${f1(hB[0])} ${f1(hB[1] - 3)} Q${f1(hB[0])} ${f1(jy + 4)} ${f1(jx)} ${f1(jy)}`);
  const vx = CX + STEP * 0.5 + 1.5 * Math.sin(W25 * 50 * t), vy = 46 + 0.8 * Math.sin(W25 * 25 * t);
  K.stalk.setAttribute('d', `M${f1(jx)} ${f1(jy)} Q${f1((jx + vx) / 2 + 3)} ${f1((jy + vy + 24) / 2)} ${f1(vx)} ${f1(vy + 24)}`);
  K.ves.setAttribute('transform', `translate(${f1(vx)} ${f1(vy)})`);
  setAttr(K.atp, 'cx', f1(back[0])); setAttr(K.atp, 'cy', f1(back[1] - 6 - 6 * u)); setAttr(K.atp, 'opacity', f1(Math.max(0, 1 - u * 2.4)));
  K.dim.setAttribute('transform', `translate(${f1(Math.min(front[0], back[0]))} 120)`);
  K.dim.setAttribute('opacity', f1(1 - Math.sin(Math.PI * e) * 0.8));
  hotLabel(K.L.ves, st === 3 || st === 5); hotLabel(K.L.head, st === 3 || st === 5);
  // the 3D scan line crosses the first drawing in step with the panel
  void scan;
}
