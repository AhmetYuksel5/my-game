// Hamamcan+ temasının kule, tuğla ve kamyon görsellerini three.js ile çizip PNG olarak kaydeder.
//   npm run dev   (başka bir pencerede)
//   node tools/render-kule.cjs <çıktı klasörü> [adres]     (Playwright gerekir)
// PNG'ler kırpılıp public/art/hamamcan3d/ içine webp olarak konur: tools/pack-art.py
const { chromium } = require('playwright');
const { writeFileSync } = require('node:fs');

const [out, url = 'http://localhost:8080'] = process.argv.slice(2);

async function scene() {
  const THREE = await import('/vendor/three.module.js');
  const SIZE = 900;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Lekeli, hafif pürüzlü yüzey
  const grain = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#e9e9e9';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) { const v = 190 + rnd() * 65; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2); }
    for (let i = 0; i < 26; i++) { const r = 12 + rnd() * 34; const x = rnd() * 256; const y = rnd() * 256; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(120,105,90,.16)'); q.addColorStop(1, 'rgba(120,105,90,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const mat = (color, { rough = 0.85, metal = 0, map = true, glow = 0 } = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, map: map ? grain : null, bumpMap: map ? grain : null, bumpScale: 0.6, emissive: glow ? color : 0, emissiveIntensity: glow });
  const add = (g, geo, m, [x, y, z], rot = [0, 0, 0]) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(...rot); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const box = (g, color, pos, [w, h, d], o = {}, rot) => add(g, new THREE.BoxGeometry(w, h, d), mat(color, o), pos, rot);
  const tube = (g, color, pos, r, h, o = {}, rot) => add(g, new THREE.CylinderGeometry(r, r, h, 24), mat(color, o), pos, rot);

  // Delikli tuğla: önü kare delikli, kenarı yivli
  function brick(color = '#d8643a', holes = [3, 2]) {
    const [w, h, d] = [40, 24, 26];
    const s = new THREE.Shape([new THREE.Vector2(-w / 2, -h / 2), new THREE.Vector2(w / 2, -h / 2), new THREE.Vector2(w / 2, h / 2), new THREE.Vector2(-w / 2, h / 2)]);
    const [nx, ny] = holes;
    const t = 2.6;
    const hw = (w - t * (nx + 1)) / nx;
    const hh = (h - t * (ny + 1)) / ny;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const x = -w / 2 + t + i * (hw + t);
      const y = -h / 2 + t + j * (hh + t);
      s.holes.push(new THREE.Path([new THREE.Vector2(x, y), new THREE.Vector2(x, y + hh), new THREE.Vector2(x + hw, y + hh), new THREE.Vector2(x + hw, y)]));
    }
    const g = new THREE.Group();
    const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.7, bevelSize: 0.5, bevelSegments: 2 });
    geo.translate(0, 0, -d / 2);
    const m = mat(color, { rough: 0.9 });
    m.map = grain.clone(); m.map.repeat.set(0.03, 0.03); m.bumpMap = m.map;
    add(g, geo, m, [0, 0, 0]);
    box(g, '#5d2110', [0, 0, -d / 2 + 2], [w - 3, h - 3, 1]); // deliklerin dibi
    for (let k = -3; k <= 3; k++) { box(g, '#c4552f', [k * 5.4, h / 2 + 0.7, 0], [1.6, 0.9, d]); box(g, '#c4552f', [w / 2 + 0.7, k * 2.9, 0], [0.9, 1.2, d]); }
    return g;
  }

  const PASTEL = ['#f3e3c6', '#e9b9a2', '#bcd7de', '#f2d489', '#cfe0c0'];
  function tower(floors, { rebar = true, accent = '#2f76d0', top = true } = {}) {
    const g = new THREE.Group();
    const W = 74; const D = 62; const H = 25;
    box(g, '#8f8a80', [0, -2, 0], [W + 34, 4, D + 30]);
    for (let i = 0; i < floors; i++) {
      const y = i * H;
      const shell = PASTEL[i % PASTEL.length];
      box(g, shell, [0, y + H / 2, 0], [W, H, D]);
      box(g, '#d9d2c5', [0, y + H - 1, 0], [W + 7, 3.4, D + 7]);
      if (i === 0) {
        box(g, '#6b4a33', [-14, y + 10, D / 2], [15, 20, 1.6]);
        box(g, '#a9d6ea', [16, y + 11, D / 2], [30, 15, 1.4], { rough: 0.15, map: false });
        for (let k = 0; k < 6; k++) box(g, k % 2 ? '#ffffff' : '#d8402f', [4 + k * 5, y + 20.5, D / 2 + 6], [5, 1.4, 13], {}, [0.45, 0, 0]);
      } else {
        for (const x of [-24, 0, 24]) {
          box(g, '#ffffff', [x, y + 12.5, D / 2], [14, 15, 1.6]);
          box(g, (i + x) % 5 ? '#9fd0e6' : '#ffe08a', [x, y + 12.5, D / 2 + 0.6], [11.4, 12.4, 1.4], { rough: 0.12, map: false, glow: (i + x) % 5 ? 0 : 0.5 });
          box(g, '#ffffff', [x, y + 12.5, D / 2 + 1.2], [1.2, 12.4, 1.2]);
        }
        const side = i % 2 ? -24 : 24; // balkon
        box(g, '#cfc8ba', [side, y + 3.4, D / 2 + 8], [20, 2.4, 16]);
        for (let k = -4; k <= 4; k++) tube(g, accent, [side + k * 2.3, y + 8, D / 2 + 15.4], 0.5, 8, { rough: 0.4, metal: 0.4, map: false });
        box(g, accent, [side, y + 12, D / 2 + 15.4], [20, 1.3, 1.3], { rough: 0.4, metal: 0.4, map: false });
        ['#e85a4a', '#ffffff', '#3f8fd8'].forEach((c, k) => box(g, c, [side - 6 + k * 6, y + 8.4, D / 2 + 16.6], [4.6, 7, 0.5]));
      }
      for (const z of [-16, 12]) { box(g, '#ffffff', [W / 2, y + 12.5, z], [1.6, 15, 14]); box(g, '#9fd0e6', [W / 2 + 0.6, y + 12.5, z], [1.4, 12.4, 11.4], { rough: 0.12, map: false }); }
      if (i % 2) { box(g, '#eef1f3', [W / 2 + 5, y + 7, -2], [8, 9, 12], { rough: 0.5 }); tube(g, '#4a4f57', [W / 2 + 9.2, y + 7, -2], 3.6, 0.8, {}, [0, 0, Math.PI / 2]); }
    }
    const t = floors * H;
    if (!top) return g;
    box(g, accent, [0, t + 2, 0], [W + 9, 5, D + 9], { rough: 0.6 });
    if (rebar) for (const x of [-32, -22, 20, 31]) for (const z of [-20, 20]) { tube(g, '#9a4a2a', [x, t + 14, z], 0.9, 20 + rnd() * 8, { rough: 0.6, metal: 0.5, map: false }); }
    if (rebar) for (const x of [-27, 26]) box(g, '#c4bdb0', [x, t + 9, 20], [9, 12, 9]);
    tube(g, '#dfe6ec', [-6, t + 13, -12], 9, 16, { rough: 0.35, metal: 0.3 });
    const dish = add(g, new THREE.SphereGeometry(11, 28, 14, 0, Math.PI * 2, 0, Math.PI / 3), mat('#f4f7fa', { rough: 0.3, map: false }), [10, t + 17, 4], [-1.9, 0.5, 0]);
    dish.material.side = THREE.DoubleSide;
    tube(g, '#7d8794', [10, t + 9, 2], 0.9, 12, { metal: 0.6, map: false });
    return g;
  }

  function truck() {
    const g = new THREE.Group();
    const red = { rough: 0.35, metal: 0.1 };
    box(g, '#2a2d32', [0, 13, 0], [150, 7, 34]);
    box(g, '#2f76d0', [57, 36, 0], [34, 40, 46], red);
    box(g, '#2f76d0', [76, 27, 0], [8, 22, 46], red);
    box(g, '#a9d6ea', [74.4, 45, 0], [1.6, 17, 39], { rough: 0.1, map: false });
    box(g, '#a9d6ea', [60, 45, 23.2], [19, 15, 1.4], { rough: 0.1, map: false });
    box(g, '#dfe6ec', [80.6, 19, 0], [2.4, 7, 46], { rough: 0.3, metal: 0.5 });
    for (const z of [-16, 16]) tube(g, '#fff3b0', [80.8, 28, z], 4, 1.6, { glow: 0.5, map: false }, [0, 0, Math.PI / 2]);
    box(g, '#c98a3d', [-18, 20, 0], [106, 5, 50]);
    for (const z of [-25, 25]) box(g, '#e0a04e', [-18, 27, z], [106, 11, 2.4]);
    box(g, '#e0a04e', [-71, 27, 0], [2.4, 11, 50]);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3 - (j === 2 ? 1 : 0); i++) { const b = brick(['#d8643a', '#e07448', '#c8552e'][(i + j) % 3]); b.scale.setScalar(0.78); b.position.set(-50 + i * 32.5 + (j === 2 ? 16 : 0), 33 + j * 19.6, 12); g.add(b); const c = b.clone(); c.position.z = -12; g.add(c); }
    for (const x of [-52, -26, 54]) for (const z of [-20, 20]) { tube(g, '#22252a', [x, 12, z], 12, 9, { rough: 0.9 }, [Math.PI / 2, 0, 0]); tube(g, '#cfd7df', [x, 12, z + Math.sign(z) * 4.8], 5.4, 1, { rough: 0.3, metal: 0.6, map: false }, [Math.PI / 2, 0, 0]); }
    return g;
  }

  function crate() {
    const g = new THREE.Group();
    const one = (y, lid) => {
      box(g, '#66773a', [0, y + 15, 0], [74, 30, 40], { rough: 0.55, metal: 0.2 });
      box(g, '#4d5b2b', [0, y + 31, 0], [78, 5, 44], { rough: 0.5, metal: 0.2 });
      box(g, '#ffc928', [0, y + 15, 20.4], [74, 8, 1]);
      for (const x of [-37.4, 37.4]) box(g, '#ffc928', [x, y + 15, 0], [1, 8, 40]);
      for (const x of [-22, 22]) box(g, '#d9dde2', [x, y + 26, 21.4], [7, 12, 2.4], { rough: 0.3, metal: 0.7, map: false });
      if (lid) { for (const x of [-10, 10]) tube(g, '#2f3620', [x, y + 38, 0], 1.6, 10, { map: false }); tube(g, '#2f3620', [0, y + 43, 0], 1.8, 23, { map: false }, [0, 0, Math.PI / 2]); }
    };
    one(0);
    one(34, true);
    for (let i = 0; i < 3; i++) { tube(g, '#d9a93a', [-18 + i * 15, 6, 38], 5, 30, { rough: 0.25, metal: 0.7, map: false }, [0, 0, Math.PI / 2 + i * 0.5]); }
    return g;
  }

  function barrier() {
    const g = new THREE.Group();
    for (let i = 0; i < 7; i++) box(g, i % 2 ? '#ffffff' : '#e2382b', [-54 + i * 18, 0, 0], [18, 20, 7], { rough: 0.5 });
    for (const x of [-46, 46]) tube(g, '#ffb52e', [x, 15, 0], 5.4, 9, { rough: 0.2, glow: 0.5, map: false });
    return g;
  }

  const group = (...xs) => { const g = new THREE.Group(); g.add(...xs); return g; };
  const at = (o, x, y, z, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(0, ry, rz); return o; };
  const shots = {
    tugla: [() => brick(), [0.62, 0.42]],
    tuglalar: [() => group(at(brick('#c8552e'), -23, 0, 0), at(brick('#d8643a'), 23, 0, 0), at(brick('#e07448'), 0, 26, 0, 0.16)), [0.5, 0.34]],
    kacakkat: [() => tower(2), [0.5, 0.26]],
    kule: [() => tower(5), [0.5, 0.2]],
    gokdelen: [() => tower(10, { rebar: false }), [0.5, 0.16]],
    logo: [() => tower(4, { accent: '#e2473a', rebar: false }), [0.35, 0.1]],
    logoduz: [() => tower(4, { accent: '#e2473a', top: false }), [0.35, 0.1]],
    kamyon: [() => truck(), [0.62, 0.24]],
    sandik: [() => crate(), [0.5, 0.3]],
    bariyer: [() => barrier(), [0.3, 0.14]],
  };
  const result = {};
  for (const [name, [make, [yaw, pitch]]] of Object.entries(shots)) {
    seed = 7;
    const scene3 = new THREE.Scene();
    const obj = make();
    scene3.add(obj);
    const b = new THREE.Box3().setFromObject(obj);
    const c = b.getCenter(new THREE.Vector3());
    const r = b.getSize(new THREE.Vector3()).length() / 2;
    scene3.add(new THREE.HemisphereLight(0xffffff, 0xb09a80, 1.5));
    const sun = new THREE.DirectionalLight(0xfff1dc, 3.4);
    sun.position.copy(c).add(new THREE.Vector3(-0.6, 1, 1.1).multiplyScalar(r * 2));
    sun.target.position.copy(c);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: r * 6 });
    sun.shadow.normalBias = 0.4; sun.shadow.radius = 4;
    const rim = new THREE.DirectionalLight(0xbfe0ff, 1.1);
    rim.position.copy(c).add(new THREE.Vector3(1.4, 0.4, -0.6).multiplyScalar(r));
    rim.target.position.copy(c);
    scene3.add(sun, sun.target, rim, rim.target);
    const cam = new THREE.PerspectiveCamera(22, 1, 1, r * 20);
    const d = r / Math.sin(11 * Math.PI / 180);
    cam.position.set(c.x + d * Math.sin(yaw) * Math.cos(pitch), c.y + d * Math.sin(pitch), c.z + d * Math.cos(yaw) * Math.cos(pitch));
    cam.lookAt(c);
    renderer.setClearColor(0, 0);
    renderer.render(scene3, cam);
    result[name] = renderer.domElement.toDataURL('image/png');
  }
  return result;
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(url);
  for (const [name, data] of Object.entries(await page.evaluate(scene))) writeFileSync(`${out}/${name}.png`, Buffer.from(data.split(',')[1], 'base64'));
  await browser.close();
})();
