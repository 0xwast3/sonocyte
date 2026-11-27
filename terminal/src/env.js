// a studio built once into a PMREM: a pale dome, a paper bounce from below and six soft boxes,
// so metal and glass have something real to reflect; then one key light with soft shadows and a cool rim
import * as THREE from 'three';

export function studio(renderer, scene, o = {}) {
  const env = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 vD;
      void main(){ float y = vD.y;
        vec3 c = mix(vec3(0.42,0.45,0.50), vec3(0.96,0.96,0.95), smoothstep(-0.02, 0.75, y));
        c = mix(vec3(0.90,0.89,0.87), c, smoothstep(-0.3, 0.02, y));
        float band = smoothstep(0.035, 0.0, abs(y - 0.02));
        c *= 1.0 - 0.42 * band;
        gl_FragColor = vec4(c, 1.); }`
  }));
  env.add(dome);
  const box = (w, h, c, p) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]), side: THREE.DoubleSide }));
    m.position.set(p[0], p[1], p[2]); m.lookAt(0, 2, 0); env.add(m); return m;
  };
  box(24, 15, [5.2, 5.1, 4.9], [24, 22, -2]);
  box(30, 20, [2.7, 2.72, 2.76], [0, 34, -2]);
  box(7, 26, [3.8, 4.0, 4.4], [-30, 12, -16]);
  box(12, 14, [2.0, 2.0, 2.02], [-8, 8, 34]);
  box(4, 22, [4.6, 4.6, 4.6], [30, 10, 6]);
  box(22, 14, [1.8, 1.78, 1.74], [-30, 14, 22]);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(env, 0, 0.1, 200);
  scene.environment = rt.texture;
  scene.environmentIntensity = o.env ?? 0.62;
  pm.dispose();
  env.traverse((x) => { x.geometry && x.geometry.dispose(); x.material && x.material.dispose(); });

  const key = new THREE.DirectionalLight(new THREE.Color(1, 0.98, 0.95), o.key ?? 2.1);
  key.position.set(8.5, 17, 11.5);
  key.target.position.set(0, 1.8, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const sc = key.shadow.camera;
  sc.left = -4.6; sc.right = 4.6; sc.top = 4.4; sc.bottom = -3.4; sc.near = 6; sc.far = 40;
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02; key.shadow.radius = 3.5;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(new THREE.Color(0.86, 0.91, 1), o.rim ?? 0.75);
  rim.position.set(-13, 9, -9); rim.target.position.set(0, 1.8, 0);
  scene.add(rim, rim.target);
  return { key, rim };
}
