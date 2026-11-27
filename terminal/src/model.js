// the levitator: two domes of 40 kHz emitters facing each other across a drop of medium, on two
// columns joined by a bridge that carries an objective; a long base with the driver, a fan, a front panel,
// a glass catch dish under the drop. The axis of sound runs along x, so the whole thing lies wide.
import * as THREE from 'three';
import { Part, lathe, cyl, cylAlong, rbox, torus, sphere, tube, route, polyTube, boltGeo, screwGeo, matAt, V3 } from './geo.js';

export const O = new THREE.Vector3(0, 1.65, 0);     // centre of the drop
export const DROP = 1.0;                              // drop radius
export const RF = 1.5;                                // emitter faces, distance from the drop centre
export const BASE_TOP = 0.36;
export const COL_X = 2.12;
export const BRIDGE_Y = 2.95;
export const NODES = [1.1, 1.24, 1.38];               // pressure nodes between the drop and each dome
const deg = THREE.MathUtils.degToRad;

export function screenTexture(draw) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 96;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.userData.draw = (a, b) => {
    const x = c.getContext('2d');
    x.fillStyle = '#0b0e12'; x.fillRect(0, 0, 320, 96);
    x.fillStyle = 'rgba(120,200,255,.06)'; for (let i = 0; i < 96; i += 4) x.fillRect(0, i, 320, 1);
    draw(x, a, b);
    t.needsUpdate = true;
  };
  return t;
}
// knurled knob: fine ridges round a short cylinder, a cap
function knurl(r, h, n = 36) {
  const g = new THREE.CylinderGeometry(r, r, h, n * 2, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i);
    if (Math.hypot(x, z) > r * 0.5 && Math.abs(Math.abs(y) - h / 2) > 1e-6) { const k = 1 + 0.045 * Math.cos(Math.atan2(z, x) * n); p.setX(i, x * k); p.setZ(i, z * k); }
  }
  g.computeVertexNormals(); g.translate(0, h / 2, 0);
  const cap = new THREE.CylinderGeometry(r * 0.86, r * 0.98, h * 0.18, 40, 1); cap.translate(0, h * 1.09, 0);
  return [g, cap];
}
// the transducer layout on one dome: rings at fixed angular steps, unit directions from the drop
export function emitterDirs() {
  const out = [], counts = [1, 6, 12, 18, 24, 30], step = 5.73;
  counts.forEach((n, k) => {
    const phi = deg(step * k);
    for (let i = 0; i < n; i++) {
      const th = i / n * Math.PI * 2 + k * 0.37;
      out.push({ d: new THREE.Vector3(Math.sin(phi) * Math.cos(th), -Math.cos(phi), Math.sin(phi) * Math.sin(th)), ring: k, th });
    }
  });
  return out;
}

