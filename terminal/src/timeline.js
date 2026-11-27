// one 25 s loop, no bursts: the whole levitator in view, colour flows through the cell under a band of light,
// six stations of 2.5 s in on the cell, a wide run while the sound walks the drop one node each way and back,
// then home to the first frame
export const LOOP = 25;
export const STATIONS = [[2.5, 5], [5, 7.5], [7.5, 10], [10, 12.5], [12.5, 15], [15, 17.5]];
export const RUN = [17.5, 22.5];

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const jr = (t, a, b) => clamp((t - a) / (b - a));
export const sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

export function stationAt(t) {
  for (let i = 0; i < STATIONS.length; i++) if (t >= STATIONS[i][0] && t < STATIONS[i][1]) return i;
  return -1;
}
// the band of light, in world y: down the model at the start of the loop and once more as the run begins
export function sweepY(t) {
  if (t > 0.4 && t < 2.45) return 3.4 - 3.6 * sm(jr(t, 0.4, 2.45));
  if (t > 17.4 && t < 18.9) return 3.4 - 3.6 * sm(jr(t, 17.4, 18.9));
  return -99;
}
// how far the colours of the rim have slid: a step on with each band of light, all the way back before the seam
export function flowAt(t) {
  return 0.1 * sm(jr(t, 0.5, 2.4)) + 0.06 * sm(jr(t, 17.5, 18.9)) - 0.16 * sm(jr(t, 22.6, 24.8));
}
// the drop: steered one node right, two left, one right, back to the centre; and a turn of the cell as it goes
export function dropAt(t) {
  const dx = 0.14 * (sm(jr(t, 18.3, 19.2)) - 2 * sm(jr(t, 19.7, 20.8)) + sm(jr(t, 21.3, 22.3)));
  const turn = 0.5 * Math.sin(2 * Math.PI * sm(jr(t, 18.0, 22.4)));
  return { dx, turn };
}
// callouts go out just before the seam and come back one by one with the band of light
export function calloutVis(t, i) {
  return t > 24 ? 1 - sm(jr(t, 24.35, 24.85)) : sm(jr(t, 0.9 + i * 0.09, 1.25 + i * 0.09));
}

// ----- the camera: [target x, y, z, azimuth°, elevation°, distance, offset right, offset up]
const P = (t, az, el, d, ox = 0, oy = 0) => [t[0], t[1], t[2], az, el, d, ox, oy];
export const HERO = P([0, 1.43, 0], 70, 10, 12.0, 0, 0);
export const WIDE = P([0, 1.55, 0], 56, 15, 12.3, 0, 0);
const WIDE2 = P([0, 1.55, 0], 100, 13, 12.1, 0, 0);
export const P8 = P;
const push = (p, k) => p.map((v, i) => (i === 5 ? v * (1 - 0.03 * k) : i === 3 ? v - 1.4 * k : v));
const ST = [[2.95, 4.85], [5.35, 7.35], [7.85, 9.85], [10.35, 12.35], [12.85, 14.85], [15.35, 17.2]];
export function makeCamera(poses) {
  const KEYS = [[0, HERO], [0.35, HERO], [2.35, push(HERO, -0.6)]];
  ST.forEach(([a, b], i) => { KEYS.push([a, poses[i]], [b, push(poses[i], 2)]); });
  KEYS.push([18.2, WIDE], [21.6, WIDE2], [23.9, HERO], [25, HERO]);
  return monotone(KEYS);
}
// monotone cubic through the keys, per channel (Fritsch and Carlson), so no channel overshoots
export function monotone(keys) {
  const n = keys.length, dim = keys[0][1].length, m = keys.map(() => new Float64Array(dim));
  for (let s = 0; s < dim; s++) {
    const d = [];
    for (let i = 0; i < n - 1; i++) d.push((keys[i + 1][1][s] - keys[i][1][s]) / (keys[i + 1][0] - keys[i][0]));
    for (let i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) { m[i][s] = 0; continue; }
      const h0 = keys[i][0] - keys[i - 1][0], h1 = keys[i + 1][0] - keys[i][0], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
      m[i][s] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  return (t) => {
    let i = 0; while (i < n - 2 && t > keys[i + 1][0]) i++;
    const a = keys[i][0], b = keys[i + 1][0], h = b - a, x = clamp((t - a) / h);
    const h00 = (1 + 2 * x) * (1 - x) * (1 - x), h10 = x * (1 - x) * (1 - x), h01 = x * x * (3 - 2 * x), h11 = x * x * (x - 1);
    const o = new Array(dim);
    for (let s = 0; s < dim; s++) o[s] = h00 * keys[i][1][s] + h10 * h * m[i][s] + h01 * keys[i + 1][1][s] + h11 * h * m[i + 1][s];
    return o;
  };
}
