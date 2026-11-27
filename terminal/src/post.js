// render pipeline: MSAA scene target (linear, premultiplied alpha) -> SSAO from depth -> bloom chain
// -> one composite that tone maps (a neutral curve, so the cell keeps its colour), feathers the window
// and lays it on the paper, with the scan line on top
import * as THREE from 'three';

const FS_TRI = `
varying vec2 vUv;
void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy,0.,1.); }`;

function fsMat(frag, uniforms) {
  return new THREE.ShaderMaterial({ vertexShader: FS_TRI, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, glslVersion: THREE.GLSL1 });
}

const AO_FRAG = `
uniform sampler2D tDepth; uniform vec2 uRes; uniform mat4 uProj; uniform mat4 uProjInv; uniform float uRadius;
varying vec2 vUv;
vec3 viewPos(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 v = uProjInv * vec4(uv*2.-1., d*2.-1., 1.); return v.xyz / v.w; }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
void main(){
  float d0 = texture2D(tDepth, vUv).x;
  if(d0 >= 0.99999){ gl_FragColor = vec4(1.); return; }
  vec3 P = viewPos(vUv);
  vec2 px = 1./uRes;
  vec3 pr = viewPos(vUv + vec2(px.x,0.)) - P, pl = P - viewPos(vUv - vec2(px.x,0.));
  vec3 pu = viewPos(vUv + vec2(0.,px.y)) - P, pd = P - viewPos(vUv - vec2(0.,px.y));
  vec3 N = normalize(cross(abs(pr.z) < abs(pl.z) ? pr : pl, abs(pu.z) < abs(pd.z) ? pu : pd));
  float rnd = hash(gl_FragCoord.xy) * 6.2831, occ = 0.;
  vec3 t = normalize(cross(N, abs(N.y) < .9 ? vec3(0.,1.,0.) : vec3(1.,0.,0.))), b = cross(N, t);
  for(int i = 0; i < 12; i++){
    float fi = (float(i) + 0.5) / 12.;
    float a = rnd + fi * 18.85;
    vec3 Q = P + normalize(t*cos(a) + b*sin(a) + N*(0.35 + 0.6*fract(fi*7.31))) * uRadius * mix(0.12, 1.0, fi*fi);
    vec4 q = uProj * vec4(Q, 1.); vec2 quv = q.xy / q.w * 0.5 + 0.5;
    if(quv.x < 0. || quv.y < 0. || quv.x > 1. || quv.y > 1.) continue;
    float sz = viewPos(quv).z;
    occ += step(Q.z + 0.012, sz) * smoothstep(0., 1., uRadius / max(1e-4, abs(P.z - sz)));
  }
  gl_FragColor = vec4(vec3(1. - occ / 12.), 1.);
}`;
const BLUR_AO = `
uniform sampler2D tAO; uniform sampler2D tDepth; uniform vec2 uDir; uniform vec2 uRes; uniform mat4 uProjInv;
varying vec2 vUv;
float vz(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 v = uProjInv * vec4(uv*2.-1., d*2.-1., 1.); return v.z/v.w; }
void main(){
  float z0 = vz(vUv), s = 0., w = 0.;
  for(int i = -4; i <= 4; i++){
    vec2 uv = vUv + uDir * float(i) / uRes;
    float k = exp(-float(i*i)/10.) * exp(-abs(vz(uv) - z0) * 18.);
    s += texture2D(tAO, uv).x * k; w += k;
  }
  gl_FragColor = vec4(vec3(s / max(w, 1e-4)), 1.);
}`;
// bloom: only what is bright and coloured, from the scene itself
const BRIGHT = `uniform sampler2D tSrc; uniform float uThr; varying vec2 vUv;
void main(){ vec4 s = texture2D(tSrc, vUv); vec3 c = s.rgb / max(s.a, 1e-3);
  float l = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), sat = (l - lo) / max(l, 1e-3);
  float w = smoothstep(uThr, uThr + 0.5, l * (0.6 + 0.6 * sat)) * clamp(s.a, 0., 1.);
  gl_FragColor = vec4(c * w, 1.); }`;
const BLUR = `uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
void main(){ vec3 c = texture2D(tSrc, vUv).rgb * 0.2270;
  c += (texture2D(tSrc, vUv + uDir*1.3846).rgb + texture2D(tSrc, vUv - uDir*1.3846).rgb) * 0.3162;
  c += (texture2D(tSrc, vUv + uDir*3.2308).rgb + texture2D(tSrc, vUv - uDir*3.2308).rgb) * 0.0703;
  gl_FragColor = vec4(c, 1.); }`;
const DOWN = `uniform sampler2D tSrc; uniform vec2 uPx; varying vec2 vUv;
void main(){ vec3 c = texture2D(tSrc, vUv + uPx*vec2(-.5,-.5)).rgb + texture2D(tSrc, vUv + uPx*vec2(.5,-.5)).rgb
  + texture2D(tSrc, vUv + uPx*vec2(-.5,.5)).rgb + texture2D(tSrc, vUv + uPx*vec2(.5,.5)).rgb;
  gl_FragColor = vec4(c*.25, 1.); }`;