export function buildInstrument(mats) {
  const parts = [];
  const P = (name) => { const p = new Part(name, mats); parts.push(p); return p; };
  const live = {};

  // ---------- base: a long plinth on levelling feet, a front panel with screen, knobs, toggle and an LED row ----------
  {
    const p = P('base');
    const W = 5.0, D = 1.5, H = 0.32, y0 = 0.04;
    p.add(rbox(W, H, D, 0.09, [0, y0, 0], 4), 'paint');
    p.add(rbox(W + 0.012, 0.04, D + 0.012, 0.08, [0, y0 + 0.02, 0], 3), 'paintDk');
    const gi = 0.11, gy = y0 + H - 0.001;
    for (const [w, d, x, z] of [[W - 2 * gi, 0.01, 0, D / 2 - gi], [W - 2 * gi, 0.01, 0, -D / 2 + gi], [0.01, D - 2 * gi, W / 2 - gi, 0], [0.01, D - 2 * gi, -W / 2 + gi, 0]])
      p.add(rbox(w, 0.005, d, 0.002, [x, gy, z]), 'paintDk');
    for (const [x, z] of [[W / 2 - 0.25, D / 2 - 0.2], [-W / 2 + 0.25, D / 2 - 0.2], [W / 2 - 0.25, -D / 2 + 0.2], [-W / 2 + 0.25, -D / 2 + 0.2]]) {
      p.add(lathe([[0.001, 0], [0.11, 0], [0.115, 0.006], [0.115, 0.028], [0.09, 0.032], [0.001, 0.032]], 40).translate(x, 0, z), 'rubber');
      p.add(lathe([[0.001, 0.03], [0.07, 0.03], [0.06, 0.045], [0.001, 0.045]], 32).translate(x, 0, z), 'steel');
    }
    // front panel: an inset strip with a screen, two knobs, a toggle, eight LEDs, a label plate
    const fz = D / 2 + 0.001;
    p.add(rbox(4.3, 0.2, 0.012, 0.02, [0, 0.1, fz]), 'paintDk');
    const scr = p.live(new THREE.PlaneGeometry(0.66, 0.17), 'screen'); scr.position.set(-1.55, 0.2, fz + 0.014); live.screen = scr;
    p.add(rbox(0.72, 0.21, 0.01, 0.015, [-1.55, 0.095, fz + 0.004]), 'chrome');
    for (const x of [-0.82, -0.5]) {
      p.add(cylAlong(0.068, [x, 0.2, fz], [x, 0.2, fz + 0.012], 40), 'steelDk');
      const [g, cap] = knurl(0.052, 0.06);
      const m = matAt([x, 0.2, fz + 0.012], [0, 0, 1]);
      p.add(g, 'chrome', m); p.add(cap, 'paintDk', m);
    }
    p.add(cylAlong(0.04, [-0.1, 0.2, fz], [-0.1, 0.2, fz + 0.02], 24), 'chrome');
    live.toggle = p.live(cylAlong(0.011, [0, 0, 0], [0, 0.075, 0.03], 12), 'chrome'); live.toggle.position.set(-0.1, 0.2, fz + 0.02);
    live.leds = [];
    for (let i = 0; i < 8; i++) { const m = p.live(sphere(0.018, [0, 0, 0], 16, 10), 'led'); m.position.set(0.35 + i * 0.13, 0.2, fz + 0.012); live.leds.push(m); }
    p.add(rbox(0.9, 0.13, 0.01, 0.01, [1.72, 0.135, fz + 0.004]), 'label');
    for (const [w, y] of [[0.6, 0.235], [0.42, 0.2], [0.7, 0.165]]) p.add(rbox(w, 0.006, 0.003, 0.002, [1.36 + w / 2, y, fz + 0.012]), 'paintDk');
  }
  // ---------- the catch dish under the drop: a chrome ring and a glass dish ----------
  {
    const p = P('dish');
    p.add(lathe([[0.5, BASE_TOP], [0.6, BASE_TOP], [0.6, BASE_TOP + 0.03], [0.5, BASE_TOP + 0.03]], 96), 'chrome');
    live.dish = lathe([[0.001, BASE_TOP + 0.012], [0.5, BASE_TOP + 0.012], [0.52, BASE_TOP + 0.02], [0.53, BASE_TOP + 0.09], [0.51, BASE_TOP + 0.092], [0.5, BASE_TOP + 0.03], [0.001, BASE_TOP + 0.03]], 96);
  }
  // ---------- the driver: a dark box at the back with a heatsink and a fan ----------
  {
    const p = P('driver');
    const z = -0.45;
    p.add(rbox(1.4, 0.2, 0.42, 0.03, [0, BASE_TOP, z]), 'paintDk');
    p.add(rbox(1.3, 0.012, 0.36, 0.004, [0, BASE_TOP + 0.2, z]), 'pcb');
    for (let i = 0; i < 6; i++) p.add(rbox(0.12 + (i % 3) * 0.04, 0.03, 0.08, 0.006, [-0.5 + i * 0.16, BASE_TOP + 0.212, z - 0.08 + (i % 2) * 0.14]), 'chip');
    for (let i = 0; i < 9; i++) p.add(rbox(0.012, 0.14, 0.3, 0.003, [0.4 + i * 0.03, BASE_TOP + 0.212, z]), 'alu');
    const fx = -0.48, fy = BASE_TOP + 0.212;
    p.add(lathe([[0.15, 0], [0.17, 0], [0.17, 0.05], [0.15, 0.05]], 48).translate(fx + 0.0, fy, z + 0.03), 'rubber');
    const fan = p.pivot([fx, fy + 0.03, z + 0.03]);
    const hub = new THREE.Mesh(cyl(0.05, 0.03, 32), mats.get(p, 'paintDk')); fan.add(hub); p.meshes.push(hub);
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.006, 0.05).translate(0.1, 0.015, 0), mats.get(p, 'paintDk'));
      b.rotation.y = i / 7 * Math.PI * 2; b.rotation.x = 0.35; fan.add(b); p.meshes.push(b);
    }
    live.fan = fan;
  }
  // ---------- two columns, a bridge and the objective ----------
  {
    const p = P('frame');
    for (const s of [-1, 1]) {
      const x = s * COL_X;
      p.add(rbox(0.2, BRIDGE_Y - BASE_TOP + 0.17, 0.34, 0.035, [x, BASE_TOP, 0], 4), 'alu');
      p.add(rbox(0.36, 0.035, 0.5, 0.012, [x, BASE_TOP, 0], 3), 'steel');
      const bolt = boltGeo(0.018);
      for (const [dx, dz] of [[-0.13, -0.19], [0.13, -0.19], [-0.13, 0.19], [0.13, 0.19]]) p.add(bolt, 'steelDk', matAt([x + dx, BASE_TOP + 0.035, dz]));
      // a slot down the front face with two clamp screws
      p.add(rbox(0.04, 1.9, 0.006, 0.01, [x, BASE_TOP + 0.4, 0.171]), 'steelDk');
      for (const y of [O.y - 0.35, O.y + 0.35]) p.add(cylAlong(0.03, [x, y, 0.17], [x, y, 0.2], 6), 'chrome');
      // a ruler up the inside face: a brushed strip with a tick every 0.1, a long one every 0.5
      const fx = x - s * 0.101;
      p.add(rbox(0.004, 1.6, 0.1, 0.002, [fx, BASE_TOP + 0.5, 0.06]), 'label');
      for (let i = 0; i <= 16; i++) p.add(rbox(0.006, 0.006, i % 5 ? 0.03 : 0.06, 0.001, [fx - s * 0.003, BASE_TOP + 0.5 + i * 0.1, 0.06 + (i % 5 ? 0.03 : 0.015)]), 'paintDk');
      // cable clips on the back face
      for (const y of [0.9, 1.25]) p.add(rbox(0.06, 0.05, 0.03, 0.01, [x, y, -0.185]), 'rubber');
    }
    // screws and a groove along the front of the bridge
    const sc = screwGeo(0.016);
    for (const x of [-2.12, -1.85, 1.85, 2.12]) p.add(sc, 'steelDk', matAt([x, BRIDGE_Y + 0.085, 0.171], [0, 0, 1]));
    p.add(rbox(3.2, 0.012, 0.006, 0.003, [0, BRIDGE_Y + 0.05, 0.171]), 'steelDk');
    p.add(rbox(2 * COL_X + 0.2, 0.17, 0.34, 0.035, [0, BRIDGE_Y, 0], 4), 'alu');
    for (const x of [-1.2, 1.2]) p.add(rbox(0.5, 0.006, 0.006, 0.002, [x, BRIDGE_Y + 0.085, 0.171]), 'steelDk');
    // objective under the bridge, looking down at the drop
    const yT = BRIDGE_Y;
    p.add(rbox(0.34, 0.1, 0.3, 0.02, [0, yT - 0.1, 0]), 'paintDk');
    p.add(lathe([[0.001, yT - 0.1], [0.12, yT - 0.1], [0.12, yT - 0.15], [0.105, yT - 0.16], [0.1, yT - 0.24], [0.08, yT - 0.26], [0.065, yT - 0.3], [0.001, yT - 0.3]], 64), 'chrome');
    p.add(lathe([[0.122, yT - 0.165], [0.122, yT - 0.19]], 64), 'graphite');
    live.ringLight = p.live(torus(0.085, 0.009, [0, yT - 0.29, 0], 'y', 64, 12), 'led');
    p.add(lathe([[0.001, yT - 0.302], [0.05, yT - 0.302], [0.05, yT - 0.296], [0.001, yT - 0.296]], 32), 'rubber');
  }
  // ---------- the domes: graphite cups lined with emitters, chrome lips, a hub into each column ----------
  const DIRS = emitterDirs();
  live.domeM = [];
  for (const s of [-1, 1]) {
    const p = P(s < 0 ? 'domeL' : 'domeR');
    // local +y points from the dome toward the drop; left dome looks along +x, right dome along -x
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), V3(-s, 0, 0));
    const M = new THREE.Matrix4().compose(O, q, V3(1, 1, 1));
    live.domeM.push(M);
    const phiMax = deg(32.5);
    const inner = []; for (let i = 0; i <= 24; i++) { const f = phiMax * i / 24; inner.push([RF * Math.sin(f), -RF * Math.cos(f)]); }
    p.add(lathe(inner, 96), 'graphite', M);
    const lipR = RF * Math.sin(phiMax), lipY = -RF * Math.cos(phiMax);
    p.add(lathe([[lipR, lipY], [lipR + 0.05, lipY - 0.01], [lipR + 0.075, lipY - 0.05], [lipR + 0.075, lipY - 0.08]], 96), 'chrome', M);
    const outerR = lipR + 0.075, RB = 1.82, f0 = Math.asin(outerR / RB), yB = -RB * Math.cos(f0);
    p.add(lathe([[outerR, lipY - 0.08], [outerR, yB]], 96), 'paintLt', M);
    for (const k of [0.33, 0.66]) p.add(lathe([[outerR + 0.002, lipY - 0.08 + (yB - lipY + 0.08) * k + 0.006], [outerR + 0.002, lipY - 0.08 + (yB - lipY + 0.08) * k - 0.006]], 96), 'steelDk', M);
    const back = []; for (let i = 0; i <= 16; i++) { const f = f0 * (1 - i / 16); back.push([RB * Math.sin(f), -RB * Math.cos(f)]); }
    p.add(lathe(back, 96), 'paintLt', M);
    p.add(lathe([[0.001, -RB - 0.005], [0.24, -RB - 0.005], [0.24, -1.97], [0.3, -1.98], [0.3, -2.02], [0.001, -2.02]], 64), 'alu', M);
    // bolts round the lip
    const bolt = boltGeo(0.016);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      const pos = V3(Math.cos(a) * (lipR + 0.04), lipY - 0.03, Math.sin(a) * (lipR + 0.04)).applyMatrix4(M);
      const dir = V3(0, 1, 0).applyQuaternion(q);
      p.add(bolt, 'steelDk', matAt([pos.x, pos.y, pos.z], [dir.x, dir.y, dir.z]));
    }
    // emitters: a can, a mesh face, a ring that lights with its phase
    const can = cyl(0.064, 0.085, 28), face = cyl(0.056, 0.006, 28, [0, 0.085, 0]);
    const ms = DIRS.map(({ d }) => {
      const at = d.clone().multiplyScalar(RF + 0.03);
      return new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.clone().negate()), V3(1, 1, 1)).premultiply(M);
    });
    p.inst(can, 'chrome', ms); p.inst(face, 'mesh', ms);
    const ringGeo = torus(0.062, 0.0065, [0, 0.087, 0], 'y', 28, 8);
    const rings = new THREE.InstancedMesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), ms.length);
    ms.forEach((m, i) => { rings.setMatrixAt(i, m); rings.setColorAt(i, new THREE.Color(1, 0.3, 0.6)); });
    p.node.add(rings);
    (live.rings = live.rings || []).push(rings);
    // two cables from the back of the hub into the column and down to the driver
    const x = s * COL_X;
    for (const [dz, kind, rr] of [[-0.06, 'rubber', 0.022], [0.0, 'white', 0.018]]) {
      const pts = route([[x, O.y, -0.17 + dz], [x, O.y, -0.34 + dz], [x * 0.95, 0.9, -0.42 + dz], [s * 0.85, BASE_TOP + 0.08, -0.62 + dz], [s * 0.7, BASE_TOP + 0.08, -0.45 + dz]], 0.18);
      p.add(polyTube(pts, rr, 10), kind);
    }
  }
  // ---------- beads held in the nodes either side of the drop ----------
  {
    const p = P('beads');
    live.beads = [];
    for (const s of [-1, 1]) { const m = p.live(sphere(0.034, [0, 0, 0], 24, 16), 'bead'); m.castShadow = false; live.beads.push({ m, s }); }
  }
  parts.forEach((p) => p.finish());
  live.dirs = DIRS;
  return { parts, live };
}
