// every surface of the levitator: one factory, one material per (part, kind); all of them share the sweep,
// a band of light that runs down the whole model when the colour flows at the start of the loop
import * as THREE from 'three';

export const U = {
  uSweep: { value: -99 },     // world y of the band of light
  uTime: { value: 0 }
};

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function dataTex(n, fn, repeat = [1, 1]) {
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = fn(x, y), i = (y * n + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = Math.max(0, Math.min(255, Math.round(v * 255))); d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// smooth value noise on a torus so the textures tile
function tileNoise(n, cells, seed) {
  const r = rng(seed), g = [];
  for (let i = 0; i < cells * cells; i++) g.push(r());
  const at = (x, y) => g[((y % cells + cells) % cells) * cells + ((x % cells + cells) % cells)];
  return (x, y) => {
    const fx = x / n * cells, fy = y / n * cells, ix = Math.floor(fx), iy = Math.floor(fy);
    let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
    const a = at(ix, iy), b = at(ix + 1, iy), c = at(ix, iy + 1), d = at(ix + 1, iy + 1);
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  };
}

const N = 256;
const n1 = tileNoise(N, 8, 3), n2 = tileNoise(N, 32, 7), n3 = tileNoise(N, 64, 11);
const br = rng(21), rows = Array.from({ length: N }, () => br());
export const TEX = {
  grunge: dataTex(N, (x, y) => 0.72 + 0.18 * n1(x, y) + 0.1 * n2(x, y)),
  brushed: dataTex(N, (x, y) => 0.55 + 0.3 * rows[y] * (0.6 + 0.4 * n3(x, y)) + 0.15 * n1(x, y), [1, 4]),
  speckle: dataTex(N, (x, y) => 0.5 + 0.5 * (n3(x, y) - 0.5) + 0.25 * (n2(x, y) - 0.5))
};

const BAYER = `
float bayer4(vec2 p){
  vec2 q = mod(floor(p), 4.);
  float i = q.x + q.y * 4.;
  // 4x4 ordered threshold, written out so it compiles everywhere
  float t = 0.;
  if(i < 0.5) t = 0.; else if(i < 1.5) t = 8.; else if(i < 2.5) t = 2.; else if(i < 3.5) t = 10.;
  else if(i < 4.5) t = 12.; else if(i < 5.5) t = 4.; else if(i < 6.5) t = 14.; else if(i < 7.5) t = 6.;
  else if(i < 8.5) t = 3.; else if(i < 9.5) t = 11.; else if(i < 10.5) t = 1.; else if(i < 11.5) t = 9.;
  else if(i < 12.5) t = 15.; else if(i < 13.5) t = 7.; else if(i < 14.5) t = 13.; else t = 5.;
  return (t + 0.5) / 16.;
}`;

// inject: world position, a glow for LEDs and screens, the sweep band
function inject(mat, o = {}) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSweep = U.uSweep;
    sh.uniforms.uGlowK = { value: o.glow ?? 0 };
    sh.uniforms.uGlowC = { value: new THREE.Color(o.glowColor ?? '#ff3b4a') };
    sh.uniforms.uPulse = o.pulse ?? { value: 0 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        { vec4 wp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
          #endif
          wp = modelMatrix * wp; vWP = wp.xyz; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; uniform float uSweep; uniform float uGlowK; uniform vec3 uGlowC; uniform float uPulse;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uGlowC * (uGlowK * (0.55 + 0.45 * uPulse));
        { float sb = exp(-pow((vWP.y - uSweep) / 0.07, 2.));
          vec3 iri = 0.5 + 0.5 * cos(6.2831 * (vWP.x * 0.22 + vec3(0., 0.33, 0.67)));
          totalEmissiveRadiance += iri * sb * 0.55; }`);
  };
  mat.customProgramCacheKey = () => 'sc-inject';
  return mat;
}

// the palette of the levitator: pale anodised aluminium, bare steel, chrome, a graphite dome, rubber, mesh faces
const DEF = {
  paint:     () => new THREE.MeshPhysicalMaterial({ color: '#c9d1da', roughness: 0.4, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.18, roughnessMap: TEX.grunge, bumpMap: TEX.speckle, bumpScale: 0.03 }),
  paintLt:   () => new THREE.MeshPhysicalMaterial({ color: '#eef0f2', roughness: 0.44, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.2, roughnessMap: TEX.grunge }),
  paintDk:   () => new THREE.MeshPhysicalMaterial({ color: '#39414b', roughness: 0.46, metalness: 0, clearcoat: 0.4, clearcoatRoughness: 0.22, roughnessMap: TEX.grunge }),
  graphite:  () => new THREE.MeshPhysicalMaterial({ color: '#2b3038', roughness: 0.32, metalness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.1, roughnessMap: TEX.grunge }),
  alu:       () => new THREE.MeshStandardMaterial({ color: '#c3cad2', roughness: 0.36, metalness: 0.92, roughnessMap: TEX.brushed }),
  steel:     () => new THREE.MeshStandardMaterial({ color: '#a9b2bc', roughness: 0.42, metalness: 0.9, roughnessMap: TEX.brushed }),
  steelDk:   () => new THREE.MeshStandardMaterial({ color: '#7d8690', roughness: 0.55, metalness: 0.8, roughnessMap: TEX.grunge }),
  chrome:    () => new THREE.MeshStandardMaterial({ color: '#d4d9de', roughness: 0.14, metalness: 1 }),
  brass:     () => new THREE.MeshStandardMaterial({ color: '#d6b56a', roughness: 0.3, metalness: 1 }),
  copper:    () => new THREE.MeshStandardMaterial({ color: '#d98a5f', roughness: 0.3, metalness: 1, roughnessMap: TEX.brushed }),
  rubber:    () => new THREE.MeshStandardMaterial({ color: '#25282c', roughness: 0.84, metalness: 0 }),
  mesh:      () => new THREE.MeshStandardMaterial({ color: '#1b1e22', roughness: 0.62, metalness: 0.5, map: meshTex() }),
  pcb:       () => new THREE.MeshPhysicalMaterial({ color: '#1c2430', roughness: 0.38, metalness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.2, map: pcbTex() }),
  chip:      () => new THREE.MeshStandardMaterial({ color: '#16181b', roughness: 0.5, metalness: 0.2 }),
  white:     () => new THREE.MeshPhysicalMaterial({ color: '#f2f1ec', roughness: 0.5, metalness: 0, clearcoat: 0.3 }),
  label:     () => new THREE.MeshStandardMaterial({ color: '#c9ced4', roughness: 0.3, metalness: 0.85, roughnessMap: TEX.brushed }),
  screen:    () => new THREE.MeshStandardMaterial({ color: '#0f1316', roughness: 0.15, metalness: 0.2, emissive: '#000000' }),
  led:       () => new THREE.MeshStandardMaterial({ color: '#301018', roughness: 0.3, metalness: 0 }),
  bead:      () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.35, metalness: 0, clearcoat: 0.6, sheen: 0.5 })
};
let MESH = null;
function meshTex() {
  if (MESH) return MESH;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#3a3f46'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#101215';
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { x.beginPath(); x.arc(i * 8 + 4 + (j % 2) * 4, j * 8 + 4, 2.6, 0, 7); x.fill(); }
  MESH = new THREE.CanvasTexture(c); MESH.wrapS = MESH.wrapT = THREE.RepeatWrapping; MESH.repeat.set(3, 3); MESH.colorSpace = THREE.SRGBColorSpace;
  return MESH;
}
let PCB = null;
function pcbTex() {
  if (PCB) return PCB;
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  x.fillStyle = '#18324a'; x.fillRect(0, 0, 512, 512);
  let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  x.strokeStyle = '#c9a24e'; x.lineCap = 'round';
  for (let i = 0; i < 90; i++) { let px = r() * 512, py = r() * 512; x.lineWidth = 1 + r() * 2.5; x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 4; k++) { r() < 0.5 ? (px += (r() - 0.5) * 160) : (py += (r() - 0.5) * 160); x.lineTo(px, py); } x.stroke(); }
  x.fillStyle = '#e0c068'; for (let i = 0; i < 160; i++) { x.beginPath(); x.arc(r() * 512, r() * 512, 2 + r() * 2.5, 0, 7); x.fill(); }
  x.fillStyle = '#f3f1ea'; x.font = '14px monospace'; for (let i = 0; i < 18; i++) x.fillText(['R', 'C', 'U', 'Q'][i % 4] + (i * 7 % 40), r() * 480, r() * 500);
  PCB = new THREE.CanvasTexture(c); PCB.colorSpace = THREE.SRGBColorSpace; PCB.anisotropy = 8;
  return PCB;
}
const GLOWS = { led: { glow: 2.4, glowColor: '#ff4fb0' } };

export class Mats {
  constructor() { this.cache = new Map(); }
  // one material per (group, kind): the group's fade uniform rides along
  get(group, kind) {
    const k = group.name + '|' + kind;
    let m = this.cache.get(k);
    if (!m) {
      m = DEF[kind]();
      inject(m, { ...(GLOWS[kind] || {}), pulse: group.pulse });
      m.userData.kind = kind;
      this.cache.set(k, m);
    }
    return m;
  }
}

// glass: thin walled, reflective by facing, tinted at the rim; only the light off its skin is drawn
export function glassMat(o = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: '#000000', roughness: 0.05, metalness: 0, transparent: true, opacity: 1,
    depthWrite: false, side: o.side ?? THREE.FrontSide, envMapIntensity: o.env ?? 0.7,
    clearcoat: 0.25, clearcoatRoughness: 0.05, specularIntensity: 0.55, ior: 1.33
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBase = { value: o.base ?? 0.05 };
    sh.uniforms.uEdge = { value: o.edge ?? 0.55 };
    sh.uniforms.uTint = { value: new THREE.Color(o.tint || '#dfe8f2') };
    sh.uniforms.uSweep = U.uSweep;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP2;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP2 = (modelMatrix * vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uBase; uniform float uEdge; uniform vec3 uTint; uniform float uSweep; varying vec3 vWP2;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        { float fr = pow(1. - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0., 1.), 2.6);
          vec3 c = gl_FragColor.rgb;
          float lum0 = max(c.r, max(c.g, c.b));
          c *= min(1., 1.4 / max(lum0, 1e-4));
          float lum = max(c.r, max(c.g, c.b));
          float a = clamp(uBase + uEdge * fr, 0., 0.85);
          vec3 iri = 0.5 + 0.5 * cos(6.2831 * (fr * 1.3 + vWP2.x * 0.15 + vec3(0., 0.33, 0.67)));
          vec3 outc = uTint * 0.55 * a + c + iri * fr * ${(o.iri ?? 0).toFixed(3)};
          float sb = exp(-pow((vWP2.y - uSweep) / 0.08, 2.));
          outc += iri * sb * 0.35;
          gl_FragColor = vec4(outc, clamp(a + lum * 0.35 + sb * 0.2, 0., 0.9));
        }`);
  };
  m.premultipliedAlpha = true;
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  m.customProgramCacheKey = () => 'sc-glass-' + (o.iri ?? 0);
  return m;
}
