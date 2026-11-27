// geometry helpers: turned parts, pipes, rounded slabs, bolt circles, and the Part that gathers one assembly
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const M4 = () => new THREE.Matrix4();

// a turned body round +y from [r, y] knots; `segs` round the axis
export function lathe(pts, segs = 64) {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)), segs);
  return clean(g);
}
// the same but laid along any axis: from point a toward b (profile y runs 0..len)
export function latheAlong(pts, a, b, segs = 48) {
  const g = lathe(pts, segs);
  const d = V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d);
  g.applyMatrix4(M4().compose(V3(a[0], a[1], a[2]), q, V3(1, 1, 1)));
  return g;
}
export function cyl(r, h, segs = 40, at = [0, 0, 0], r2) {
  const g = new THREE.CylinderGeometry(r2 ?? r, r, h, segs, 1);
  g.translate(at[0], at[1] + h / 2, at[2]);
  return clean(g);
}
export function cylAlong(r, a, b, segs = 32, r2) {
  const A = V3(...a), B = V3(...b), d = B.clone().sub(A), L = d.length();
  const g = new THREE.CylinderGeometry(r2 ?? r, r, L, segs, 1);
  g.translate(0, L / 2, 0);
  g.applyMatrix4(M4().compose(A, new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()), V3(1, 1, 1)));
  return clean(g);
}
export function rbox(w, h, d, r = 0.02, at = [0, 0, 0], segs = 3) {
  const g = new RoundedBoxGeometry(w, h, d, segs, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
  g.translate(at[0], at[1] + h / 2, at[2]);
  return clean(g);
}
export function torus(R, r, at = [0, 0, 0], axis = 'y', segs = 64, rs = 16, arc = Math.PI * 2) {
  const g = new THREE.TorusGeometry(R, r, rs, segs, arc);
  if (axis === 'y') g.rotateX(Math.PI / 2);
  else if (axis === 'x') g.rotateY(Math.PI / 2);
  g.translate(at[0], at[1], at[2]);
  return clean(g);
}
export function sphere(r, at = [0, 0, 0], ws = 24, hs = 16) {
  const g = new THREE.SphereGeometry(r, ws, hs); g.translate(at[0], at[1], at[2]); return clean(g);
}
export function tube(points, r, segs = 120, rs = 12, closed = false) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : V3(...p))), closed, 'centripetal');
  const g = new THREE.TubeGeometry(c, segs, r, rs, closed);
  g.userData.curve = c;
  return clean(g);
}
// a rounded route through corner points: straight legs joined by arcs of radius `rad`
export function route(pts, rad = 0.08, step = 0.02) {
  const P = pts.map((p) => V3(...p)), out = [P[0].clone()];
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1], b = P[i], c = P[i + 1];
    const u = a.clone().sub(b).normalize(), v = c.clone().sub(b).normalize();
    const la = a.distanceTo(b), lc = c.distanceTo(b);
    const ang = Math.acos(Math.max(-1, Math.min(1, u.dot(v))));
    const t = Math.min(rad / Math.tan(ang / 2), la * 0.45, lc * 0.45);
    const p0 = b.clone().addScaledVector(u, t), p1 = b.clone().addScaledVector(v, t);
    const n = Math.max(3, Math.ceil((Math.PI - ang) * rad / step));
    for (let k = 0; k <= n; k++) {
      const s = k / n;
      // quadratic bezier p0 -> b -> p1 reads as a fillet
      const q = p0.clone().multiplyScalar((1 - s) * (1 - s)).addScaledVector(b, 2 * s * (1 - s)).addScaledVector(p1, s * s);
      out.push(q);
    }
  }
  out.push(P[P.length - 1].clone());
  return out;
}
export function polyTube(points, r, rs = 12) {
  // even spacing along a polyline, then a tube that follows it exactly
  const c = new THREE.CurvePath();
  for (let i = 0; i < points.length - 1; i++) c.add(new THREE.LineCurve3(points[i], points[i + 1]));
  const len = c.getLength();
  const segs = Math.max(8, Math.ceil(len / 0.02));
  const g = new THREE.TubeGeometry(c, segs, r, rs, false);
  g.userData.curve = c;
  return clean(g);
}
function clean(g) {
  // every geometry carries the same attributes so they merge
  if (g.index === null) g = g.toNonIndexed ? g : g;
  const keep = ['position', 'normal', 'uv'];
  for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k);
  if (!g.attributes.uv) {
    const n = g.attributes.position.count;
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  return g.index ? g : indexed(g);
}
function indexed(g) {
  const n = g.attributes.position.count, idx = [];
  for (let i = 0; i < n; i++) idx.push(i);
  g.setIndex(idx);
  return g;
}