const COMPOSITE = `
uniform sampler2D tScene; uniform sampler2D tAO; uniform sampler2D tRamp;
uniform sampler2D tB0; uniform sampler2D tB1; uniform sampler2D tB2; uniform sampler2D tB3; uniform sampler2D tB4;
uniform float uAO; uniform float uExposure; uniform float uWindow; uniform vec2 uRes; uniform float uAspect;
uniform float uSat; uniform float uBloom; uniform float uScan; uniform float uTime;
varying vec2 vUv;
// Khronos PBR Neutral: keeps hue and saturation, only rolls off the highlights
vec3 neutral(vec3 c){
  float x = min(c.r, min(c.g, c.b));
  float off = x < 0.08 ? x - 6.25 * x * x : 0.04;
  c -= off;
  float peak = max(c.r, max(c.g, c.b));
  if(peak < 0.76) return c;
  float d = 0.24, np = 1. - d * d / (peak + d - 0.76);
  c *= np / peak;
  return mix(c, vec3(np), 1. - 1. / (0.15 * (peak - np) + 1.));
}
vec3 toSRGB(vec3 c){ c = max(c, 0.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4)) - 0.055, step(0.0031308, c)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
vec3 ramp(float u){ return texture2D(tRamp, vec2(fract(u), .5)).rgb; }
void main(){
  vec4 s = texture2D(tScene, vUv);
  float a = clamp(s.a, 0., 1.);
  vec3 col = s.rgb / max(a, 1e-4);
  col *= mix(1., mix(1., texture2D(tAO, vUv).x, uAO), smoothstep(0.2, 0.9, a));
  col = neutral(col * uExposure);
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = max(mix(vec3(l), col, uSat), 0.);
  vec3 srgb = toSRGB(col);
  vec2 q = vUv - 0.5; q.x *= uAspect;
  vec2 e = vec2(0.5*uAspect, 0.5) - abs(q);
  float win = mix(1., smoothstep(0., 0.16, min(e.x, e.y)), uWindow);
  vec3 outc = mix(vec3(1.), srgb, a * win);
  vec3 b = (texture2D(tB0, vUv).rgb*0.3 + texture2D(tB1, vUv).rgb*0.4 + texture2D(tB2, vUv).rgb*0.5 + texture2D(tB3, vUv).rgb*0.5 + texture2D(tB4, vUv).rgb*0.5) * win;
  outc = 1. - (1. - outc) * (1. - clamp(toSRGB(b) * uBloom, 0., 1.));
  // the scan: a thin line in the colours of the rim crosses the panel every five seconds
  if(uScan > -1.){
    float dx = (vUv.x - uScan) * uRes.x;
    float core = exp(-pow(dx / 1.6, 2.)), glow = exp(-pow(dx / 16., 2.));
    vec3 lc = toSRGB(ramp(vUv.y * 0.8 - uTime * 0.04));
    outc = 1. - (1. - outc) * (1. - clamp(lc * (core * 0.9 + glow * 0.28), 0., 1.));
    float wake = dx < 0. ? exp(dx / (uRes.x * 0.08)) : 0.;
    outc = mix(outc, outc * mix(vec3(1.), lc, 0.35), wake * a * 0.5);
    vec2 gg = floor(gl_FragCoord.xy / 3.);
    outc += lc * step(0.986, hash(gg + floor(uTime * 24.))) * exp(-abs(dx) / 30.) * a * 0.9;
  }
  outc += (hash(gl_FragCoord.xy) - 0.5) / 255.;
  gl_FragColor = vec4(outc, 1.);
}`;

