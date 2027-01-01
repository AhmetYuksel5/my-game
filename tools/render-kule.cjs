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

  // Düzgün bir binanın tepesine çıkılmış, sıvasız ve yamuk kaçak kat
  function illegal() {
    const g = new THREE.Group();
    const [W, H, D] = [84, 27, 64];
    box(g, '#8f8a80', [0, -2, 0], [W + 26, 4, D + 26]);
    for (let i = 0; i < 2; i++) {
      const y = i * H;
      box(g, '#eef3f7', [0, y + H / 2, 0], [W, H, D]);
      box(g, '#4f86c0', [0, y + H - 1, 0], [W + 5, 3, D + 5]);
      for (const x of [-27, 0, 27]) { box(g, '#ffffff', [x, y + 13, D / 2], [17, 17, 1.6]); box(g, '#7fbfe0', [x, y + 13, D / 2 + 0.6], [14, 14, 1.4], { rough: 0.12, map: false }); }
      for (const z of [-15, 15]) box(g, '#7fbfe0', [W / 2 + 0.4, y + 13, z], [1.4, 14, 14], { rough: 0.12, map: false });
    }
    const top = new THREE.Group(); // kaçak kat
    const [w, h, d] = [72, 34, 54];
    for (let row = 0; row < 7; row++) {
      for (let k = 0; k < 7; k++) {
        const shift = row % 2 ? 5 : 0;
        const x = -w / 2 + k * 10.6 + shift;
        const door = (row < 5 && Math.abs(x - 14) < 9) || (row > 1 && row < 5 && Math.abs(x + 18) < 8);
        if (x < w / 2 - 3 && !door && !(row === 6 && k > 4)) { const b = box(top, ['#cf5f38', '#dd7248', '#b9502d'][(row * 3 + k) % 3], [x + 5, row * 4.9 + 2.6, d / 2], [10, 4.3, 6]); b.rotation.z = (rnd() - 0.5) * 0.05; }
        if (k < 5 && !(row === 6 && k > 2)) box(top, ['#cf5f38', '#dd7248', '#b9502d'][(row + k) % 3], [w / 2, row * 4.9 + 2.6, -d / 2 + k * 10.6 + shift + 4], [6, 4.3, 10]);
      }
    }
    box(top, '#c9c2b4', [0, 1, 0], [w + 8, 3, d + 8]);
    box(top, '#3a2018', [0, h / 2, -6], [w - 8, h - 4, d - 16]);
    for (const [x, z] of [[-34, 26], [36, 26], [36, -26], [-34, -26]]) { box(top, '#b9b2a5', [x, h / 2 + 2, z], [7, h + 4, 7]); for (const q of [-2, 2]) tube(top, '#9a4a2a', [x + q, h + 13, z + q], 0.9, 20 + rnd() * 8, { rough: 0.6, metal: 0.5, map: false }); }
    for (let k = 0; k < 9; k++) box(top, k % 2 ? '#8fb7c9' : '#a9cbd9', [-26 + k * 6.6, h + 6, 2], [6.6, 1.6, d + 18], { rough: 0.35, metal: 0.4 }, [0.1, 0, -0.07]); // oluklu sac
    for (const x of [-6, 20]) { const t = tube(top, '#3b3f46', [x, h + 9.5, 14], 8, 5, { rough: 0.9 }); t.scale.set(1, 1, 1); } // sac uçmasın diye lastik
    top.position.set(7, 2 * H + 1, 2);
    top.rotation.set(0, 0.09, -0.045);
    g.add(top);
    for (const x of [-46, -34]) tube(g, '#c08a4a', [x, 44, D / 2 + 9], 1.3, 92, { map: false }, [-0.17, 0, 0]); // merdiven
    for (let k = 0; k < 11; k++) tube(g, '#c08a4a', [-40, 6 + k * 7.6, D / 2 + 15.6 - k * 1.3], 1, 12, { map: false }, [0, 0, Math.PI / 2]);
    return g;
  }

  function wheelbarrow() {
    const g = new THREE.Group();
    const tray = add(g, new THREE.CylinderGeometry(50, 30, 26, 4, 1), mat('#2f9a5a', { rough: 0.4, metal: 0.25 }), [0, 34, 0]);
    tray.geometry.rotateY(Math.PI / 4);
    tray.scale.set(1.15, 1, 0.8);
    for (const z of [-19, 19]) {
      tube(g, '#c98a3d', [-34, 26, z], 2.6, 112, {}, [0, 0, Math.PI / 2 - 0.16]);
      tube(g, '#22252a', [-86, 35, z], 3.6, 15, { rough: 0.8 }, [0, 0, Math.PI / 2 - 0.16]);
      tube(g, '#5b636d', [-26, 11, z], 2, 24, { metal: 0.5, map: false });
      tube(g, '#5b636d', [34, 15, z * 0.5], 2, 34, { metal: 0.5, map: false }, [0, 0, 0.9]);
    }
    tube(g, '#22252a', [50, 13, 0], 14, 9, { rough: 0.9 }, [Math.PI / 2, 0, 0]);
    tube(g, '#f2b632', [50, 13, 0], 8, 10, { rough: 0.4 }, [Math.PI / 2, 0, 0]);
    const put = (x, y, z, ry, rz, c) => { const b = brick(c); b.scale.setScalar(0.72); b.position.set(x, y, z); b.rotation.set(0, ry, rz); g.add(b); };
    [[-22, -11], [9, -11], [-22, 11], [9, 11]].forEach(([x, z], k) => put(x, 51, z, 0.05 * k, 0, ['#d8643a', '#c8552e', '#e07448', '#d8643a'][k]));
    put(-13, 68.5, 2, 0.1, 0, '#c8552e'); put(17, 69, 4, -0.2, 0, '#e07448'); put(0, 86, 2, 0.35, 0.06, '#d8643a');
    return g;
  }

  const steel = { rough: 0.32, metal: 0.55, map: false };
  function pistol() {
    const g = new THREE.Group();
    const side = (pts, depth, color, o) => {
      const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1, bevelSegments: 3 });
      geo.translate(0, 0, -depth / 2);
      return add(g, geo, mat(color, o), [0, 0, 0]);
    };
    side([[-42, 12], [46, 12], [46, 30], [40, 33], [-38, 33], [-44, 26]], 13, '#5d6875', steel); // sürgü
    side([[-36, 2], [34, 2], [40, 12], [-40, 12]], 11, '#39414b', steel);
    side([[-40, 6], [-12, 6], [-20, -40], [-46, -40], [-50, -34]], 12, '#8a5228', { rough: 0.6 }); // kabza
    for (let k = 0; k < 5; k++) box(g, '#343b44', [-34 + k * 4.5, 22, 7.6], [1.8, 15, 1.2], steel);
    add(g, new THREE.TorusGeometry(10, 1.9, 10, 30), mat('#39414b', steel), [-1, -4, 0]);
    box(g, '#2a3038', [-2, -3, 0], [3, 11, 3], steel, [0, 0, -0.25]);
    tube(g, '#22272e', [49, 22, 0], 5, 5, steel, [0, 0, Math.PI / 2]);
    box(g, '#2a3038', [40, 35.5, 0], [5, 5, 3], steel);
    return g;
  }
  function bottle(liquid = '#b34be0') {
    const g = new THREE.Group();
    const lathe = (pts, m) => { const o = add(g, new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(50), 48), m, [0, 0, 0]); o.material.side = THREE.DoubleSide; return o; };
    lathe([[0, 2], [26, 2], [33, 8], [31, 22], [22, 38], [13, 50]], mat(liquid, { rough: 0.15, map: false, glow: 0.25 }));
    const glass = mat('#e8f6ff', { rough: 0.05, map: false });
    Object.assign(glass, { transparent: true, opacity: 0.34, depthWrite: false });
    const o = lathe([[0, 0], [29, 0], [36, 8], [34, 24], [24, 42], [13, 56], [10, 66], [10, 78], [13, 81]], glass);
    o.castShadow = false;
    add(g, new THREE.TorusGeometry(11.5, 2.2, 10, 30), mat('#dff1fa', { rough: 0.1, map: false }), [0, 80, 0], [Math.PI / 2, 0, 0]);
    tube(g, '#b07a44', [0, 86, 0], 9, 16);
    for (const [x, y, z, q] of [[-10, 20, 29, 4], [6, 30, 22, 3], [12, 14, 29, 2.6]]) add(g, new THREE.SphereGeometry(q, 16, 12), mat('#ffffff', { map: false, glow: 0.4 }), [x, y, z]);
    return g;
  }
  function hammer() {
    const g = new THREE.Group();
    tube(g, '#c98a3d', [0, 0, 0], 4.4, 120);
    box(g, '#6b7683', [0, 60, 0], [64, 28, 28], { rough: 0.35, metal: 0.5 });
    for (const x of [-34, 34]) box(g, '#98a4b1', [x, 60, 0], [6, 31, 31], { rough: 0.3, metal: 0.6 });
    return g;
  }
  // Balyozla kırılan eşya: iki yarım, kıymıklar ve tepesine inen balyoz
  function smashed(make, colors, scale, cut, top) {
    const g = new THREE.Group();
    renderer.localClippingEnabled = true;
    for (const side of [-1, 1]) {
      const half = make();
      const wrap = new THREE.Group();
      half.scale.setScalar(scale);
      wrap.add(half);
      wrap.position.set(side * 15, 0, 0);
      wrap.rotation.z = side * -0.34;
      g.add(wrap);
      wrap.updateMatrixWorld(true);
      const plane = new THREE.Plane(new THREE.Vector3(side, 0.28 * side, 0).normalize(), -side * cut).applyMatrix4(wrap.matrixWorld);
      half.traverse((o) => { if (o.material) { o.material.clippingPlanes = [plane]; o.material.side = THREE.DoubleSide; } });
    }
    for (let n = 0; n < 16; n++) {
      const a = rnd() * Math.PI;
      const d = 26 + rnd() * 44;
      add(g, new THREE.TetrahedronGeometry(2.5 + rnd() * 5), mat(colors[n % colors.length], { rough: 0.5 }), [Math.cos(a) * d * 1.3, 18 + Math.sin(a) * d, 16 + rnd() * 14], [rnd() * 3, rnd() * 3, rnd() * 3]);
    }
    const h = hammer();
    h.position.set(46, top, 6);
    h.rotation.z = 0.95;
    h.scale.setScalar(0.92);
    g.add(h);
    return g;
  }
  function mortar() { // tuğlaya harç süren mala
    const g = new THREE.Group();
    for (const [x, y, c] of [[-22, 0, '#d8643a'], [22, 0, '#c8552e'], [0, 29, '#e07448']]) { const b = brick(c); b.position.set(x, y, 0); g.add(b); }
    box(g, '#cfcabf', [0, 14.4, 0], [88, 4.5, 28], { rough: 1 });
    for (let n = 0; n < 16; n++) { const o = add(g, new THREE.SphereGeometry(1, 12, 10), mat('#d8d3c8', { rough: 1 }), [-18 + rnd() * 36, 43 + rnd() * 3, -8 + rnd() * 18]); o.scale.set(6 + rnd() * 4, 3.5, 5 + rnd() * 3); }
    const t = new THREE.Group();
    const blade = new THREE.ExtrudeGeometry(new THREE.Shape([[-46, 0], [-8, 17], [0, 12], [0, -12], [-8, -17]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 2, bevelEnabled: false });
    add(t, blade, mat('#c9d2db', { rough: 0.22, metal: 0.6, map: false }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
    tube(t, '#8b96a2', [8, 6, 0], 2.2, 20, steel, [0, 0, -1]);
    tube(t, '#c0562e', [32, 15, 0], 5.4, 34, { rough: 0.5 }, [0, 0, Math.PI / 2]);
    t.position.set(20, 54, 6);
    t.rotation.set(0.15, -0.25, 0.22);
    t.scale.setScalar(1.15);
    g.add(t);
    return g;
  }
  const flame = (g, x, y, z, k) => {
    for (const [c, q, dz] of [['#ff5a1a', 1, 0], ['#ff9a1f', 0.72, 4], ['#ffe36a', 0.44, 8]]) {
      const pts = [[0, 0], [9, 3], [13, 12], [9, 24], [4, 36], [0.2, 50]].map(([a, b]) => new THREE.Vector2(a * q, b * q));
      const o = add(g, new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(30), 24), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }), [x, y, z + dz * k]);
      o.castShadow = false;
      o.scale.set(k, k, k * 0.5);
      o.rotation.z = (rnd() - 0.5) * 0.35;
    }
  };
  function fire() { // rakibin üç kaynağı birden yanar
    const g = new THREE.Group();
    const put = (o, x, y, z, k, rz = 0) => { o.position.set(x, y, z); o.scale.setScalar(k); o.rotation.z = rz; g.add(o); };
    put(brick('#d8643a'), -44, 12, 6, 1); put(brick('#c8552e'), -38, 37, 2, 0.95, 0.08);
    put(pistol(), 0, 30, 26, 0.72, 0.16);
    put(bottle(), 46, 0, 4, 0.78, -0.1);
    for (const [x, y, z, k] of [[-58, 24, -16, 1.5], [-30, 46, -14, 1.5], [0, 38, -18, 2], [30, 34, -16, 1.7], [58, 20, -14, 1.4], [-50, -4, 24, 0.8], [-18, -4, 30, 0.9], [20, -4, 32, 0.9], [62, -4, 22, 0.8]]) flame(g, x, y, z, k);
    return g;
  }
  function growing() { // iksirle büyüyen kule
    const g = new THREE.Group();
    g.add(tower(7, { rebar: false }));
    const b = bottle();
    b.scale.setScalar(1.05);
    b.position.set(62, 0, 62);
    g.add(b);
    for (let n = 0; n < 34; n++) {
      const a = n * 0.55;
      const y = 8 + n * 5.6;
      const o = add(g, new THREE.SphereGeometry(2.2 + (n % 4), 14, 10), mat(['#c45be8', '#e6a8ff', '#ffe27a'][n % 3], { map: false, glow: 0.8 }), [Math.cos(a) * 58, y, Math.sin(a) * 54]);
      o.castShadow = false;
    }
    return g;
  }
  function gunCrate() {
    const g = new THREE.Group();
    const put = (x, y, z, rz, ry = 0) => { const o = pistol(); o.scale.setScalar(0.74); o.position.set(x, y, z); o.rotation.set(0, ry, rz); g.add(o); };
    put(-16, 54, -8, 0.5); put(18, 52, 2, 0.25, 0.2); put(2, 47, 12, 0.05);
    for (const z of [-24, 24]) for (let k = 0; k < 3; k++) box(g, k % 2 ? '#7d8a45' : '#6d7a3b', [0, 7 + k * 13.5, z], [108, 12.6, 4]);
    for (const x of [-52, 52]) for (let k = 0; k < 3; k++) box(g, '#5f6b33', [x, 7 + k * 13.5, 0], [4, 12.6, 46]);
    for (const x of [-46, 46]) box(g, '#4d5829', [x, 20, 26.6], [8, 42, 3]);
    box(g, '#3f4822', [0, 3, 0], [104, 4, 46]);
    return g;
  }

  // Bahçe duvarı: taş ayaklı tuğla duvar, üstünde sarmaşık
  function gardenWall(rows, cols, chunk = false, plain = false) {
    const g = new THREE.Group();
    const W = cols * 21;
    const H = rows * 10;
    for (let r = 0; r < rows; r++) for (let k = 0; k <= cols; k++) {
      const x = (k - cols / 2) * 21 + (r % 2 ? 0 : 10.5);
      const edge = Math.abs(x) > W / 2 - 8;
      if (Math.abs(x) > W / 2 || (chunk && edge && (r + k) % 2)) continue;
      box(g, ['#c65a36', '#d56c44', '#b54e2e', '#cf6239'][(r * 3 + k * 2) % 4], [x, r * 10 + 5, 0], [edge && !chunk ? 12 : 20, 9, 16]);
    }
    box(g, '#ddd3c0', [0, H / 2, 0], [W - 14, H - 2, 13]); // harç
    if (chunk) return g;
    if (plain) { // düz duvar
      box(g, '#cfc4ae', [0, H + 2, 0], [W + 6, 6, 23]);
      return g;
    }
    for (const x of [-W / 2, W / 2]) {
      box(g, '#d8cdb8', [x, H / 2 + 3, 0], [17, H + 10, 24]);
      box(g, '#c3b8a2', [x, H + 10, 0], [23, 5, 30]);
      add(g, new THREE.SphereGeometry(8, 24, 16), mat('#e4dac7'), [x, H + 20, 0]);
    }
    box(g, '#cfc4ae', [0, H + 2, 0], [W - 16, 5, 23]);
    box(g, '#9a937f', [0, -2, 0], [W + 34, 4, 40]);
    const leaf = new THREE.SphereGeometry(1, 10, 8);
    const greens = ['#4f8f3a', '#63a548', '#3f7a30'];
    for (let n = 0; n < 130; n++) {
      const t = rnd();
      const x = -W / 2 + 12 + t * (W - 24);
      const hang = (0.25 + 0.75 * Math.abs(Math.sin(t * 7.3))) * H * 0.62;
      const y = H + 5 - rnd() * hang;
      const o = add(g, leaf, mat(n % 11 === 0 ? '#ff7fa8' : greens[n % 3], { map: false }), [x, y, 9 + rnd() * 4]);
      o.scale.set(3.6 + rnd() * 2, 2.6 + rnd() * 1.5, 1.8);
      o.rotation.z = rnd() * 3;
    }
    return g;
  }

  // Yayan baskının elindekiler
  function broom() {
    const g = new THREE.Group();
    tube(g, '#c98a3d', [0, 30, 0], 2.6, 130);
    tube(g, '#d8402f', [0, 99, 0], 6, 9, { rough: 0.5 });
    const head = add(g, new THREE.CylinderGeometry(20, 7, 40, 24), mat('#f0c04a'), [0, 122, 0]);
    head.scale.z = 0.45;
    for (let k = -3; k <= 3; k++) box(g, '#c9952e', [k * 4, 124, 7.5 - Math.abs(k)], [0.9, 32, 1.4], {}, [0.1, 0, -k * 0.06]);
    return g;
  }
  function pan() {
    const g = new THREE.Group();
    tube(g, '#3a3f47', [0, 62, 0], 32, 7, { rough: 0.35, metal: 0.6, map: false }, [Math.PI / 2, 0, 0]);
    tube(g, '#17191d', [0, 62, 1.8], 27, 5, { rough: 0.5, metal: 0.4, map: false }, [Math.PI / 2, 0, 0]);
    box(g, '#22252a', [0, 8, 0], [8, 50, 5], { rough: 0.6 });
    return g;
  }
  function pin() {
    const g = new THREE.Group();
    tube(g, '#e2b071', [0, 50, 0], 10, 78);
    for (const y of [2, 98]) tube(g, '#b9783a', [0, y, 0], 4.5, 20);
    return g;
  }
  function sack() {
    const g = new THREE.Group();
    const pts = [[0, -34], [26, -33], [36, -20], [37, -4], [30, 14], [15, 28], [7, 33], [9, 38], [15, 46]].map(([x, y]) => new THREE.Vector2(x, y));
    const o = add(g, new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(40), 40), mat('#c79a5b'), [0, 0, 0]);
    o.material.side = THREE.DoubleSide;
    add(g, new THREE.TorusGeometry(8, 2, 10, 30), mat('#7a4f24'), [0, 33, 0], [Math.PI / 2, 0, 0]);
    return g;
  }

  const group = (...xs) => { const g = new THREE.Group(); g.add(...xs); return g; };
  const at = (o, x, y, z, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(0, ry, rz); return o; };
  const shots = {
    tugla: [() => brick(), [0.62, 0.42]],
    tuglalar: [() => group(at(brick('#c8552e'), -23, 0, 0), at(brick('#d8643a'), 23, 0, 0), at(brick('#e07448'), 0, 26, 0, 0.16)), [0.5, 0.34]],
    kacakkat: [() => illegal(), [0.42, 0.2]],
    kule: [() => tower(5), [0.5, 0.2]],
    gokdelen: [() => tower(10, { rebar: false }), [0.5, 0.16]],
    logo: [() => tower(4, { accent: '#e2473a', rebar: false }), [0.35, 0.1]],
    logoduz: [() => tower(4, { accent: '#e2473a', top: false }), [0.35, 0.1]],
    elarabasi: [() => wheelbarrow(), [0.5, 0.26]],
    alcakduvar: [() => gardenWall(4, 6), [0.42, 0.2]],
    ortaduvar: [() => gardenWall(8, 6, false, true), [0.42, 0.16]],
    yuksekduvar: [() => gardenWall(13, 6), [0.42, 0.12]],
    duvarparcasi: [() => gardenWall(4, 5, true), [0.35, 0.14]],
    supurge: [() => broom(), [0.3, 0.05]],
    tava: [() => pan(), [0.4, 0.05]],
    oklava: [() => pin(), [0.3, 0.05]],
    cuval: [() => sack(), [0.3, 0.1]],
    sandik: [() => gunCrate(), [0.35, 0.3]],
    silah: [() => pistol(), [0.35, 0.1]],
    kiriktugla: [() => smashed(() => brick(), ['#d8643a', '#b9502d'], 1.9, 0, 52), [0.2, 0.18]],
    kiriksilah: [() => smashed(() => pistol(), ['#5d6875', '#8a5228'], 1.1, -4, 46), [0.15, 0.1]],
    kirikiksir: [() => smashed(() => bottle(), ['#c45be8', '#dff1fa'], 0.95, 0, 70), [0.15, 0.12]],
    harc: [() => mortar(), [0.45, 0.3]],
    yangin: [() => fire(), [0.12, 0.12]],
    buyuyenkule: [() => growing(), [0.5, 0.16]],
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
