// 3D mountain range whose main ridge is the confidence-vs-knowledge curve. The climber walks along the ridge as the page scrolls.
import * as THREE from '../../assets/vendor/three.module.js';

export const X0 = -36, X1 = 36, BASE = 2, PEAK = 16;
const sig = x => 1 / (1 + Math.exp(-x));
// Confidence as a function of knowledge k (0..1). Peak ~1 at k≈.12, trough ~.1 at k≈.36, plateau ~.8.
export function conf(k) {
  return .95 * Math.exp(-(((k - .12) / .065) ** 2)) + .72 * sig((k - .62) / .085) + .06 + .04 * k;
}
const CMAX = conf(.12);
export const ridgeY = k => BASE + PEAK * conf(Math.min(1.15, Math.max(-.1, k))) / CMAX;
export const kToX = k => X0 + (X1 - X0) * k;
const xToK = x => (x - X0) / (X1 - X0);

function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y) { let s = 0, a = .5, f = 1; for (let i = 0; i < 5; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= .5; } return s; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function heightAt(x, z) {
  const k = xToK(x);
  // main ridge: both ends slope gently down to the plains
  const ends = smooth(X0 - 18, X0 + 1, x) * (1 - smooth(X1 + 10, X1 + 34, x) * .55);
  const width = 5.5 + 3 * Math.abs(Math.sin(k * 3.1)) + (k < .25 ? 0 : 2);
  const ridge = Math.max(0, (ridgeY(k) - BASE) * Math.exp(-((z / width) ** 2)) * ends + BASE * ends);
  const n = fbm(x * .09 + 3, z * .09) - .5;
  const quiet = 1 - Math.exp(-((z / 2.6) ** 2)); // keep the trail flat along the ridge
  const far = smooth(18, 44, -z) * Math.max(0, fbm(x * .03 + 10, z * .04) * 24 - 7);
  const near = smooth(12, 30, z) * fbm(x * .06, z * .06 + 5) * 3;
  return ridge + n * 3.2 * quiet * (.4 + ridge * .06) + far + near - .6 * quiet;
}

// A single mesh, dense around the ridge (x, z near 0) and getting sparser farther away.
function buildTerrain(sx, sz) {
  const geo = new THREE.PlaneGeometry(2, 2, sx, sz);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, cols = [];
  const warp = (v, ext, a) => Math.sign(v) * ext * (a * Math.abs(v) + (1 - a) * Math.abs(v) ** 3);
  const cLow = new THREE.Color('#1f3a34'), cGrass = new THREE.Color('#5b7a3a'), cRock = new THREE.Color('#6b5a52'),
    cRock2 = new THREE.Color('#4a3f3c'), cSnow = new THREE.Color('#f3efe9'), cMeadow = new THREE.Color('#9aa64a'), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i), v = pos.getZ(i);
    const x = warp(u, 130, .4), z = v < 0 ? warp(v, 150, .12) : warp(v, 70, .25);
    const y = heightAt(x, z);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ny = nrm.getY(i);
    const k = xToK(x), n = fbm(x * .18 + 7, z * .18);
    const steep = smooth(.92, .7, ny);
    tmp.copy(cLow).lerp(cGrass, smooth(-.5, 2.5, y));
    tmp.lerp(n > .5 ? cRock : cRock2, Math.max(steep * .9, smooth(8, 14, y) * .7));
    if (k > .55 && k < 1.25 && Math.abs(z) < 10 && y > 6) tmp.lerp(cMeadow, smooth(10, 5, Math.abs(z)) * smooth(6, 11, y) * .8 * (1 - steep * .6));
    if (k < .3 && y > 15.2) tmp.lerp(cSnow, smooth(15.2, 16.8, y));
    if (-z > 24 && y > 11) tmp.lerp(cSnow, smooth(11, 16, y) * .85);
    tmp.offsetHSL(0, 0, (n - .5) * .08);
    cols.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return geo;
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const fogCol = new THREE.Color('#4a3346');
  scene.fog = new THREE.FogExp2(fogCol, .01);
  const camera = new THREE.PerspectiveCamera(42, 1, .1, 900);

  // sky: colour band by altitude + sun halo
  const sunDir = new THREE.Vector3(-.75, .16, -.62).normalize();
  const skyU = {
    top: { value: new THREE.Color('#0b1030') }, mid: { value: new THREE.Color('#4a3358') }, hor: { value: new THREE.Color('#d9805f') },
    sunDir: { value: sunDir }, mood: { value: .5 }
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform vec3 top, mid, hor, sunDir; uniform float mood; varying vec3 vP;
      void main(){ float y = max(vP.y, -.05);
        vec3 c = mix(hor, mid, smoothstep(0., .18, y)); c = mix(c, top, smoothstep(.12, .6, y));
        float s = max(dot(vP, sunDir), 0.);
        c += vec3(1., .55, .3) * (pow(s, 8.) * .55 + pow(s, 300.) * 2.5) * (.35 + mood * .9);
        c *= .55 + mood * .6;
        c = mix(c, vec3(.035, .03, .03), 1. - smoothstep(-.1, 0., vP.y));
        gl_FragColor = vec4(c, 1.); }`
  }));
  scene.add(sky);

  const starGeo = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 1600; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * .92 + .08);
    sp.push(Math.sin(ph) * Math.cos(th) * 450, Math.cos(ph) * 450, Math.sin(ph) * Math.sin(th) * 450);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#fff', size: 1.4, sizeAttenuation: false, transparent: true, opacity: .7, fog: false }));
  scene.add(stars);

  // terrain: fine mesh around the ridge, coarse mesh for the distance
  const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .95, metalness: 0 });
  scene.add(new THREE.Mesh(buildTerrain(520, 180), terrainMat));

  const hemi = new THREE.HemisphereLight('#9fb4ff', '#3a2a22', .9); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffb27a', 2.6); sun.position.copy(sunDir).multiplyScalar(100); scene.add(sun);
  const rim = new THREE.DirectionalLight('#7a8cff', .5); rim.position.set(40, 30, 60); scene.add(rim);

  // trail: the walked part glows, the unwalked part is dim
  const pts = [];
  for (let i = 0; i <= 400; i++) { const k = i / 400; pts.push(new THREE.Vector3(kToX(k), ridgeY(k) + .07, 0)); }
  const path = new THREE.CatmullRomCurve3(pts);
  const tubeGeo = new THREE.TubeGeometry(path, 800, .07, 6, false);
  const trailDone = new THREE.Mesh(tubeGeo, new THREE.MeshBasicMaterial({ color: '#ffb07a', toneMapped: false }));
  const trailTodo = new THREE.Mesh(tubeGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .14, depthWrite: false }));
  scene.add(trailTodo, trailDone);
  const segIdx = tubeGeo.index.count / 800;

  // the climber
  const climber = new THREE.Group();
  const jacket = new THREE.MeshStandardMaterial({ color: '#ff7a3c', roughness: .7 });
  const dark = new THREE.MeshStandardMaterial({ color: '#2b2a33', roughness: .9 });
  const skin = new THREE.MeshStandardMaterial({ color: '#f1c7a5', roughness: .8 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.12, .2, 4, 10), jacket); body.position.y = .42; climber.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.1, 16, 12), skin); head.position.y = .68; climber.add(head);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(.11, .14, 12), new THREE.MeshStandardMaterial({ color: '#e8d8c0' })); hat.position.y = .79; climber.add(hat);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(.13, .2, .16), dark); pack.position.set(-.13, .45, 0); climber.add(pack);
  const legs = [-1, 1].map(s => {
    const g = new THREE.Group(); g.position.set(0, .28, s * .06);
    const l = new THREE.Mesh(new THREE.CapsuleGeometry(.04, .16, 3, 6), dark); l.position.y = -.13; g.add(l);
    climber.add(g); return g;
  });
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false }));
  lantern.position.set(.16, .4, .1); climber.add(lantern);
  const lamp = new THREE.PointLight('#ffb070', 6, 7, 1.6); lamp.position.copy(lantern.position); climber.add(lamp);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffb070', transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.set(1.2, 1.2, 1); glow.position.copy(lantern.position); climber.add(glow);
  climber.scale.setScalar(1.4);
  scene.add(climber);

  // milestone: flag + name sign
  const STATIONS = [
    { k: .12, name: 'Đỉnh núi Ngốc', sub: 'Mount Stupid' },
    { k: .36, name: 'Thung lũng Tuyệt vọng', sub: 'Valley of Despair' },
    { k: .62, name: 'Dốc Khai sáng', sub: 'Slope of Enlightenment' },
    { k: .92, name: 'Cao nguyên Bền vững', sub: 'Plateau of Sustainability' },
  ];
  const flags = [];
  for (const s of STATIONS) {
    const x = kToX(s.k), y = ridgeY(s.k);
    const g = new THREE.Group(); g.position.set(x, y, -.5);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 1.6, 6), new THREE.MeshStandardMaterial({ color: '#d8cfc4' }));
    pole.position.y = .8; g.add(pole);
    const clothGeo = new THREE.PlaneGeometry(.7, .42, 8, 2); clothGeo.translate(.35, 0, 0);
    const cloth = new THREE.Mesh(clothGeo, new THREE.MeshStandardMaterial({ color: '#ff8a4c', side: THREE.DoubleSide, roughness: .8 }));
    cloth.position.y = 1.36; g.add(cloth);
    scene.add(g);
    flags.push({ g, cloth, base: clothGeo.attributes.position.array.slice(), s });
  }

  // mist in the valley
  const mistTex = glowTexture(), mists = [];
  for (let i = 0; i < 16; i++) {
    const k = .24 + Math.random() * .26, x = kToX(k) + (Math.random() - .5) * 4, z = (Math.random() - .5) * 16;
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, color: '#9aa6c8', transparent: true, opacity: .045 + Math.random() * .05, depthWrite: false }));
    const s = 6 + Math.random() * 8; m.scale.set(s * 1.8, s * .7, 1);
    m.position.set(x, BASE + .4 + Math.random() * 2, z); m.userData.ph = Math.random() * 6;
    scene.add(m); mists.push(m);
  }

  // axes for the reveal
  const axisMat = new THREE.LineBasicMaterial({ color: '#ffe9d6', transparent: true, opacity: 0, depthTest: false });
  const axisGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(X0 - 2, BASE - .2, 1), new THREE.Vector3(X1 + 6, BASE - .2, 1),
    new THREE.Vector3(X0 - 2, BASE - .2, 1), new THREE.Vector3(X0 - 2, BASE + PEAK + 4, 1)]);
  const axes = new THREE.LineSegments(axisGeo, axisMat); axes.renderOrder = 9; scene.add(axes);

  const cols0 = { fog: fogCol.clone(), fogDark: new THREE.Color('#1b1a2c'), fogBright: new THREE.Color('#7a4a4e') };

  return {
    renderer, scene, camera, climber, legs, path, trailDone, segIdx, flags, mists, axes, stars, skyU, hemi, sun, lamp, glow,
    STATIONS,
    resize(w, h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < .8 ? 56 : 42; camera.updateProjectionMatrix(); },
    setTrail(k) { trailDone.geometry.setDrawRange(0, Math.max(0, Math.floor(k * 800)) * segIdx); },
    // mood: 0 dark (despair) … 1 bright (confident)
    setMood(m) {
      skyU.mood.value = m;
      scene.fog.color.copy(cols0.fogDark).lerp(cols0.fogBright, m);
      hemi.intensity = .45 + m * .7; sun.intensity = 1.1 + m * 2.2;
      stars.material.opacity = .9 - m * .55;
    },
    animate(t) {
      for (const f of flags) {
        const a = f.cloth.geometry.attributes.position, b = f.base;
        for (let i = 0; i < a.count; i++) {
          const x = b[i * 3];
          a.setZ(i, Math.sin(t * 5 + x * 7) * .08 * x / .7);
        }
        a.needsUpdate = true;
      }
      for (const m of mists) m.position.x += Math.sin(t * .2 + m.userData.ph) * .004;
    }
  };
}