// hex bolt head + washer, pointing +y, base at 0
export function boltGeo(s = 0.022) {
  const head = new THREE.CylinderGeometry(s, s, s * 0.7, 6, 1); head.translate(0, s * 0.35 + s * 0.18, 0);
  const wash = new THREE.CylinderGeometry(s * 1.35, s * 1.35, s * 0.18, 20, 1); wash.translate(0, s * 0.09, 0);
  const g = mergeGeometries([clean(head), clean(wash)]);
  return g;
}
export function screwGeo(s = 0.012) {
  const g = new THREE.SphereGeometry(s, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(1, 0.55, 1);
  return clean(g);
}
// matrices for n items on a circle of radius R round an axis at c (axis = unit normal), each pointing along the axis
export function circleMats(c, axis, R, n, phase = 0, skip) {
  const A = V3(...axis).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), A);
  const out = [];
  for (let i = 0; i < n; i++) {
    if (skip && skip(i)) continue;
    const a = phase + i / n * Math.PI * 2;
    const p = V3(Math.cos(a) * R, 0, Math.sin(a) * R).applyQuaternion(q).add(V3(...c));
    const rot = new THREE.Quaternion().setFromAxisAngle(A, -a).multiply(q);
    out.push(M4().compose(p, rot, V3(1, 1, 1)));
  }
  return out;
}
export function matAt(p, dir = [0, 1, 0], s = 1, spin = 0) {
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), V3(...dir).normalize());
  if (spin) q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), spin));
  return M4().compose(V3(...p), q, typeof s === 'number' ? V3(s, s, s) : V3(...s));
}

// one assembly: static geometry merged per material, instanced repeats, live children
export class Part {
  constructor(name, mats, o = {}) {
    this.name = name;
    this.mats = mats;
    this.node = new THREE.Group(); this.node.name = name;
    this.fade = { value: 1 };
    this.pulse = { value: 0 };
    this.from = o.from || [0, 1, 0];
    this.at = o.at ?? 0;
    this.buckets = new Map();
    this.meshes = [];
    this.cast = o.cast ?? true;
  }
  add(geo, kind, m) {
    if (m) geo = geo.clone().applyMatrix4(m);
    const b = this.buckets.get(kind) || []; b.push(geo); this.buckets.set(kind, b);
    return this;
  }
  inst(geo, kind, mats, parent) {
    const im = new THREE.InstancedMesh(geo, this.mats.get(this, kind), mats.length);
    mats.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = this.cast; im.receiveShadow = true;
    (parent || this.node).add(im); this.meshes.push(im);
    return im;
  }
  live(geo, kind, parent) {
    const m = new THREE.Mesh(geo, this.mats.get(this, kind));
    m.castShadow = this.cast; m.receiveShadow = true;
    (parent || this.node).add(m); this.meshes.push(m);
    return m;
  }
  pivot(at = [0, 0, 0]) {
    const g = new THREE.Group(); g.position.set(...at); this.node.add(g); return g;
  }
  finish() {
    for (const [kind, list] of this.buckets) {
      const g = mergeGeometries(list.map((x) => x.index ? x : indexed(x)), false);
      if (!g) { console.warn('merge failed', this.name, kind); continue; }
      const m = new THREE.Mesh(g, this.mats.get(this, kind));
      m.castShadow = this.cast; m.receiveShadow = true;
      this.node.add(m); this.meshes.push(m);
    }
    this.buckets.clear();
    return this;
  }
}