export class Pipeline {
  constructor(renderer, ramp) {
    this.r = renderer;
    this.msaa = 4; this.aoOn = true;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.tri = new THREE.Mesh(g, null); this.tri.frustumCulled = false;
    this.mAO = fsMat(AO_FRAG, { tDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uProj: { value: new THREE.Matrix4() }, uProjInv: { value: new THREE.Matrix4() }, uRadius: { value: 0.18 } });
    this.mBlurAO = fsMat(BLUR_AO, { tAO: { value: null }, tDepth: { value: null }, uDir: { value: new THREE.Vector2(1, 0) }, uRes: { value: new THREE.Vector2() }, uProjInv: { value: new THREE.Matrix4() } });
    this.mBright = fsMat(BRIGHT, { tSrc: { value: null }, uThr: { value: 0.72 } });
    this.mBlur = fsMat(BLUR, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.mDown = fsMat(DOWN, { tSrc: { value: null }, uPx: { value: new THREE.Vector2() } });
    this.mComp = fsMat(COMPOSITE, {
      tScene: { value: null }, tAO: { value: null }, tRamp: { value: ramp },
      tB0: { value: null }, tB1: { value: null }, tB2: { value: null }, tB3: { value: null }, tB4: { value: null },
      uAO: { value: 1 }, uExposure: { value: 1 }, uWindow: { value: 0 }, uRes: { value: new THREE.Vector2() }, uAspect: { value: 1 },
      uSat: { value: 1.12 }, uBloom: { value: 0.35 }, uScan: { value: -9 }, uTime: { value: 0 }
    });
    this.mComp.blending = THREE.NoBlending;
    this.w = 0; this.h = 0;
  }
  setSize(w, h) {
    if (w === this.w && h === this.h && this.rtScene && this.rtScene.samples === this.msaa) return;
    this.w = w; this.h = h;
    const dispose = (rt) => rt && rt.dispose();
    dispose(this.rtScene); dispose(this.rtAO); dispose(this.rtAO2);
    (this.lv || []).forEach(([x, y]) => { dispose(x); dispose(y); });
    const dt = new THREE.DepthTexture(w, h); dt.type = THREE.UnsignedIntType;
    this.rtScene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.msaa, depthTexture: dt, depthBuffer: true });
    this.rtScene.resolveDepthBuffer = true;
    const hw = Math.max(1, Math.round(w / 2)), hh = Math.max(1, Math.round(h / 2));
    this.rtAO = new THREE.WebGLRenderTarget(hw, hh, { type: THREE.UnsignedByteType, depthBuffer: false });
    this.rtAO2 = new THREE.WebGLRenderTarget(hw, hh, { type: THREE.UnsignedByteType, depthBuffer: false });
    this.lv = [];
    let bw = w, bh = h;
    for (let i = 0; i < 5; i++) {
      bw = Math.max(1, bw >> 1); bh = Math.max(1, bh >> 1);
      const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
      this.lv.push([new THREE.WebGLRenderTarget(bw, bh, o), new THREE.WebGLRenderTarget(bw, bh, o)]);
    }
  }
  pass(mat, target) { this.tri.material = mat; this.r.setRenderTarget(target); this.r.render(this.tri, this.cam); }
  render(scene, camera, o) {
    const r = this.r;
    r.autoClear = false;
    r.shadowMap.needsUpdate = true;
    r.setRenderTarget(this.rtScene);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, true);
    r.render(scene, camera);
    const aoK = this.aoOn ? (o.ao ?? 1) : 0;
    if (aoK > 0.01) {
      const u = this.mAO.uniforms;
      u.tDepth.value = this.rtScene.depthTexture;
      u.uRes.value.set(this.rtAO.width, this.rtAO.height);
      u.uProj.value.copy(camera.projectionMatrix); u.uProjInv.value.copy(camera.projectionMatrixInverse);
      u.uRadius.value = o.aoRadius ?? 0.2;
      this.pass(this.mAO, this.rtAO);
      const b = this.mBlurAO.uniforms;
      b.tDepth.value = this.rtScene.depthTexture; b.uProjInv.value.copy(camera.projectionMatrixInverse);
      b.uRes.value.set(this.rtAO.width, this.rtAO.height);
      b.tAO.value = this.rtAO.texture; b.uDir.value.set(1, 0); this.pass(this.mBlurAO, this.rtAO2);
      b.tAO.value = this.rtAO2.texture; b.uDir.value.set(0, 1); this.pass(this.mBlurAO, this.rtAO);
    }
    this.mBright.uniforms.tSrc.value = this.rtScene.texture;
    this.pass(this.mBright, this.lv[0][0]);
    let prev = this.lv[0][0];
    this.lv.forEach(([A, B], i) => {
      if (i > 0) { this.mDown.uniforms.tSrc.value = prev.texture; this.mDown.uniforms.uPx.value.set(1 / prev.width, 1 / prev.height); this.pass(this.mDown, A); }
      this.mBlur.uniforms.tSrc.value = A.texture; this.mBlur.uniforms.uDir.value.set(1 / A.width, 0); this.pass(this.mBlur, B);
      this.mBlur.uniforms.tSrc.value = B.texture; this.mBlur.uniforms.uDir.value.set(0, 1 / A.height); this.pass(this.mBlur, A);
      prev = A;
    });
    const c = this.mComp.uniforms;
    c.tScene.value = this.rtScene.texture; c.tAO.value = this.rtAO.texture;
    this.lv.forEach(([A], i) => { c['tB' + i].value = A.texture; });
    c.uAO.value = aoK > 0.01 ? aoK : 0;
    c.uExposure.value = o.exposure ?? 1;
    c.uWindow.value = o.window ?? 0;
    c.uRes.value.set(this.w, this.h); c.uAspect.value = this.w / this.h;
    c.uBloom.value = o.bloom ?? 0.35;
    c.uScan.value = o.scan ?? -9;
    c.uTime.value = o.time ?? 0;
    r.setRenderTarget(null);
    r.setClearColor(0xffffff, 1);
    r.clear(true, true, true);
    this.tri.material = this.mComp;
    r.render(this.tri, this.cam);
  }
}
