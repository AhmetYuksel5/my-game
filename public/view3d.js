// 3B görünüm (three.js). view2d.js ile aynı arayüzü sunar; tüm modeller basit şekillerden kurulur.
// Savaş alanı koordinatı (x, y aşağı) -> dünya (x - 300, GROUND - y).
import * as THREE from 'three';
import { CASTLE_LEFT, CASTLE_WIDTH, FENCE_LEFT, FENCE_WIDTH, GROUND, castleHeight, fenceHeight } from './layout.js';

const FRONT = 72; // yürüyenlerin ve atışların derinliği (kalelerin önü)
const rad = (deg) => deg * Math.PI / 180;

// Tema bu değişkenlerle bütün modellere yansır (createView ayarlar)
let theme;
let geo;
const materials = new Map();
const textures = new Map();
const isRoach = () => theme.kind === 'roach' || theme.kind === 'roach3d';

// Şekiller paylaşılır; boyut scale ile verilir. low: köşeli, voxel: küp küp
function shapes(kind) {
  const n = { smooth: 14, low: 7, voxel: 4 }[kind];
  const turn = kind === 'voxel' ? Math.PI / 4 : 0; // dört köşeli koni ve silindir öne düz baksın
  const wide = kind === 'voxel' ? Math.SQRT2 : 1;
  const tube = (top, bottom) => new THREE.CylinderGeometry(top * wide, bottom * wide, 1, n, 1, false, turn);
  const wing = new THREE.BufferGeometry().setFromPoints(
    [[14, 0], [-10, 0], [16, 52], [-10, 0], [-34, 46], [16, 52]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  wing.computeVertexNormals();
  return {
    box: new THREE.BoxGeometry(1, 1, 1),
    ball: kind === 'voxel' ? new THREE.BoxGeometry(1.7, 1.7, 1.7) : new THREE.SphereGeometry(1, n, kind === 'low' ? 5 : 10),
    dome: kind === 'voxel' ? new THREE.BoxGeometry(1.8, 0.9, 1.8).translate(0, 0.45, 0) : new THREE.SphereGeometry(1, n, kind === 'low' ? 3 : 7, 0, Math.PI * 2, 0, Math.PI / 2),
    tube: tube(1, 1),
    robe: tube(0.6, 1),
    cone: new THREE.ConeGeometry(wide, 1, n, 1, false, turn),
    gem: new THREE.OctahedronGeometry(1),
    rock: kind === 'voxel' ? new THREE.BoxGeometry(1.6, 1.6, 1.6) : new THREE.IcosahedronGeometry(1),
    arc: new THREE.TorusGeometry(11, 0.9, 5, kind === 'smooth' ? 14 : 6, Math.PI),
    wing,
  };
}

// Prosedürel 3B dokular (Hamamcan+ için: tozlu ten, kitin göğüs, kamuflaj, deli gömleği, parlak kanat)
function proceduralTexture(name) {
  if (textures.has(name)) return textures.get(name);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d');
  const rng = (seed) => {
    let s = seed;
    return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  };
  if (name === 'skin') {
    const g = c.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#c68a60');
    g.addColorStop(0.65, '#cfa079');
    g.addColorStop(1, '#7c553b');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    const r = rng(42);
    for (let i = 0; i < 160; i++) {
      c.fillStyle = r() > 0.45 ? 'rgba(92,46,24,0.34)' : 'rgba(240,210,178,0.22)';
      c.beginPath();
      c.arc(r() * 128, r() * 110, 0.8 + r() * 2.2, 0, Math.PI * 2);
      c.fill();
    }
    // Alt yarıda seyrek kirli sakal kılları
    c.strokeStyle = 'rgba(42,22,12,0.58)';
    c.lineWidth = 1;
    for (let i = 0; i < 140; i++) {
      const x = r() * 128;
      const y = 76 + r() * 48;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (r() - 0.5) * 3, y + 3 + r() * 4);
      c.stroke();
    }
  } else if (name === 'chitin') {
    c.fillStyle = '#c99c6e';
    c.fillRect(0, 0, 128, 128);
    for (let row = 0; row < 4; row++) {
      const y = 4 + row * 31;
      for (const x of [6, 66]) {
        const g = c.createLinearGradient(x, y, x, y + 26);
        g.addColorStop(0, '#dec09a');
        g.addColorStop(1, '#a97a4f');
        c.fillStyle = g;
        c.fillRect(x, y, 56, 26);
        c.strokeStyle = '#5e3921';
        c.lineWidth = 2.5;
        c.strokeRect(x, y, 56, 26);
      }
    }
    const r = rng(109);
    for (let i = 0; i < 110; i++) {
      c.fillStyle = 'rgba(72,42,22,0.38)';
      c.beginPath();
      c.arc(r() * 128, r() * 128, 1 + r() * 3, 0, Math.PI * 2);
      c.fill();
    }
  } else if (name === 'camo') {
    c.fillStyle = '#6f7748';
    c.fillRect(0, 0, 128, 128);
    const r = rng(77);
    const palette = ['#444e2a', '#8c8958', '#333a1e', '#5e4c33', '#7f8652'];
    for (let i = 0; i < 75; i++) {
      c.fillStyle = palette[i % palette.length];
      c.beginPath();
      c.ellipse(r() * 128, r() * 128, 6 + r() * 18, 4 + r() * 12, r() * Math.PI, 0, Math.PI * 2);
      c.fill();
    }
  } else if (name === 'straitjacket') {
    c.fillStyle = '#efe6d1';
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#dfd2b8';
    for (let y = 0; y < 128; y += 8) c.fillRect(0, y, 128, 2);
    c.fillStyle = '#a6875c';
    for (const y of [28, 68, 102]) {
      c.fillRect(0, y, 128, 10);
      c.strokeStyle = '#5e4629';
      c.lineWidth = 1.5;
      c.strokeRect(0, y, 128, 10);
    }
  } else if (name === 'carapace') {
    const g = c.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#8f3412');
    g.addColorStop(0.5, '#c4521c');
    g.addColorStop(1, '#d96e26');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    c.strokeStyle = 'rgba(72,22,8,0.38)';
    c.lineWidth = 2;
    for (let x = 12; x < 128; x += 18) {
      c.beginPath();
      c.moveTo(x, 0);
      c.quadraticCurveTo(x + 6, 64, x - 4, 128);
      c.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  textures.set(name, tex);
  return tex;
}

function material(color, look, texName = '') {
  const key = `${color}|${look}|${texName}`;
  if (!materials.has(key)) {
    const { solid } = theme;
    const common = { color, side: THREE.DoubleSide };
    const flatShading = solid.geo !== 'smooth';
    if (look === 'glow') {
      materials.set(key, new THREE.MeshBasicMaterial({ color }));
    } else if (look === 'line') {
      materials.set(key, new THREE.MeshBasicMaterial({ color, side: THREE.BackSide }));
    } else if (solid.pbr) {
      const map = texName ? proceduralTexture(texName) : null;
      const roughness = look === 'gloss' ? 0.24 : look === 'metal' ? 0.26 : look === 'dull' ? 0.94 : 0.82;
      const metalness = look === 'metal' ? 0.72 : look === 'gloss' ? 0.08 : 0.02;
      materials.set(key, new THREE.MeshStandardMaterial({ ...common, map, roughness, metalness }));
    } else {
      materials.set(key, solid.shine && look !== 'dull'
        ? new THREE.MeshPhongMaterial({ ...common, flatShading, shininess: solid.shine, specular: 0x999999 })
        : new THREE.MeshLambertMaterial({ ...common, flatShading }));
    }
  }
  return materials.get(key);
}

// Kontur: aynı şeklin biraz büyüğü, yalnızca arka yüzüyle çizilir. Neonda gövde koyu, kontur renklidir.
function outline(mesh, color) {
  const { solid, style } = theme;
  if (solid.pbr) return;
  const width = solid.neon ? 2 : style.line > 1 ? style.line * 0.55 : 0;
  if (!width) return;
  const line = new THREE.Mesh(mesh.geometry, material(solid.neon ? color : style.ink, 'line'));
  const { x, y, z } = mesh.scale;
  const half = mesh.geometry === geo.box ? 2 : 1; // kutunun boyu 1, diğerlerinin yarıçapı 1
  line.scale.set(1 + half * width / x, 1 + 2 * width / y, 1 + half * width / z);
  mesh.add(line);
}

// Kısa yazım: şekil, renk, konum, boyut, dönüş (derece)
function m(shape, color, [x, y, z = 0], size, { rot = [0, 0, 0], glow = false, line = true, dull = false, look = '', tex = '' } = {}) {
  const dark = theme.solid.neon && !glow && shape !== 'wing' && shape !== 'arc';
  const matLook = glow ? 'glow' : look || (dull ? 'dull' : 'solid');
  const mesh = new THREE.Mesh(geo[shape], material(dark ? theme.solid.neon : color, matLook, tex));
  mesh.position.set(x, y, z);
  mesh.scale.set(...(Array.isArray(size) ? size : [size, size, size]));
  mesh.rotation.set(...rot.map(rad));
  mesh.castShadow = !glow;
  mesh.receiveShadow = !glow;
  if (!glow && line && shape !== 'wing' && shape !== 'arc') outline(mesh, color);
  return mesh;
}
function group(...children) {
  const g = new THREE.Group();
  if (children.length) g.add(...children);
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
const WOOD = '#7a4e2d';
const STEEL = '#dfe6ee';
const ROACH = '#cf9166';
const LIMB = '#a9603a';
const WINGS = '#c9581f';
const COPPER = '#dd8f45';
// Terlik: taban ve bant
const slipper = (x, y, z, turn = 0, size = 1, color = '#ffd23f') => {
  const g = group(m('ball', '#4f7fd6', [0, 0], [10, 2, 4.6]), m('dome', color, [4, 0.5], [5.4, 5, 5]));
  g.position.set(x, y, z);
  g.rotation.z = rad(turn);
  g.scale.setScalar(size);
  return g;
};
const bulb = () => group(m('ball', '#ffe45c', [0, 2], 7, { glow: true }), m('tube', '#9aa3ad', [0, -6], [3, 6, 3], { look: 'metal' }));
const barrel = (x, y) => (isRoach() ? [
  m('tube', '#5fa8e6', [x, y], [6.5, 15, 6.5], { look: 'gloss' }), m('tube', '#ffffff', [x, y], [6.8, 3, 6.8]), m('ball', '#ff9a1f', [x + 3, y + 13], 2.5, { glow: true })] : [
  m('tube', '#7a4a24', [x, y], [7, 16, 7]), m('tube', '#333', [x, y + 5], [7.3, 1.5, 7.3]), m('tube', '#333', [x, y - 5], [7.3, 1.5, 7.3]),
  m('ball', '#ff9a1f', [x + 3, y + 12], 2.5, { glow: true })]);
const hat = (choices) => () => choices[theme.kind]();
const GEAR = {
  helmet: hat({
    knight: () => [m('dome', '#9aa6b4', [0, 28], 6.8), m('box', '#c73a3a', [-2, 37], [8, 4, 2.5])],
    ottoman: () => [m('cone', '#2aa3a8', [0, 36], [6.8, 15, 6.8]), m('ball', '#f2c230', [0, 44], 1.4)],
    ant: () => [m('dome', '#c3ccd6', [1, 31], 9.6)],
    roach: () => [m('tube', '#7d8553', [0, 42], [7.6, 9, 7.6]), m('box', '#636c40', [5, 38, 5], [15, 1.4, 13], { rot: [0, -45, 0] })], // asker kepi
    roach3d: () => [],
  }),
  hood: hat({
    knight: () => [m('ball', '#3f7a45', [-1.6, 29.5], 6.3), m('cone', '#3f7a45', [-6, 34], [3, 8, 3], { rot: [0, 0, 60] })],
    ottoman: () => [m('ball', '#f7f4ea', [0, 32], [7.4, 4, 7.4]), m('dome', '#1f8a5f', [0, 34], [4.4, 5, 4.4])],
    ant: () => [m('dome', '#6cc04a', [1, 31], [10, 8, 10]), m('cone', '#6cc04a', [-8, 36], [2.4, 8, 2.4], { rot: [0, 0, 50] })],
    roach: () => [],
    roach3d: () => [],
  }),
  hardHat: hat({
    knight: () => [m('dome', '#ffc928', [0, 29], 6.8), m('tube', '#ffc928', [2, 29], [8, 1, 7])],
    ottoman: () => [m('tube', '#d1432f', [0, 37], [4.6, 8, 4.6]), m('tube', '#f7f4ea', [0, 32.5], [6.8, 3.4, 6.8])],
    ant: () => [m('dome', '#ffc928', [1, 31], 9.8), m('tube', '#ffc928', [3, 31], [11, 1, 10])],
    roach: () => [m('dome', '#ffc928', [0, 38], [8.6, 9, 8.6]), m('tube', '#ffc928', [0, 38.4], [10.5, 1.4, 10.5])],
    roach3d: () => [],
  }),
  bow: () => (isRoach() ? [m('box', ROACH, [6, 21, 4], [9, 2.6, 2.6], { rot: [0, 0, 35] }), slipper(13, 27, 4, 50)] : [m('box', SKIN, [5, 19, 4], [11, 3, 3]), Object.assign(m('arc', WOOD, [9, 19, 4], 1, { rot: [0, 0, -90] })), m('box', '#ffffff', [9, 19, 4], [0.6, 22, 0.6])]),
  sword: () => (isRoach() ? [m('box', ROACH, [7, 18, 5], [9, 2.6, 2.6]), slipper(14, 24, 5, 65)] : [m('box', SKIN, [7, 18, 5], [9, 3, 3]), m('box', STEEL, [15, 25, 5], [2.5, 20, 1.2], { rot: [0, 0, -35] }), m('box', WOOD, [10, 18, 5], [8, 2, 2.5], { rot: [0, 0, -35] })]),
  hammer: () => [pivot('arm', [4, 19, 5], m('box', isRoach() ? LIMB : SKIN, [6, 2], [12, 2.6, 2.6]), m('box', WOOD, [12, 7], [2.5, 16, 2.5]), m('box', '#59636e', [13, 15], [13, 7, 7], { look: 'metal' }))],
  wizard: () => (theme.kind === 'roach3d' ? [
    m('tube', '#9aa4b0', [13.5, 21, 4.5], [0.8, 42, 0.8], { look: 'metal' }),
    m('box', '#72d4f0', [9.5, 35.5, 4.5], [5.8, 9.5, 2.8], { look: 'gloss' }),
  ] : [
    ...(theme.kind === 'roach' ? [m('tube', '#ffffff', [0, 38.5], [8.4, 2.4, 8.4]), m('ball', '#dfe8ef', [5.6, 41, 5.6], 3), m('robe', '#ffffff', [-0.6, 14], [8.6, 16, 7.4])] : theme.kind === 'ant'
      ? [m('cone', '#5fae3a', [1, 44], [9, 20, 9]), m('tube', '#5fae3a', [1, 34], [12, 1.4, 12])]
      : [m('cone', theme.kind === 'ottoman' ? '#2453b8' : '#5b3fb0', [0, 40], [7.5, 19, 7.5]), m('tube', theme.kind === 'ottoman' ? '#d1432f' : '#5b3fb0', [0, 31.5], [10, 1.2, 10]), m('cone', '#eeeeee', [4, 20], [4, 11, 4], { rot: [180, 0, 0] })]),
    ...(theme.kind === 'roach'
      ? [m('tube', '#8a94a0', [13, 21, 4], [0.9, 42, 0.9]), m('box', '#7fd3f0', [9, 36, 4], [6, 10, 3])]
      : [m('tube', WOOD, [11, 19, 4], [1.2, 38, 1.2]), m('ball', '#ffe27a', [11, 41, 4], 4.5, { glow: true })])]),
  launcher: () => [m('tube', '#556330', [1, 21, 8], [3.8, 35, 3.8], { rot: [0, 0, 90] }), m('tube', '#3e4923', [19, 21, 8], [5.6, 4.4, 5.6], { rot: [0, 0, 90] })],
  diva: () => (theme.kind === 'roach3d' ? [] : [m('cone', '#f2c230', [0, 46], [6, 10, 6]), m('tube', '#f2c230', [0, 41.5], [6.6, 3, 6.6]), ...[0, 60, 120, 180, 240, 300].map((a) => m('ball', '#ff9fcb', [Math.cos(rad(a)) * 7, 18, Math.sin(rad(a)) * 7], 3.6)), ...[8, 2].map((z) => m('box', '#3a1460', [9 - z / 3, 33, z + 3], [5, 5, 5], { rot: [0, -45, 0], line: false }))]),
  sack: () => [m('ball', '#a97a45', [-11, 20], [9, 10, 9]), m('ball', '#ffd54a', [-11, 29], 4)],
  barrel: () => barrel(10, 17),
};
const eyes = (x, y, z, size) => [z, -z].flatMap((side) => [m('ball', '#ffffff', [x, y, side], size), m('ball', '#111111', [x + size * 0.8, y, side], size * 0.5, { line: false })]);
// Böceklerin gözleri görünsün diye başları oyuncuya döner
const facing = (obj, deg = 45) => {
  obj.rotation.y = -rad(deg);
  return group(obj);
};

// Hamamcan+ (roach3d): karakter rehberine birebir uyumlu 3B kafa ve kostüm parçaları
function roach3dHead({ diva = false, cap = false, mirror = false, hardHat = false, helmetRed = false, commander = false, bulbHat = false } = {}) {
  const skinTint = commander ? '#a97e62' : '#ffffff';
  const parts = [
    m('ball', skinTint, [0.4, 25.6, 0], [9.4, 7.6, 10.6], { tex: 'skin' }),
    m('ball', skinTint, [-0.4, 33.0, 0], [7.5, 7.8, 7.8], { tex: 'skin' }),
    ...(diva ? [] : [m('ball', '#4f301e', [2.8, 20.6, 0], [6.8, 3.2, 8.0], { line: false })]),
    ...[1, -1].flatMap((side) => [
      // Göz altı torbası, parlak göz küresi, göz kapağı, zeytin-ela iris, göz bebeği, ışık parıltısı
      m('ball', '#6e3a28', [5.6, 31.6, side * 5.2], [4.9, 4.6, 4.9], { line: false }),
      m('ball', '#faf7ee', [6.2, 32.8, side * 5.3], 4.6, { look: 'gloss', line: false }),
      m('dome', diva ? '#9b4dca' : commander ? '#7c4c30' : '#a96c48', [6.1, 33.4, side * 5.3], [4.85, 4.7, 4.85], { rot: [0, 0, diva ? -14 : commander ? -30 : -22], look: diva ? 'gloss' : 'solid', line: false }),
      m('ball', '#7f8344', [9.8, 32.6, side * 5.1], [1.9, 2.2, 2.2], { look: 'gloss', line: false }),
      m('ball', '#140f0b', [10.7, 32.6, side * 5.1], [1.1, 1.25, 1.25], { look: 'gloss', line: false }),
      m('ball', '#ffffff', [11.1, 33.6, side * 5.5], 0.55, { glow: true }),
      m('box', '#201008', [7.8, commander ? 37.4 : 38.2, side * 5.0], [2.4, commander ? 2.0 : 1.3, 4.8], { rot: [side * (commander ? 22 : -8), 0, 12], line: false }),
      // Sarkan parlak kızıl-turuncu kanat kabuğu
      m('ball', '#ffffff', [-2.8, 27.2, side * 9.8], [5.4, 12.6, 2.5], { rot: [side * 12, 0, -6], look: 'gloss', tex: 'carapace' }),
      // İki ayrık kare üst ön diş ve alt dişler
      ...(commander ? [] : [
        m('box', '#f5ebd0', [10.4, 24.4, side * 2.9], [1.4, 2.6, 2.2], { look: 'gloss', line: false }),
        m('box', '#ebe0c2', [9.6, 21.8, side * 1.4], [1.1, 1.4, 1.5], { line: false }),
      ]),
      // Uzun kıvrık eklemli antenler
      m('tube', '#7d3017', [1.2, 44.5, side * 3.4], [0.55, 13, 0.55], { rot: [side * 22, 0, -10], line: false }),
      m('tube', '#8f3a1c', [2.8, 52.5, side * 9.6], [0.4, 11, 0.4], { rot: [side * 58, 0, -18], line: false }),
    ]),
    m('ball', '#3a110e', [8.0, 23.4, 0], [3.6, commander ? 2.0 : 3.4, 6.8], { line: false }),
    m('ball', skinTint, [7.5, 20.6, 0], [3.4, 1.6, 6.5], { tex: 'skin', line: false }),
  ];
  if (commander) {
    // Gür pala bıyık (Komutan Böcek)
    parts.push(
      m('ball', '#18100c', [10.4, 25.4, 0], [2.6, 2.6, 6.8], { line: false }),
      m('ball', '#18100c', [9.6, 23.8, 4.6], [2.0, 2.2, 2.4], { line: false }),
      m('ball', '#18100c', [9.6, 23.8, -4.6], [2.0, 2.2, 2.4], { line: false }),
    );
  }
  if (bulbHat) {
    // "Ben ampulüm! Lülülülü!" tepede parlayan ampul
    const b = bulb();
    b.position.set(0, 48, 0);
    b.scale.setScalar(1.05);
    parts.push(b);
  }
  if (diva) {
    parts.push(
      m('ball', '#d91b5c', [9.2, 23.4, 0], [2.6, 3.6, 7.6], { look: 'gloss', line: false }),
      m('tube', '#f2c230', [0, 41.2, 0], [6.4, 2.6, 6.4], { look: 'metal' }),
      ...[-4, 0, 4].map((z, i) => m('cone', '#f2c230', [1, 45.2 + (i === 1 ? 2 : 0), z], [2.4, i === 1 ? 7.5 : 5.5, 2.4], { look: 'metal' })),
      m('gem', '#e0246e', [5.6, 43.2, 0], [1.4, 1.8, 1.4], { look: 'gloss' }),
    );
  }
  if (cap) {
    parts.push(
      m('tube', '#ffffff', [0, 40.6, 0], [7.8, 7.4, 7.8], { tex: 'camo' }),
      m('box', '#ffffff', [5.4, 37.4, 0], [9.6, 1.4, 12.2], { rot: [0, 0, -6], tex: 'camo' }),
      m('ball', '#c7b87a', [7.6, 40.6, 0], 1.5, { look: 'metal', line: false }),
    );
  }
  if (mirror) {
    parts.push(
      m('tube', '#eceff2', [0, 38.6, 0], [8.1, 2.1, 8.1]),
      m('tube', '#dce5ee', [7.8, 40.4, 0], [3.8, 1.2, 3.8], { rot: [0, 0, 90], look: 'metal' }),
    );
  }
  if (hardHat) {
    parts.push(
      m('dome', '#ffc627', [0, 38.2, 0], [8.6, 8.8, 8.6], { look: 'gloss' }),
      m('tube', '#ffc627', [1.4, 38.2, 0], [10.4, 1.4, 9.6], { look: 'gloss' }),
      m('box', '#ffda59', [0, 43.8, 0], [9.5, 2.4, 2.6], { look: 'gloss' }),
    );
  }
  if (helmetRed) {
    parts.push(
      m('dome', '#d8362c', [-0.6, 35.8, 0], [9.4, 10.6, 9.2], { look: 'gloss' }),
      m('box', '#9fd8f2', [7.4, 37.4, 0], [3.6, 3.6, 11.2], { look: 'gloss' }),
    );
  }
  return facing(group(...parts), 40);
}

function buildRoach3D(color, gear = []) {
  const has = (g) => gear.includes(g);
  const backWings = [3.6, -3.6].map((z) => m('ball', '#ffffff', [-6.4, 15.2, z], [3.4, 13.5, 5.0], { rot: [z > 0 ? 6 : -6, 0, -10], look: 'gloss', tex: 'carapace' }));
  const sideLegs = [1, -1].flatMap((s) => [
    m('tube', '#7d3b20', [0.5, 11.2, s * 8.2], [0.75, 6.2, 0.75], { rot: [s * 68, 0, 0] }),
    m('tube', '#6d3118', [0.5, 7.4, s * 10.6], [0.6, 6.5, 0.6], { rot: [s * 12, 0, 0] }),
  ]);
  const insectFeet = [-3.0, 3.0].flatMap((z, i) => [
    m('tube', '#7d3b20', [i ? 1.8 : -1.8, 5.2, z], [1.3, 10.4, 1.3]),
    m('box', '#632c15', [i ? 3.2 : -0.4, 0.8, z], [4.2, 1.4, 2.4]),
  ]);

  let body;
  let headOpts = {};
  if (has('helmet')) {
    // Asker Hali: Türk kamuflaj üniforması, palaska kemer, siyah postallar, kep (roketatarda bıyıklı Komutan!)
    headOpts = { cap: true, commander: has('launcher') };
    body = [
      m('box', '#1b1c1f', [-1.2, 2.2, -3.2], [6.2, 4.4, 3.6], { look: 'gloss' }),
      m('box', '#1b1c1f', [2.4, 2.2, 3.2], [6.2, 4.4, 3.6], { look: 'gloss' }),
      m('tube', '#ffffff', [-2.0, 7.6, -3.0], [2.7, 7.8, 2.7], { tex: 'camo' }),
      m('tube', '#ffffff', [1.8, 7.6, 3.0], [2.7, 7.8, 2.7], { tex: 'camo' }),
      m('robe', '#ffffff', [0, 15.6, 0], [8.2, 13.4, 7.8], { tex: 'camo' }),
      m('tube', '#3b4227', [0, 11.2, 0], [7.8, 2.3, 7.6]),
      m('box', '#262b19', [7.2, 11.2, 0], [1.4, 2.6, 3.4]),
      ...sideLegs,
    ];
  } else if (has('wizard')) {
    // Duktur Hali: açık mavi forma, beyaz doktor önlüğü, stetoskop, alın aynası
    headOpts = { mirror: true };
    body = [
      ...insectFeet,
      m('tube', '#7cb3d4', [-2.0, 6.4, -2.8], [2.5, 9.2, 2.5]),
      m('tube', '#7cb3d4', [2.0, 6.4, 2.8], [2.5, 9.2, 2.5]),
      m('tube', '#85bee0', [0, 15.6, 0], [6.6, 13.2, 6.4]),
      m('robe', '#f7f9fb', [-1.2, 14.2, 0], [8.6, 16.4, 7.8]),
      m('box', '#f7f9fb', [3.2, 14.5, 4.8], [4.2, 15.2, 2.4]),
      m('box', '#f7f9fb', [3.2, 14.5, -4.8], [4.2, 15.2, 2.4]),
      m('tube', '#2f3740', [2.8, 19.6, 3.9], [0.7, 7.6, 0.7], { rot: [16, 0, 14] }),
      m('tube', '#2f3740', [2.8, 19.6, -3.9], [0.7, 7.6, 0.7], { rot: [-16, 0, 14] }),
      m('ball', '#cfd7df', [5.6, 15.4, 3.6], 1.8, { look: 'metal' }),
    ];
  } else if (has('diva')) {
    // Diva Hali: simli fuşya elbise, pembe tüylü şal, taç
    headOpts = { diva: true };
    body = [
      m('robe', '#d61c6a', [0, 11.5, 0], [8.4, 21.5, 7.8], { look: 'gloss' }),
      ...[0, 45, 90, 135, 180, 225, 270, 315].map((a) => m('ball', '#ffa4cf', [Math.cos(rad(a)) * 7.2, 20.4, Math.sin(rad(a)) * 7.2], 3.3)),
    ];
  } else if (has('hardHat')) {
    // Usta Hali: sarı baret, atlet, kitin karın, alet kemeri
    headOpts = { hardHat: true };
    body = [
      ...insectFeet, ...sideLegs,
      m('ball', '#ffffff', [0, 12.2, 0], [7.2, 8.2, 6.8], { tex: 'chitin' }),
      m('tube', '#eee9dc', [0, 17.4, 0], [7.0, 9.2, 6.8]),
      m('tube', '#7d4d2a', [0, 11.8, 0], [7.6, 2.6, 7.4]),
      m('box', '#b6895b', [6.2, 11.6, 4.2], [2.6, 3.4, 3.0]),
    ];
  } else if (has('hood') && !has('bow') && !has('barrel')) {
    // Deli Gömleği Hali: krem kanvas gömlek, kayışlar, orta metal toka, önde bağlı kollar + tepede ampul!
    headOpts = { bulbHat: !has('sack') };
    body = [
      ...insectFeet,
      m('robe', '#ffffff', [0, 15.2, 0], [8.0, 14.5, 7.6], { tex: 'straitjacket' }),
      m('tube', '#9b7c54', [0, 17.4, 0], [7.8, 1.5, 7.6]),
      m('box', '#c9d0d8', [7.8, 17.4, 0], [1.4, 3.0, 3.6], { look: 'metal' }),
      m('box', '#efe6d1', [6.2, 13.6, 0], [3.6, 4.2, 11.4], { rot: [0, 0, -10] }),
    ];
  } else {
    // Sivil / Terlikçi / Tüpçü: kitin göğüs, beyaz atlet, takım renginde çizgili pijama, 6 uzuv
    body = [
      ...insectFeet, ...sideLegs,
      m('ball', '#ffffff', [0, 14.8, 0], [6.8, 9.2, 6.6], { tex: 'chitin' }),
      m('tube', '#f7f5ef', [0, 17.6, 0], [6.9, 8.2, 6.8]),
      m('tube', color, [0, 9.4, 0], [7.4, 7.8, 7.4]),
      ...[-3, 0, 3].map((z) => m('box', '#ffffff', [0, 9.4, z], [15, 7.4, 1.1], { line: false })),
    ];
  }
  return [...backWings, ...body, roach3dHead(headOpts)];
}

const BODY = {
  knight: (color) => [
    m('box', '#4a4038', [-3, 5, -2.5], [3.5, 10, 3.5]), m('box', '#4a4038', [3, 5, 2.5], [3.5, 10, 3.5]),
    m('robe', color, [0, 16], [7, 14, 6]), m('ball', SKIN, [0, 28], 5.5),
    m('ball', '#222222', [5, 29, 2], 0.9, { line: false }), m('ball', '#222222', [5, 29, -2], 0.9, { line: false })],
  ottoman: (color) => [
    m('box', '#8a3a24', [-3, 2, -3], [6, 4, 4]), m('box', '#8a3a24', [4, 2, 3], [6, 4, 4]),
    m('robe', color, [0, 13], [9, 20, 8]), m('tube', '#f7f4ea', [0, 14], [7.6, 3.4, 7]), m('ball', SKIN, [0, 28], 5.5),
    m('box', '#2a1a12', [5.2, 26.5], [1.6, 1.4, 6], { line: false }), m('ball', '#222222', [5, 30, 2], 0.9, { line: false }), m('ball', '#222222', [5, 30, -2], 0.9, { line: false })],
  // Hamamcan: sarkan kanatlar, fırlak gözler, seyrek dişler, beyaz atlet, takım renginde pijama
  roach: (color) => [
    m('box', LIMB, [-2, 4, -3], [2.4, 8, 2.4]), m('box', LIMB, [2, 4, 3], [2.4, 8, 2.4]), m('ball', '#ffffff', [0, 15], [6.6, 9, 6.6]),
    m('tube', color, [0, 9.5], [7.4, 8, 7.4]), ...[-3, 0, 3].map((z) => m('box', '#ffffff', [0, 9.5, z], [15, 7.6, 1.2], { line: false })),
    ...[3.5, -3.5].map((z) => m('ball', WINGS, [-6, 13, z], [3, 11, 4.6], { rot: [0, 0, -12] })),
    facing(group(
      m('ball', ROACH, [0, 25], [9.6, 8, 11]), m('ball', ROACH, [0, 33], [7.8, 8, 8]), // geniş çene, dar tepe
      ...[1, -1].flatMap((side) => [
        m('ball', '#fffdf6', [5.6, 33, side * 5.8], 4.9), m('ball', '#1a120c', [10, 33, side * 5.6], 1.6, { line: false }),
        m('ball', WINGS, [-3, 27, side * 10.5], [5, 12, 2.4], { rot: [side * 10, 0, 0] }),
        m('box', '#fdf3d6', [9.7, 23.4, side * 3.6], [1.4, 3, 2.6], { line: false }),
        m('tube', '#9a3d1d', [0, 46, side * 4], [0.6, 14, 0.6], { rot: [side * 25, 0, 0], line: false }), m('tube', '#9a3d1d', [0, 53.5, side * 11], [0.5, 10, 0.5], { rot: [side * 70, 0, 0], line: false })]),
      m('box', '#4a1512', [8.6, 22.2], [2.4, 4.4, 13], { line: false }),
    ))],
  roach3d: (color, gear) => buildRoach3D(color, gear),
  ant: (color) => [
    ...[-6, 0, 6].flatMap((x) => [5, -5].map((z) => m('tube', '#3a2118', [x, 5, z], [1, 11, 1], { rot: [z * 4, 0, x * 3], line: false }))),
    m('ball', color, [-10, 14], [8, 6.5, 7]), m('ball', color, [0, 16], [5, 6, 5]), 
    facing(group(m('ball', color, [1, 28], 8.6), ...eyes(7, 30, 3.6, 2.8), ...[4, -4].flatMap((z) => [m('tube', '#3a2118', [3, 39, z], [0.7, 8, 0.7], { rot: [z * 5, 0, -20], line: false }), m('ball', color, [5, 43, z * 1.5], 1.8)])))],
};
const person = (color, gear) => group(...BODY[theme.kind](color, gear), ...gear.flatMap((g) => GEAR[g]()));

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
    if (isRoach()) { // kurye motoru
      const man = theme.kind === 'roach3d'
        ? group(
          ...[3.6, -3.6].map((z) => m('ball', '#ffffff', [-6.4, 15.2, z], [3.4, 13.5, 5.0], { rot: [z > 0 ? 6 : -6, 0, -10], look: 'gloss', tex: 'carapace' })),
          m('robe', '#c9382e', [0, 15.5, 0], [8.0, 13.5, 7.6]),
          m('tube', '#2f3d56', [0, 9.2, 0], [7.2, 7.5, 7.2]),
          roach3dHead({ helmetRed: true }),
          ...GEAR.sword(),
        )
        : person(o.color, ['sword']);
      man.position.set(-5, 14, 0);
      const wheel = (x) => m('tube', '#3b4048', [x, 8], [8, 5, 8], { rot: [90, 0, 0], look: 'gloss' });
      return group(man, wheel(-18), wheel(18), m('box', '#e2473a', [-8, 15], [30, 9, 11], { look: 'gloss' }), m('box', '#e2473a', [11, 10], [16, 4, 11], { look: 'gloss' }), m('box', '#e2473a', [18, 22], [6, 24, 10], { rot: [0, 0, 15], look: 'gloss' }), m('tube', '#4a4f57', [14, 35], [1.4, 18, 1.4], { rot: [90, 0, 0], look: 'metal' }), m('box', '#ffd23f', [-24, 28], [17, 15, 15], { look: 'gloss' }), m('box', '#ffffff', [-24, 28, 7.8], [8, 8, 0.6], { line: false }));
    }
    const coat = { knight: '#8a5a34', ottoman: '#f0ece0', ant: '#6cc04a' }[theme.kind];
    const man = person(o.color, ['helmet']);
    man.position.set(-2, 14, 0);
    const legs = [[-12, -5], [-9, 5], [11, -5], [14, 5]].map(([x, z]) => m('box', '#5a3820', [x, 7, z], [4, 15, 4]));
    return group(man, ...legs, m('ball', coat, [0, 19], [20, 8, 8]), m('box', coat, [18, 28], [8, 19, 7], { rot: [0, 0, -25] }),
      m('box', coat, [27, 36], [15, 7, 6], { rot: [0, 0, -20] }), m('box', '#3d2614', [13, 32], [3, 17, 3], { rot: [0, 0, -25] }),
      m('box', '#3d2614', [-21, 14], [3, 16, 3], { rot: [0, 0, -20] }), m('tube', '#d8c39c', [18, 32, 9], [1.2, 46, 1.2], { rot: [0, 0, -80] }), m('cone', STEEL, [43, 36.5, 9], [3, 9, 3], { rot: [0, 0, -80] }));
  },
  giant() {
    if (isRoach()) { // Mahallenin abisi
      const skin = '#e8b184';
      return facing(group(m('tube', skin, [-10, 12, -5], [7, 26, 7]), m('tube', skin, [10, 12, 5], [7, 26, 7]), m('ball', '#ffffff', [0, 48], [21, 24, 18]), m('tube', '#3f86d8', [0, 32], [21, 20, 19]),
        m('ball', '#f0bd90', [1, 80], [15, 17, 14]), m('ball', '#1a120c', [14, 84, 5], 2, { line: false }), m('ball', '#1a120c', [14, 84, -5], 2, { line: false }), m('ball', '#3b1d10', [14, 76, 0], [4, 3, 10]),
        pivot('arm', [14, 58, 14], m('tube', skin, [10, -2], [5, 24, 5], { rot: [0, 0, 80] }), slipper(29, 18, 0, 80, 2.6))), 30);
    }
    const [skin, cloth, horn] = { knight: ['#7fae5a', '#7b5232', '#e9dcc3'], ottoman: ['#2aa3a8', '#d1432f', '#f7f4ea'], ant: ['#5b4a9b', '#8d5fd6', '#ffc928'] }[theme.kind];
    return group(
    m('tube', skin, [-10, 12, -4], [7, 26, 7]), m('tube', skin, [10, 12, 4], [7, 26, 7]), m('robe', cloth, [0, 43], [23, 48, 18]),
    m('ball', skin, [0, 78], 15), m('ball', '#ffffff', [12, 82, 6], 3.4), m('ball', '#ffffff', [12, 82, -6], 3.4), m('ball', '#111111', [15, 82, 6], 1.5), m('ball', '#111111', [15, 82, -6], 1.5),
    m('cone', horn, [-2, 94, 8], [3, 12, 3], { rot: [25, 0, 0] }), m('cone', horn, [-2, 94, -8], [3, 12, 3], { rot: [-25, 0, 0] }),
    pivot('arm', [14, 58, 14], m('tube', skin, [10, -2], [5, 24, 5], { rot: [0, 0, 80] }), m('robe', '#5b3a1e', [29, 18], [9, 50, 9], { rot: [180, 0, 14] })));
  },
  dragon() {
    if (theme.kind === 'roach3d') { // Uçan Hamamcan+
      const head = roach3dHead();
      head.position.set(40, -24, 0);
      head.scale.setScalar(1.25);
      return group(
        m('ball', '#ffffff', [-4, 0], [40, 13, 14], { tex: 'chitin' }),
        ...[-18, 0, 16].flatMap((x) => [7, -7].map((z) => m('tube', '#7d3b20', [x, -14, z], [1.4, 13, 1.4], { line: false }))),
        head, ...wings(WINGS, 11),
      );
    }
    if (theme.kind === 'roach') { // Uçan Böcek
      return group(m('ball', '#eab985', [-4, 0], [40, 13, 14]), ...[-26, -10, 6].map((x) => m('tube', '#3b1d10', [x, 0], [x === -26 ? 11.6 : 13.4, 1.2, x === -26 ? 12.4 : 14.4], { rot: [0, 0, 90], line: false })),
        m('ball', ROACH, [42, 8], [13, 14, 13]), ...eyes(51, 12, 5.6, 5), m('box', '#6b1a1a', [54, 1], [2, 5, 10], { line: false }),
        ...[5, -5].map((z) => m('tube', '#b04a1c', [42, 30, z * 1.8], [1, 22, 1], { rot: [z * 4, 0, 20], line: false })), ...[-18, 0, 16].flatMap((x) => [7, -7].map((z) => m('tube', ROACH, [x, -14, z], [1.4, 12, 1.4], { line: false }))), ...wings(WINGS, 11));
    }
    const [skin, wing, belly] = { knight: ['#c8372d', '#f0803a', '#f1d489'], ottoman: ['#1f8a5f', '#d1432f', '#f7f4ea'], ant: ['#5fae3a', '#bfe6fa', '#ffe08a'] }[theme.kind];
    return group(
    m('ball', skin, [0, 0], [36, 14, 14]), m('ball', belly, [3, -5], [28, 10, 11]), m('cone', skin, [-52, 2], [9, 48, 9], { rot: [0, 0, 95] }),
    m('tube', skin, [36, 12], [7, 28, 7], { rot: [0, 0, -45] }), m('ball', skin, [50, 21], [13, 9, 9]), m('box', skin, [65, 18], [20, 8, 10]),
    m('cone', belly, [40, 31, 5], [2.5, 14, 2.5], { rot: [0, 0, 50] }), m('cone', belly, [40, 31, -5], [2.5, 14, 2.5], { rot: [0, 0, 50] }),
    m('ball', '#ffd400', [56, 26, 7], 2.6, { glow: true }), m('ball', '#ffd400', [56, 26, -7], 2.6, { glow: true }), ...wings(wing, 9));
  },
  phoenix: () => (isRoach() ? group( // martı
    m('ball', '#ffffff', [0, 0], [22, 10, 10]), m('ball', '#ffffff', [20, 9], 9), m('cone', '#ffb02e', [32, 8], [3, 10, 3], { rot: [0, 0, -90] }), m('cone', '#ffffff', [-26, 2], [7, 16, 4], { rot: [0, 0, 90] }),
    m('ball', '#1a120c', [26, 12, 5], 1.7, { line: false }), m('ball', '#1a120c', [26, 12, -5], 1.7, { line: false }), ...wings('#e6ebef', 4)) : group(
    m('ball', '#ff6a1f', [0, 0], [20, 9, 9], { glow: true }), m('ball', '#ffb52e', [20, 8], 8, { glow: true }), m('cone', '#7a3b10', [31, 8], [3, 9, 3], { rot: [0, 0, -90] }),
    m('cone', '#ff8a1f', [-34, -8, 5], [5, 40, 5], { rot: [0, 0, 110], glow: true }), m('cone', '#ffb52e', [-32, -14, -4], [4, 36, 4], { rot: [0, 0, 125], glow: true }), ...wings('#ffb52e', 4))),
  flame,
  star: (o) => m('gem', o.color, [0, 0], [4.5, 7, 4.5], { glow: true }),
  dot: (o) => m('rock', o.color, [0, 0], o.r, { glow: true }),
  arrow: () => (isRoach() ? slipper(0, 0, 0) : group(m('tube', WOOD, [-2, 0], [0.9, 24, 0.9], { rot: [0, 0, 90] }), m('cone', STEEL, [12, 0], [3, 8, 3], { rot: [0, 0, -90] }), m('box', '#ffffff', [-13, 0], [6, 5, 0.6]), m('box', '#ffffff', [-13, 0], [6, 0.6, 5]))),
  spear: () => group(m('tube', '#8a6236', [-3, 0], [1.3, 38, 1.3], { rot: [0, 0, 90] }), isRoach() ? m('robe', '#ffd23f', [20, 0], [9, 15, 6], { rot: [0, 0, 90] }) : m('cone', STEEL, [21, 0], [3.5, 12, 3.5], { rot: [0, 0, -90] })),
  boulder: () => (isRoach() ? slipper(0, 0, 0, 0, 1.2) : m('rock', '#7a828b', [0, 0], 10)),
  rocket: () => group(m('tube', '#6f7a4a', [-3, 0], [4.4, 26, 4.4], { rot: [0, 0, 90] }), m('cone', '#e2473a', [15, 0], [4.4, 11, 4.4], { rot: [0, 0, -90] }), m('box', '#4b5631', [-16, 0], [6, 15, 1.4]), m('box', '#4b5631', [-16, 0], [6, 1.4, 15]), m('cone', '#ff8a1f', [-27, 0], [4, 17, 4], { rot: [0, 0, 90], glow: true })),
  flash: () => m('box', '#fff6c8', [0, 0, 130], [6000, 6000, 1], { glow: true }), // ortalık aydınlanır
  torch() {
    if (isRoach()) return bulb();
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
    const load = isRoach() ? slipper(-39, 9, 0) : m('rock', '#7a828b', [-39, 12], 9);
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
  brick: () => m('box', { knight: '#b5533c', ottoman: '#f7f4ea', ant: '#a8642c', roach: '#c9583a', roach3d: '#c9583a' }[theme.kind], [0, 0], [18, 11, 40]),
  gem: (o) => m('gem', o.color, [0, 0], [7, 10, 7]),
  orb: (o) => group(m('ball', o.color, [0, 0], 12, { glow: true }), m('ball', '#ffffff', [0, 0, 8], 7, { glow: true })),
  cloud: () => group(...[[-42, 0, 24], [-12, 12, 30], [26, 6, 28], [52, -4, 20]].map(([x, y, r]) => m('ball', '#3a2e55', [x, y, -40], r))),
  bolt: () => group(m('box', '#ffe27a', [-3, -17], [7, 38, 4], { rot: [0, 0, -20], glow: true }), m('box', '#ffe27a', [4, -34], [20, 6, 4], { glow: true }), m('box', '#ffe27a', [-2, -52], [6, 40, 4], { rot: [0, 0, -24], glow: true })),
};

// ---- Kale, sur, çevre. Kalenin yerel y=0 noktası üst hizasıdır, gövde aşağı uzanır. ----
const floors = (draw) => [0, 1, 2, 3, 4].flatMap((i) => draw(-34 - i * 38));
const CASTLES = {
  // Hastane: düz çatı, parmaklıklı pencereler, tabela, çanak, yarım kalmış kat filizleri
  roach({ main, wall, dark }) {
    const parts = [m('box', dark, [0, -124, 0], [80, 240, 70]), m('box', '#b9b3a6', [0, -5, 0], [84, 8, 74]), m('box', main, [0, 22, 8], [34, 34, 6]),
      ...[-6, 6].map((x) => m('box', '#ffffff', [x, 22, 11.4], [4, 20, 1], { line: false })), m('box', '#ffffff', [0, 22, 11.4], [12, 4, 1], { line: false }), ...[-12, 12].map((x) => m('tube', '#8a94a0', [x, 2, 8], [1.6, 10, 1.6]))];
    for (const x of [-46, 46]) parts.push(m('box', wall, [x, -120, 0], [30, 240, 92]), m('box', main, [x, -1, 0], [34, 9, 96]));
    for (const [x, z, h] of [[-54, 30, 16], [-46, 34, 11], [-38, 30, 18], [-54, -10, 12], [-38, -14, 16]]) parts.push(m('tube', '#a5552f', [x, 3 + h / 2, z], [1, h, 1], { line: false }));
    parts.push(m('tube', '#8a94a0', [46, 10, 20], [1.4, 14, 1.4]), m('dome', '#eef2f5', [46, 18, 20], [11, 5, 11], { rot: [50, 0, -30] }), m('tube', '#dfe6ee', [46, 12, -18], [9, 16, 9]));
    parts.push(...floors((y) => [...[-24, 0, 24].map((x, i) => m('box', i % 2 ? '#a9d3e6' : '#ffd95a', [x, y, 35.6], [12, 15, 1], { line: false })), ...[-24, 0, 24].map((x) => m('box', '#5b5f66', [x, y, 36.4], [1.4, 15, 1], { line: false })),
      ...[-46, 46].flatMap((x) => [m('box', '#ffd95a', [x, y, 46.6], [14, 15, 1], { line: false }), m('box', '#5b5f66', [x, y, 47.4], [1.4, 15, 1], { line: false }), m('box', '#5b5f66', [x, y, 47.4], [14, 1.4, 1], { line: false })]), m('box', main, [0, y - 17, 35.8], [62, 4, 1], { line: false })]));
    return { parts, pole: 0, flag: null };
  },
  roach3d(team) { return CASTLES.roach(team); },
  knight({ main, wall, dark }, guardX) {
    const parts = [];
    for (const z of [-38, 38]) {
      for (const x of [-46, 46]) parts.push(m('tube', wall, [x, -120, z], [15, 240, 15]), m('tube', dark, [x, -3, z], [17, 6, 17]), m('cone', main, [x, 19, z], [19, 38, 19]));
      parts.push(m('box', dark, [0, -132, z], [92, 240, 12]));
      for (let x = -26; x <= 26; x += 13) if (z < 0 || Math.abs(x - guardX) > 9) parts.push(m('box', dark, [x, -8, z], [7, 8, 12]));
    }
    for (const x of [-46, 46]) parts.push(m('box', dark, [x, -132, 0], [12, 240, 76]));
    parts.push(m('box', wall, [0, -100, -4], [44, 240, 40]), m('box', dark, [0, 21, -4], [50, 5, 46]));
    parts.push(...floors((y) => [...[-18, 0, 18].map((x) => m('box', windowColor(), [x, y, 44.2], [8, 15, 1], pane())), ...[-46, 46].map((x) => m('box', windowColor(), [x, y - 8, 53], [4, 13, 1], pane()))]));
    for (const x of [-10, 10]) parts.push(m('box', '#ffd97a', [x, 8, 16.4], [7, 11, 1], { glow: true }));
    return { parts, pole: 41, flag: m('box', main, [14, 0], [28, 15, 1.2]) };
  },
  ottoman({ main, wall, dark }) {
    const parts = [m('box', wall, [0, -122, 0], [80, 240, 76]), m('box', '#2aa3a8', [0, -5, 0], [86, 8, 82]), m('tube', wall, [0, 2, -6], [30, 10, 30]), m('dome', main, [0, 6, -6], [31, 32, 31]), m('ball', '#f2c230', [0, 41, -6], 3)];
    for (const z of [-36, 36]) {
      for (const x of [-46, 46]) {
        parts.push(m('tube', wall, [x, -114, z], [8, 240, 8]), m('cone', main, [x, 22, z], [9, 32, 9]), m('ball', '#f2c230', [x, 40, z], 2.4));
        for (const y of [-6, -82, -158]) parts.push(m('tube', main, [x, y, z], [12, 5, 12]));
      }
    }
    for (const x of [-20, 20]) parts.push(m('dome', '#2aa3a8', [x, -2, 22], [11, 11, 11]));
    parts.push(...floors((y) => [...[-22, 0, 22].flatMap((x) => [m('box', '#1b2a6b', [x, y - 2, 38.4], [10, 14, 1], { line: false }), m('tube', '#1b2a6b', [x, y + 5, 38.4], [5, 1, 5], { rot: [90, 0, 0], line: false })]), m('box', dark, [0, y - 17, 38.6], [80, 5, 1], { line: false }), ...[-30, -10, 10, 30].map((x) => m('gem', main, [x, y - 17, 38.8], [4, 4, 1], { line: false }))]));
    return { parts, pole: 0, flag: null };
  },
  ant({ main, wall, dark }) {
    const parts = [m('box', dark, [0, -124, 0], [88, 240, 70])];
    for (const z of [-34, 34]) {
      for (const x of [-46, 46]) {
        parts.push(m('tube', wall, [x, -114, z], [13, 240, 13]), m('dome', main, [x, 2, z], [24, 32, 24]));
        for (const [dx, dy, dz, size] of [[-9, 20, 18, 5], [9, 14, 20, 4], [1, 28, 12, 4], [-17, 9, 14, 3.4]]) parts.push(m('ball', '#ffffff', [x + dx, dy, z + dz], size, { line: false }));
      }
    }
    parts.push(...floors((y) => [-20, 0, 20].map((x) => m('tube', '#ffd95a', [x, y, 35.4], [7, 1.6, 7], { rot: [90, 0, 0] }))));
    return { parts, pole: 34, flag: m('ball', '#6cc04a', [13, 0], [14, 7, 1.6]) };
  },
};
const windowColor = () => (theme.id === 'vitray' ? '#ffd95a' : '#27303f');
const pane = () => ({ line: !!theme.solid.neon, glow: theme.id === 'vitray' });

function buildCastle(team, guardX) {
  const { parts, pole, flag: cloth } = CASTLES[theme.kind](team, guardX);
  const flag = pivot('flag', [0, pole + 11, -4], ...(cloth ? [cloth] : []));
  if (cloth) parts.push(m('tube', '#5b4630', [0, pole, -4], [1.4, 40, 1.4], { line: false }));
  const guard = person(team.main, ['helmet']);
  guard.add(m('tube', WOOD, [9, 21, 4], [0.9, 42, 0.9], { line: false }));
  if (guardX < 0) guard.scale.x = -1;
  guard.position.set(guardX, theme.kind === 'knight' ? -12 : -2, { ant: 24, roach: 28, roach3d: 28 }[theme.kind] ?? 38);
  if (theme.kind === 'ottoman') guard.position.z = 30;
  const rise = group(...parts, flag, guard);
  return { root: group(rise), rise, guard, flag };
}

// Sur: üstü y=0'da, 240 birim aşağı uzanır
const FENCES = {
  // Tuğla duvar, üstünde dikenli tel
  roach: () => [
    ...FENCES.knight(), ...[-50, -25, 0, 25, 50].map((z) => m('tube', '#8a94a0', [0, 13, z], [0.9, 16, 0.9], { line: false })),
    ...[10, 16, 21].map((y) => m('box', '#8a94a0', [0, y, 0], [0.8, 0.8, 102], { line: false }))],
  roach3d: () => FENCES.roach(),
  knight() {
    const body = new THREE.Mesh(geo.box, theme.solid.neon ? material(theme.solid.neon, 'solid') : new THREE.MeshLambertMaterial({ map: brickTexture() }));
    body.scale.set(FENCE_WIDTH, 240, 110);
    body.position.y = -120;
    body.castShadow = body.receiveShadow = true;
    outline(body, '#ff9a3d');
    return [body, ...[-46, -23, 0, 23, 46].map((z) => m('box', '#e9dcc3', [0, 3, z], [FENCE_WIDTH + 4, 8, 13]))];
  },
  ottoman: () => [
    m('box', '#f7f4ea', [0, -120, 0], [FENCE_WIDTH, 240, 110]), m('box', '#d1432f', [0, -2, 0], [FENCE_WIDTH + 4, 5, 114]),
    ...[-44, -22, 0, 22, 44].map((z) => m('cone', '#2aa3a8', [0, 8, z], [9, 16, 9])),
    ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap((i) => m('gem', '#2453b8', [0, -i * 26 + 8, 55.4], [5, 8, 1], { line: false }))],
  ant: () => [
    ...Array.from({ length: 16 }, (_, i) => m('tube', i % 2 ? '#a8642c' : '#c07a3a', [0, -8 - i * 15, 0], [FENCE_WIDTH / 2, 110, 7.6], { rot: [90, 0, 0] })),
    m('ball', '#6cc04a', [0, 5, 30], [3, 7, 9])],
};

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

const TREES = {
  // Hastane bahçesi: çam, sokak lambası, çöp konteyneri (Hamamcan+'ta ayrıca sarı-yeşil belediye otobüsü!)
  roach: (land, i) => (i % 5 === 1 ? [m('box', land.trunk, [0, 16], [44, 26, 26]), m('box', land.tree, [0, 31], [48, 5, 30]), ...[-15, 15].map((x) => m('ball', '#4a4f57', [x, 3, 12], 4))]
    : i % 5 === 3 ? [m('tube', '#6b7280', [0, 38], [1.8, 76, 1.8]), m('box', '#6b7280', [8, 76], [18, 2.4, 2.4]), m('box', '#ffe45c', [16, 73], [12, 4, 7], { glow: true })] : TREES.knight(land)),
  roach3d: (land, i) => (i % 6 === 4 ? [
    m('box', '#2e7d52', [0, 20, 0], [84, 30, 28], { look: 'gloss' }),
    m('box', '#f5c72c', [0, 12, 0], [85, 6, 29], { line: false }),
    ...[-26, -8, 10, 28].map((x) => m('box', '#bfe7f7', [x, 24, 14.3], [13, 11, 0.8], { look: 'gloss', line: false })),
    ...[-24, 24].map((x) => m('tube', '#2a2d32', [x, 6, 12], [6.5, 4, 6.5], { rot: [90, 0, 0], look: 'gloss' })),
    m('box', '#ffe45c', [42.3, 12, 8], [1, 4, 5], { glow: true }),
  ] : TREES.roach(land, i)),
  knight: ({ trunk, tree, tree2 }) => [m('tube', trunk, [0, 9], [4, 20, 4]), m('cone', tree, [0, 36], [20, 42, 20]), m('cone', tree2, [0, 56], [14, 32, 14])],
  ottoman: ({ trunk, tree }) => [m('tube', trunk, [0, 6], [3, 14, 3]), m('ball', tree, [0, 50], [10, 42, 10])],
  ant: ({ trunk, tree, tree2 }) => [m('tube', trunk, [0, 16], [6, 34, 6]), m('dome', tree, [0, 30], [25, 26, 25]), ...[[-9, 48, 18], [10, 44, 19], [1, 54, 8], [17, 38, 12]].map(([x, y, z]) => m('ball', tree2, [x, y, z], 4, { line: false }))],
};

function buildLand(scene) {
  const { land, solid } = theme;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(2600, 48), new THREE.MeshLambertMaterial({ color: solid.neon ? '#120a26' : land.grass }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  if (solid.neon) {
    const grid = new THREE.GridHelper(3000, 50, land.grass, land.grass);
    grid.position.y = 0.6;
    scene.add(grid);
  }
  const path = m('box', land.path, [0, 0.2, FRONT], [420, 1, 44], { line: !!solid.neon });
  path.castShadow = false;
  scene.add(path);
  for (const [x, z, r, h] of [[-520, -620, 330, 150], [40, -820, 460, 190], [560, -640, 340, 130]]) {
    // Küp dünyada tepeler basamaklıdır
    if (solid.geo === 'voxel') for (const k of [1, 0.72, 0.42]) scene.add(m('box', land.hill, [x, 0, z], [r * 1.5 * k, h * (1.9 - k), 260 * k], { dull: true }));
    else scene.add(m('ball', land.hill, [x, -10, z], [r, h, 200], { dull: true }));
  }
  // Sabit dizilişli ağaç ve kayalar
  for (let i = 0; i < 26; i++) {
    const x = ((i * 137) % 1100) - 550;
    const z = -130 - ((i * 89) % 330);
    const tree = group(...TREES[theme.kind](land, i));
    tree.position.set(x, 0, z);
    tree.scale.setScalar(0.8 + ((i * 31) % 10) / 14);
    scene.add(tree);
  }
  for (const [x, z, r] of [[-70, 130, 7], [60, 122, 5], [150, -60, 10], [-30, -80, 9]]) scene.add(m('rock', '#9aa19b', [x, r * 0.4, z], r));
  const clouds = [[-300, 330, -500, 1.5], [120, 390, -600, 2], [420, 300, -480, 1.3]].map(([x, y, z, s]) => {
    const c = group(...[[-30, 0, 20], [0, 8, 28], [32, 0, 21]].map(([cx, cy, r]) => m('ball', { neon: '#4a2a90', altin: '#e8b070', gravur: '#f8efd8', vitray: '#ffe3c2' }[theme.id] ?? '#ffffff', [cx, cy], [r, r * 0.7, r], { glow: true })));
    c.position.set(x, y, z);
    c.scale.setScalar(s);
    scene.add(c);
    return c;
  });
  return clouds;
}

export function createView(el, current) {
  theme = current;
  geo = shapes(theme.solid.geo);
  const sky = new THREE.Color(theme.land.sky[theme.solid.neon ? 0 : 1]).lerp(new THREE.Color(theme.land.sky[0]), 0.55);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  const labels = document.createElement('div');
  labels.className = 'labels';
  labels.setAttribute('aria-hidden', 'true');
  el.replaceChildren(renderer.domElement, labels);

  const scene = new THREE.Scene();
  scene.background = sky;
  scene.fog = new THREE.Fog(sky, 1500, 3000);
  scene.add(new THREE.HemisphereLight(0xe8f6ff, 0x6d8a55, theme.solid.pbr ? 2.2 : 2));
  const sun = new THREE.DirectionalLight(0xfff0d0, theme.solid.pbr ? 2.8 : 2.6);
  sun.position.set(-260, 480, 380);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -400, right: 400, top: 380, bottom: -250, near: 50, far: 1300 });
  sun.shadow.normalBias = 1;
  scene.add(sun);
  if (theme.solid.pbr) {
    const rim = new THREE.DirectionalLight(0xffdcb0, 1.1);
    rim.position.set(320, 260, -240);
    scene.add(rim);
  }
  const clouds = buildLand(scene);

  const centre = CASTLE_LEFT + CASTLE_WIDTH / 2 - 300;
  const sides = {
    me: buildCastle(theme.me, 20),
    foe: buildCastle(theme.foe, -20),
  };
  for (const [name, dir] of [['me', 1], ['foe', -1]]) {
    const side = sides[name];
    side.root.position.x = centre * dir;
    side.fence = group(...FENCES[theme.kind]());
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
    theme,
    update(me, foe) {
      for (const [name, s] of [['me', me], ['foe', foe]]) {
        const side = sides[name];
        values[name][0].el.textContent = s.castle;
        values[name][1].el.textContent = s.fence;
        const first = !side.goal;
        // Yıkılan kalenin çatıları ve bayrağı da yere gömülsün
        side.goal = { castle: s.castle > 0 ? castleHeight(s.castle) : -100, fence: fenceHeight(s.fence) };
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
      materials.forEach((mat) => mat.dispose());
      materials.clear();
      textures.forEach((tex) => tex.dispose());
      textures.clear();
      Object.values(geo).forEach((g) => g.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      el.replaceChildren();
    },
  };
}
