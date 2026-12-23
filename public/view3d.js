// 3B görünüm (three.js). view2d.js ile aynı arayüzü sunar; tüm modeller basit şekillerden kurulur.
// Savaş alanı koordinatı (x, y aşağı) -> dünya (x - 300, GROUND - y).
import * as THREE from 'three';
import { CASTLE_LEFT, CASTLE_WIDTH, FENCE_LEFT, FENCE_WIDTH, GROUND, castleHeight, fenceHeight } from './layout.js';

const FRONT = 72; // yürüyenlerin ve atışların derinliği (kalelerin önü)
const SKY = 0x9fd4ee;
const GRASS = 0x6fae52;
const rad = (deg) => deg * Math.PI / 180;

// Şekiller ve renkler paylaşılır; boyut scale ile verilir
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  ball: new THREE.SphereGeometry(1, 14, 10),
  dome: new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2),
  tube: new THREE.CylinderGeometry(1, 1, 1, 14),
  robe: new THREE.CylinderGeometry(0.6, 1, 1, 12),
  cone: new THREE.ConeGeometry(1, 1, 14),
  gem: new THREE.OctahedronGeometry(1),
  rock: new THREE.IcosahedronGeometry(1),
  arc: new THREE.TorusGeometry(11, 0.9, 6, 14, Math.PI),
  wing: new THREE.BufferGeometry().setFromPoints(
    [[14, 0], [-10, 0], [16, 52], [-10, 0], [-34, 46], [16, 52]].map(([x, z]) => new THREE.Vector3(x, 0, z))),
};
GEO.wing.computeVertexNormals();
const materials = new Map();
function material(color, glow) {
  const key = `${color}${glow}`;
  if (!materials.has(key)) {
    materials.set(key, glow
      ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
  }
  return materials.get(key);
}
// Kısa yazım: şekil, renk, konum, boyut, dönüş (derece)
function m(geo, color, [x, y, z = 0], size, { rot = [0, 0, 0], glow = false } = {}) {
  const mesh = new THREE.Mesh(GEO[geo], material(color, glow));
  mesh.position.set(x, y, z);
  mesh.scale.set(...(Array.isArray(size) ? size : [size, size, size]));
  mesh.rotation.set(...rot.map(rad));
  mesh.castShadow = !glow;
  mesh.receiveShadow = !glow;
  return mesh;
}
function group(...children) {
  const g = new THREE.Group();
  g.add(...children);
  return g;
}
function pivot(name, [x, y, z = 0], ...children) {
  const g = group(...children);
  g.name = name;
  g.position.set(x, y, z);
  return g;
}

// ---- Figürler: ayaklar (0,0), yüz +x yönünde ----
const SKIN = '#f0c9a0';
const WOOD = '#6b4423';
const STEEL = '#dfe6ee';
const barrel = (x, y) => [
  m('tube', '#7a4a24', [x, y], [7, 16, 7]), m('tube', '#333', [x, y + 5], [7.3, 1.5, 7.3]), m('tube', '#333', [x, y - 5], [7.3, 1.5, 7.3]),
  m('ball', '#ff9a1f', [x + 3, y + 12], 2.5, { glow: true })];
const GEAR = {
  helmet: () => [m('dome', '#8b98a6', [0, 28], 6.6), m('cone', '#8b98a6', [0, 37], [1.2, 6, 1.2])],
  hood: () => [m('ball', '#3c5b34', [-1.6, 29.5], 6.3), m('cone', '#3c5b34', [-6, 34], [3, 8, 3], { rot: [0, 0, 60] })],
  hardHat: () => [m('dome', '#ffc928', [0, 29], 6.8), m('tube', '#ffc928', [2, 29], [8, 1, 7])],
  bow: () => [m('box', SKIN, [5, 19, 4], [11, 3, 3]), Object.assign(m('arc', WOOD, [9, 19, 4], 1, { rot: [0, 0, -90] })), m('box', '#ffffff', [9, 19, 4], [0.6, 22, 0.6])],
  sword: () => [m('box', SKIN, [7, 18, 5], [9, 3, 3]), m('box', STEEL, [15, 25, 5], [2.5, 20, 1.2], { rot: [0, 0, -35] }), m('box', WOOD, [10, 18, 5], [8, 2, 2.5], { rot: [0, 0, -35] })],
  hammer: () => [pivot('arm', [4, 19, 5], m('box', SKIN, [6, 2], [12, 3, 3]), m('box', WOOD, [12, 7], [2.5, 16, 2.5]), m('box', '#59636e', [13, 15], [13, 7, 7]))],
  wizard: () => [m('cone', '#4b3a9b', [0, 40], [7.5, 19, 7.5]), m('tube', '#4b3a9b', [0, 31.5], [10, 1.2, 10]), m('cone', '#eeeeee', [4, 20], [4, 11, 4], { rot: [180, 0, 0] }), m('tube', WOOD, [11, 19, 4], [1.2, 38, 1.2]), m('ball', '#ffe27a', [11, 41, 4], 4.5, { glow: true })],
  sack: () => [m('ball', '#a97a45', [-11, 20], [9, 10, 9]), m('ball', '#ffd54a', [-11, 29], 4)],
  barrel: () => barrel(10, 17),
};
const person = (color, gear) => group(
  m('box', '#33291f', [-3, 5, -2.5], [3.5, 10, 3.5]), m('box', '#33291f', [3, 5, 2.5], [3.5, 10, 3.5]),
  m('robe', color, [0, 16], [7, 14, 6]), m('ball', SKIN, [0, 28], 5.5),
  m('ball', '#222222', [5, 29, 2], 0.9), m('ball', '#222222', [5, 29, -2], 0.9),
  ...gear.flatMap((g) => GEAR[g]()));

function flipped(obj) { obj.scale.x = -1; return group(obj); }
function wings(color, y) {
  const left = m('wing', color, [0, 0], 1);
  const right = m('wing', color, [0, 0], [1, 1, -1]);
  return [pivot('wingL', [-4, y, 6], left), pivot('wingR', [-4, y, -6], right)];
}
function flame() {
  return group(m('cone', '#ff7a1a', [0, 16], [11, 34, 11], { glow: true }), m('cone', '#ffe05a', [0, 10, 5], [7, 21, 8], { glow: true }));
}

const FIGURES = {
  person: (o) => (o.flip ? flipped(person(o.color, o.gear)) : person(o.color, o.gear)),
  rider(o) {
    const man = person(o.color, ['helmet']);
    man.position.set(-2, 14, 0);
    const legs = [[-12, -5], [-9, 5], [11, -5], [14, 5]].map(([x, z]) => m('box', '#5a3820', [x, 7, z], [4, 15, 4]));
    return group(man, ...legs, m('ball', '#7a4e2d', [0, 19], [20, 8, 8]), m('box', '#7a4e2d', [18, 28], [8, 19, 7], { rot: [0, 0, -25] }),
      m('box', '#7a4e2d', [27, 36], [15, 7, 6], { rot: [0, 0, -20] }), m('box', '#3d2614', [13, 32], [3, 17, 3], { rot: [0, 0, -25] }),
      m('box', '#3d2614', [-21, 14], [3, 16, 3], { rot: [0, 0, -20] }), m('tube', '#d8c39c', [18, 32, 9], [1.2, 46, 1.2], { rot: [0, 0, -80] }), m('cone', STEEL, [43, 36.5, 9], [3, 9, 3], { rot: [0, 0, -80] }));
  },
  giant: () => group(
    m('tube', '#5c7a45', [-10, 12, -4], [7, 26, 7]), m('tube', '#5c7a45', [10, 12, 4], [7, 26, 7]), m('robe', '#7b5232', [0, 43], [23, 48, 18]),
    m('ball', '#86a867', [0, 78], 15), m('ball', '#ffffff', [12, 82, 6], 3.4), m('ball', '#ffffff', [12, 82, -6], 3.4), m('ball', '#111111', [15, 82, 6], 1.5), m('ball', '#111111', [15, 82, -6], 1.5),
    m('cone', '#e9dcc3', [-2, 94, 8], [3, 12, 3], { rot: [25, 0, 0] }), m('cone', '#e9dcc3', [-2, 94, -8], [3, 12, 3], { rot: [-25, 0, 0] }),
    pivot('arm', [14, 58, 14], m('tube', '#86a867', [10, -2], [5, 24, 5], { rot: [0, 0, 80] }), m('robe', '#5b3a1e', [29, 18], [9, 50, 9], { rot: [180, 0, 14] }))),
  dragon: () => group(
    m('ball', '#36a067', [0, 0], [36, 14, 14]), m('ball', '#f1d489', [3, -5], [28, 10, 11]), m('cone', '#2f8a57', [-52, 2], [9, 48, 9], { rot: [0, 0, 95] }),
    m('tube', '#36a067', [36, 12], [7, 28, 7], { rot: [0, 0, -45] }), m('ball', '#36a067', [50, 21], [13, 9, 9]), m('box', '#36a067', [65, 18], [20, 8, 10]),
    m('cone', '#f1d489', [40, 31, 5], [2.5, 14, 2.5], { rot: [0, 0, 50] }), m('cone', '#f1d489', [40, 31, -5], [2.5, 14, 2.5], { rot: [0, 0, 50] }),
    m('ball', '#ffd400', [56, 26, 7], 2.6, { glow: true }), m('ball', '#ffd400', [56, 26, -7], 2.6, { glow: true }), ...wings('#1f6b43', 9)),
  phoenix: () => group(
    m('ball', '#ff6a1f', [0, 0], [20, 9, 9], { glow: true }), m('ball', '#ffb52e', [20, 8], 8, { glow: true }), m('cone', '#7a3b10', [31, 8], [3, 9, 3], { rot: [0, 0, -90] }),
    m('cone', '#ff8a1f', [-34, -8, 5], [5, 40, 5], { rot: [0, 0, 110], glow: true }), m('cone', '#ffb52e', [-32, -14, -4], [4, 36, 4], { rot: [0, 0, 125], glow: true }), ...wings('#ffb52e', 4)),
  flame,
  star: (o) => m('gem', o.color, [0, 0], [4.5, 7, 4.5], { glow: true }),
  dot: (o) => m('rock', o.color, [0, 0], o.r, { glow: true }),
  arrow: () => group(m('tube', WOOD, [-2, 0], [0.9, 24, 0.9], { rot: [0, 0, 90] }), m('cone', STEEL, [12, 0], [3, 8, 3], { rot: [0, 0, -90] }), m('box', '#ffffff', [-13, 0], [6, 5, 0.6]), m('box', '#ffffff', [-13, 0], [6, 0.6, 5])),
  spear: () => group(m('tube', '#8a6236', [-3, 0], [1.3, 38, 1.3], { rot: [0, 0, 90] }), m('cone', STEEL, [21, 0], [3.5, 12, 3.5], { rot: [0, 0, -90] })),
  boulder: () => m('rock', '#7a828b', [0, 0], 10),
  torch() {
    const fire = flame();
    fire.scale.setScalar(0.5);
    fire.position.set(6, 0, 0);
    return group(m('tube', WOOD, [-4, 0], [2, 16, 2], { rot: [0, 0, 90] }), fire);
  },
  barrel: () => group(...barrel(9, 17)),
  blast: () => group(m('ball', '#ffb02e', [0, 0], 40, { glow: true }), m('ball', '#fff3b0', [0, 0, 22], 24, { glow: true })),
  catapult() {
    const wheels = [-20, 20].flatMap((x) => [-15, 15].map((z) => m('tube', '#5b3a1e', [x, 8, z], [9, 4, 9], { rot: [90, 0, 0] })));
    const frame = [-11, 11].flatMap((z) => [m('box', '#7a5230', [0, 10, z], [60, 5, 5]), m('box', '#7a5230', [-10, 22, z], [5, 32, 5], { rot: [0, 0, -38] }), m('box', '#7a5230', [10, 22, z], [5, 32, 5], { rot: [0, 0, 38] })]);
    const load = m('rock', '#7a828b', [-39, 12], 9);
    load.name = 'load';
    return group(...wheels, ...frame, m('tube', '#3d2614', [0, 33], [2.5, 28, 2.5], { rot: [90, 0, 0] }),
      pivot('arm', [0, 33], m('box', '#5b3a1e', [-12, -1], [54, 5, 5], { rot: [0, 0, -9] }), m('tube', '#3d2614', [-39, 4], [9, 4, 9]), load));
  },
  // İskele ve vinç place(0, 0) ile konur; içerideki y değerleri savaş alanı koordinatıdır
  scaffold({ top }) {
    const h = GROUND - top;
    const parts = [26, 58, 122, 154].map((x) => m('box', '#b07b3e', [x, -(GROUND - h / 2)], [3.5, h, 3.5]));
    for (let y = GROUND - 28; y > top; y -= 28) parts.push(m('box', '#c9924e', [90, -y, -4], [136, 2.5, 12]));
    return group(...parts);
  },
  crane({ top }) {
    const h = GROUND - top + 62;
    return group(m('box', '#e0a21b', [180, -(GROUND - h / 2)], [8, h, 8]), m('box', '#e0a21b', [140, -(top - 58)], [112, 6, 6]), m('box', '#59636e', [194, -(top - 52)], [14, 14, 12]));
  },
  block: () => group(m('tube', '#444444', [0, 36], [0.7, 48, 0.7]), m('box', '#c9d3dd', [0, 3], [30, 18, 20])),
  brick: () => m('box', '#b5533c', [0, 0], [18, 11, 40]),
  gem: (o) => m('gem', o.color, [0, 0], [7, 10, 7]),
  orb: (o) => group(m('ball', o.color, [0, 0], 12, { glow: true }), m('ball', '#ffffff', [0, 0, 8], 7, { glow: true })),
  cloud: () => group(...[[-42, 0, 24], [-12, 12, 30], [26, 6, 28], [52, -4, 20]].map(([x, y, r]) => m('ball', '#3a2e55', [x, y, -40], r))),
  bolt: () => group(m('box', '#ffe27a', [-3, -17], [7, 38, 4], { rot: [0, 0, -20], glow: true }), m('box', '#ffe27a', [4, -34], [20, 6, 4], { glow: true }), m('box', '#ffe27a', [-2, -52], [6, 40, 4], { rot: [0, 0, -24], glow: true })),
};

// ---- Kale, sur, çevre. Kalenin yerel y=0 noktası üst hizasıdır, gövde aşağı uzanır. ----
function buildCastle(wall, dark, flagColor, guardX) {
  const parts = [];
  for (const z of [-38, 38]) {
    for (const x of [-46, 46]) {
      parts.push(m('tube', wall, [x, -120, z], [15, 240, 15]), m('tube', dark, [x, -3, z], [17, 6, 17]), m('cone', flagColor, [x, 19, z], [19, 38, 19]));
    }
    parts.push(m('box', dark, [0, -132, z], [92, 240, 12]));
    for (let x = -26; x <= 26; x += 13) if (z < 0 || Math.abs(x - guardX) > 9) parts.push(m('box', dark, [x, -8, z], [7, 8, 12]));
  }
  for (const x of [-46, 46]) parts.push(m('box', dark, [x, -132, 0], [12, 240, 76]));
  parts.push(m('box', wall, [0, -100, -4], [44, 240, 40]), m('box', dark, [0, 21, -4], [50, 5, 46]), m('box', '#caa56a', [0, -14, 0], [80, 3, 70]));
  for (let y = -34; y > -220; y -= 38) {
    for (const x of [-18, 0, 18]) parts.push(m('box', '#27303f', [x, y, 44.2], [8, 14, 1]), m('tube', '#27303f', [x, y + 7, 44.2], [4, 1, 4], { rot: [90, 0, 0] }));
    for (const x of [-46, 46]) parts.push(m('box', '#27303f', [x, y - 8, 53], [4, 13, 1]));
  }
  for (const x of [-10, 10]) parts.push(m('box', '#ffd97a', [x, 8, 16.4], [7, 11, 1], { glow: true }));
  const flag = pivot('flag', [0, 52, -4], m('box', flagColor, [14, 0], [28, 15, 1.2]));
  parts.push(m('tube', '#5b4630', [0, 41, -4], [1.4, 40, 1.4]), flag);
  const guard = person(flagColor, ['helmet']);
  guard.add(m('tube', WOOD, [9, 21, 4], [0.9, 42, 0.9]));
  if (guardX < 0) guard.scale.x = -1;
  guard.position.set(guardX, -12, 38);
  const rise = group(...parts, guard);
  return { root: group(rise), rise, guard, flag };
}

function brickTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d');
  c.fillStyle = '#e3c9ae';
  c.fillRect(0, 0, 64, 64);
  c.fillStyle = '#b5533c';
  for (let row = 0; row < 4; row++) for (let i = -1; i < 3; i++) c.fillRect(i * 32 + (row % 2) * 16 + 1, row * 16 + 1, 29, 13);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 8);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function buildLand(scene) {
  const ground = new THREE.Mesh(new THREE.CircleGeometry(2600, 48), new THREE.MeshLambertMaterial({ color: GRASS }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const path = m('box', '#cdb283', [0, 0.2, FRONT], [420, 1, 44]);
  path.castShadow = false;
  scene.add(path);
  for (const [x, z, r, h] of [[-520, -620, 330, 150], [40, -820, 460, 190], [560, -640, 340, 130]]) scene.add(m('ball', '#5f9c4c', [x, -10, z], [r, h, 200]));
  // Sabit dizilişli ağaç ve kayalar
  for (let i = 0; i < 26; i++) {
    const x = ((i * 137) % 1100) - 550;
    const z = -130 - ((i * 89) % 330);
    const s = 0.8 + ((i * 31) % 10) / 14;
    const tree = group(m('tube', WOOD, [0, 9], [4, 20, 4]), m('cone', '#3f7f45', [0, 36], [20, 42, 20]), m('cone', '#4c9151', [0, 56], [14, 32, 14]));
    tree.position.set(x, 0, z);
    tree.scale.setScalar(s);
    scene.add(tree);
  }
  for (const [x, z, r] of [[-70, 130, 7], [60, 122, 5], [150, -60, 10], [-30, -80, 9]]) scene.add(m('rock', '#9aa19b', [x, r * 0.4, z], r));
  const clouds = [[-300, 330, -500, 1.5], [120, 390, -600, 2], [420, 300, -480, 1.3]].map(([x, y, z, s]) => {
    const c = group(...[[-30, 0, 20], [0, 8, 28], [32, 0, 21]].map(([cx, cy, r]) => m('ball', '#ffffff', [cx, cy], [r, r * 0.7, r], { glow: true })));
    c.position.set(x, y, z);
    c.scale.setScalar(s);
    scene.add(c);
    return c;
  });
  return clouds;
}

export function createView(el) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  const labels = document.createElement('div');
  labels.className = 'labels';
  labels.setAttribute('aria-hidden', 'true');
  el.replaceChildren(renderer.domElement, labels);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 1500, 3000);
  scene.add(new THREE.HemisphereLight(0xe8f6ff, 0x6d8a55, 2));
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.6);
  sun.position.set(-260, 480, 380);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -400, right: 400, top: 380, bottom: -250, near: 50, far: 1300 });
  sun.shadow.normalBias = 1;
  scene.add(sun);
  const clouds = buildLand(scene);

  const centre = CASTLE_LEFT + CASTLE_WIDTH / 2 - 300;
  const sides = {
    me: buildCastle('#c3d2e2', '#8fa3b8', '#2563a8', 20),
    foe: buildCastle('#e5c4a0', '#bd946c', '#b83a3a', -20),
  };
  const brick = new THREE.MeshLambertMaterial({ map: brickTexture() });
  for (const [name, dir] of [['me', 1], ['foe', -1]]) {
    const side = sides[name];
    side.root.position.x = centre * dir;
    const body = new THREE.Mesh(GEO.box, brick);
    body.scale.set(FENCE_WIDTH, 240, 110);
    body.position.y = -120;
    body.castShadow = body.receiveShadow = true;
    side.fence = group(body, ...[-46, -23, 0, 23, 46].map((z) => m('box', '#e9dcc3', [0, 3, z], [FENCE_WIDTH + 4, 8, 13])));
    side.fence.position.x = (FENCE_LEFT + FENCE_WIDTH / 2 - 300) * dir;
    side.goal = null;
    scene.add(side.root, side.fence);
  }

  // Kale ve surun önünde, yerde duran sayılar: { el, x (dünya) }
  const values = {};
  for (const [name, dir] of [['me', 1], ['foe', -1]]) {
    values[name] = [centre * dir, sides[name].fence.position.x].map((x) => {
      const span = document.createElement('span');
      span.className = name;
      labels.append(span);
      return { el: span, x };
    });
  }
  const point = new THREE.Vector3();
  const toScreen = (x, y, z) => {
    point.set(x, y, z).project(camera);
    return { x: (point.x + 1) / 2 * el.clientWidth, y: (1 - point.y) / 2 * el.clientHeight };
  };

  const camera = new THREE.PerspectiveCamera(28, 1, 10, 5000);
  const target = new THREE.Vector3();
  let distance = 1;
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = el;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Hem genişlik hem yükseklik sığsın; zemin alt kenara yakın dursun
    const tan = Math.tan(rad(camera.fov / 2));
    distance = Math.max(310 / (tan * camera.aspect), 172 / tan) + 60;
    target.set(0, distance * tan - 100, 0);
    scene.fog.near = distance + 500; // sis yalnızca ufku yumuşatır
    scene.fog.far = distance + 2400;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(el);
  resize();

  let layers = 0;
  let last = 0;
  let raf;
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const gap = now - last;
    if (!el.clientWidth || (!layers && gap < 30)) return; // gizliyken çizme, boştayken pil için 30 kare
    last = now;
    const t = now / 1000;
    const ease = 1 - Math.exp(-Math.min(gap, 100) / 220);
    for (const s of [sides.me, sides.foe]) {
      if (s.goal) {
        s.rise.position.y += (s.goal.castle - s.rise.position.y) * ease;
        s.fence.position.y += (s.goal.fence - s.fence.position.y) * ease;
      }
      s.flag.rotation.y = Math.sin(t * 3 + s.root.position.x) * 0.35;
    }
    for (const c of clouds) c.position.x = c.position.x > 900 ? -900 : c.position.x + gap * 0.006;
    camera.position.set(Math.sin(t * 0.25) * distance * 0.07, target.y + distance * 0.27, distance * 0.96);
    camera.lookAt(target);
    renderer.render(scene, camera);
    for (const v of [...values.me, ...values.foe]) {
      const p = toScreen(v.x, 0, FRONT + 40);
      p.y = Math.min(p.y, el.clientHeight - 40); // kartların altında kalmasın
      v.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
    }
  };
  raf = requestAnimationFrame(loop);

  return {
    update(me, foe) {
      for (const [name, s] of [['me', me], ['foe', foe]]) {
        const side = sides[name];
        values[name][0].el.textContent = s.castle;
        values[name][1].el.textContent = s.fence;
        const first = !side.goal;
        // Yıkılan kalenin çatıları ve bayrağı da yere gömülsün
        side.goal = { castle: s.castle > 0 ? castleHeight(s.castle) : -90, fence: fenceHeight(s.fence) };
        if (first) {
          side.rise.position.y = side.goal.castle;
          side.fence.position.y = side.goal.fence;
        }
      }
    },
    castlePoint(side) { // kalenin üstünün ekrandaki yeri
      const p = toScreen(sides[side].root.position.x, Math.max(0, sides[side].rise.position.y), 0);
      const box = el.getBoundingClientRect();
      return { x: box.left + p.x, y: box.top + p.y };
    },
    shake(side, dx) { sides[side].rise.position.x = dx; },
    guard(side, visible) { sides[side].guard.visible = visible; },
    addLayer(mirrored) {
      const root = new THREE.Group();
      if (mirrored) root.scale.x = -1;
      scene.add(root);
      layers++;
      const items = new Set();
      const drop = (item) => {
        if (!items.delete(item)) return;
        root.remove(item.obj);
        item.faded.forEach((mat) => mat.dispose());
      };
      return {
        remove() {
          [...items].forEach(drop);
          scene.remove(root);
          layers--;
        },
        add(kind, opts) {
          const obj = group(FIGURES[kind](opts));
          obj.visible = false;
          root.add(obj);
          const item = { obj, faded: [] };
          items.add(item);
          const part = (name) => obj.getObjectByName(name);
          return {
            place(x, y, rot, sx, sy, z = 0) {
              obj.visible = true;
              obj.position.set(x - 300, GROUND - y, FRONT + z);
              obj.rotation.z = -rad(rot);
              obj.scale.set(sx || 0.001, sy || 0.001, Math.abs(sx) || 0.001);
            },
            opacity(v) {
              // Ortak renkleri bozmamak için saydamlaşan figür kendi kopyasını kullanır
              if (v >= 1 && !item.faded.length) return;
              if (!item.faded.length) {
                obj.traverse((o) => {
                  if (!o.isMesh) return;
                  o.material = o.material.clone();
                  o.material.transparent = true;
                  item.faded.push(o.material);
                });
              }
              for (const mat of item.faded) mat.opacity = Math.max(0, v);
            },
            arm(deg) { part('arm').rotation.z = -rad(deg); },
            flap(k) {
              part('wingL').rotation.x = -k * 0.9;
              part('wingR').rotation.x = k * 0.9;
            },
            load(visible) { part('load').visible = visible; },
            remove: () => drop(item),
          };
        },
      };
    },
    destroy() {
      cancelAnimationFrame(raf);
      observer.disconnect();
      renderer.dispose();
      renderer.forceContextLoss();
      el.replaceChildren();
    },
  };
}
