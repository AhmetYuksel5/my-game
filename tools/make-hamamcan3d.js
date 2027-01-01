// Hamamcan+ (hamamcan3d) temasının 3B gölgeli simgelerini üretir: node tools/make-hamamcan3d.js
import { mkdirSync, writeFileSync } from 'node:fs';

const INK = '#36190d';
const LIMB = '#8a4626';
const CONCRETE = '#cfcabf';
const BRICK = '#c45235';
const PAPER = '#fffcf4';
const WOOD = '#a86b36';
const RED = '#d63e32';
const BLUE = '#2c6fb8';

const GRADS = {
  gS: '<radialGradient id="gS" cx=".38" cy=".3" r=".72"><stop offset="0" stop-color="#e3b189"/><stop offset=".62" stop-color="#c68a60"/><stop offset="1" stop-color="#7d4a2d"/></radialGradient>',
  gW: '<radialGradient id="gW" cx=".3" cy=".25" r=".78"><stop offset="0" stop-color="#e3792f"/><stop offset=".55" stop-color="#bd4c19"/><stop offset="1" stop-color="#6e230a"/></radialGradient>',
  gE: '<radialGradient id="gE" cx=".35" cy=".3" r=".72"><stop offset="0" stop-color="#fff"/><stop offset=".75" stop-color="#f2eee4"/><stop offset="1" stop-color="#c4bab0"/></radialGradient>',
  gM: '<linearGradient id="gM" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#cfd8e2"/><stop offset="1" stop-color="#7a8694"/></linearGradient>',
  gC: '<linearGradient id="gC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0be96"/><stop offset=".6" stop-color="#c59466"/><stop offset="1" stop-color="#875a36"/></linearGradient>',
  gG: '<linearGradient id="gG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff099"/><stop offset=".5" stop-color="#f5c02e"/><stop offset="1" stop-color="#b57a10"/></linearGradient>',
};
const defsFor = (body) => {
  const used = Object.entries(GRADS).filter(([id]) => body.includes(`url(#${id})`)).map(([, g]) => g).join('');
  return used ? `<defs>${used}</defs>` : '';
};

const p = (d, fill, w = 1.6) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
const f = (d, fill, o = 1) => `<path d="${d}" fill="${fill}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
const l = (d, color, w) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
const ll = (d, color, w) => l(d, INK, w + 2.2) + l(d, color, w);
const cd = (x, y, r, ry = r) => `M${x - r} ${y}a${r} ${ry} 0 1 0 ${2 * r} 0a${r} ${ry} 0 1 0 ${-2 * r} 0z`;
const at = (x, y, s, body, rot = 0) => `<g transform="translate(${x} ${y})${rot ? ` rotate(${rot})` : ''} scale(${s})">${body}</g>`;

// 3B gölgeli Hamamcan+ kafası: zeytin-ela gözler, ağır göz kapağı, göz torbası, çil ve kirli sakal
function head({ hamamsu = false, look = [0, 0], brow = 0, mouth = 'grin', hat = '', antenna = true, wings = true, fine = true } = {}) {
  const side = (d, draw) => draw(d) + `<g transform="scale(-1 1)">${draw(d)}</g>`;
  const eye = (x) => f(cd(x, -5.8, 8.8), '#5e2f1e', 0.48)
    + p(cd(x, -7, 8.4), 'url(#gE)', 1.5)
    + f(cd(x + look[0], -6.6 + look[1], 3.4), '#7d8242')
    + f(cd(x + look[0], -6.6 + look[1], 1.7), '#140f0b')
    + f(cd(x + look[0] - 1.2, -8.0 + look[1], 1.05), '#ffffff')
    + (hamamsu
      ? p(`M${x - 8.4}-8.2a8.4 8.4 0 0 1 16.8 0q-8.4-5.2-16.8 0z`, '#e882b8', 1.2) + l(`M${x - 8}-9.5l-3-3M${x + 8}-9.5l3-3M${x - 4}-13.5l-1.5-3.5M${x + 4}-13.5l1.5-3.5`, INK, 1.5)
      : p(`M${x - 8.2}-9.2a8.4 8.4 0 0 1 16.4 0q-8.2-9-16.4 0z`, '#a86c48', 1.2))
    + l(`M${x - 6.6} 2.6q6.6 4.2 13.2 0`, '#6e3a28', 1.5);
  const teeth = 'M-9.2 8.6l4.8 1.3-.3 4.3-4.1-1zM4.4 9.9l4.8-1.3-.3 4.5-4.1 1z';
  const mouths = {
    grin: p('M-14.5 6Q0 14 14.5 6 13 18.2 0 18.6-13 18.2-14.5 6z', '#3a110e', 1.5) + f(teeth, '#f6ecd2') + f('M-3.5 18.1v-2.5h2.9v2.5zM.8 18.1v-2.7h2.9v2.7z', '#ebe0c2'),
    shout: p('M-10 5.4Q0 10 10 5.4 13 19 0 19.4-13 19-10 5.4z', '#3a110e', 1.5) + f('M-7 6.8l4.4 1.1v4l-4-.8zM2.6 7.9L7 6.8l-.4 4.3-4 .8z', '#f6ecd2') + f('M-4 19q4-4 8 0z', '#d9536a'),
    angry: p('M-11 13Q0 5 11 13 0 17-11 13z', '#3a110e', 1.5) + f('M-6 10.4l3.6-1.2v3.6l-3.4.4zM2.4 9.2L6 10.4l-.2 2.8-3.4-.4z', '#f6ecd2'),
  };
  if (hamamsu) mouths.grin = p('M-10 9q5-4 10-1 5-3 10 1-3 8-10 8T-10 9z', '#e04f80', 1.5) + f('M-6 10.4q6 2 12 0-2 3.5-6 3.5t-6-3.5z', '#fffdf6');
  const stubble = 'M-9 17.4h1v1.8h-1zM-6 19h1v1.8h-1zM-3 20h1v1.8h-1zM0 20.4h1V22H0zM3 20h1v1.8H3zM6 19h1v1.8H6zM9 17.2h1v1.8H9zM-12 14.6h1V16h-1zM11.6 14.4h1v1.5h-1z';
  return (wings ? side('M-9-13C-20-9-25 8-23 21q4 5 10-1L-7-2z', (d) => p(d, 'url(#gW)') + l('M-13-6q-6 11-6 25', '#782a0c', 1.2) + f('M-17-4q-4 7-4 15 2-6 5-13z', '#ffba7a', 0.35)) : '')
    + (antenna ? ll('M-4-17q-2-12-15-15M4-17q2-12 15-15', '#873316', 1.2) : '')
    + p('M-10-15C-8-20.5 8-20.5 10-15 14-6 19 2 17.6 10 15.6 18.6 8 22 0 22S-15.6 18.6-17.6 10C-19 2-14-6-10-15z', 'url(#gS)')
    + (hamamsu ? f(cd(-13, 6, 3) + cd(13, 6, 3), '#ff92b6', 0.65) : f('M-16.6 11Q-14 20.6 0 21.4 14 20.6 16.6 11 12 19 0 19.2-12 19-16.6 11z', '#3e2112', 0.42))
    + (fine && !hamamsu ? f(stubble, '#2e170c', 0.85) + f('M-3-1h1.3v1.3H-3zM2 1h1.2v1.2H2zM-.6 3.4h1.2v1.2H-.6zM4.6 4h1.1v1.1H4.6zM-6 4.4h1.1v1.1H-6zM-1-5h1v1.4h-1zM.8-8.4h1V-7h-1zM-9.8 4.6h1v1h-1zM9 5h1v1H9z', '#69341d', 0.85) + l('M-2-13q2 2 4 0M-1.6-10.6q1.6 1.4 3.2 0', '#7a4228', 1.1) : '')
    + eye(-9.6) + eye(9.6)
    + (brow ? l(`M-17 ${-15 - brow}L-5 ${-13.4 + brow}M17 ${-15 - brow}L5 ${-13.4 + brow}`, INK, 2.8) : l('M-16-15.6q5-2.2 10 0M16-15.6q-5-2.2-10 0', '#2e170c', 1.5))
    + mouths[mouth] + hat;
}

const camo = (d) => f(d, '#3e4726');
const HAT = {
  kepi: p('M-13-14q-2-13 1-15 12-5 24 0 3 2 1 15-13 4-26 0z', '#6f7748') + camo('M-11-26q5 2 7-1 2 4-3 6-4 0-4-5zM2-29q6 0 5 5-4 2-6-1zM5-20q5-2 6 3l-5 1zM-9-17q4-3 7 0l-1 3-6-1z') + p(cd(0, -22, 3.2), 'url(#gG)', 1.1)
    + p('M-15-14q15-5 30 0 3 5 2 6-17-5-34 0-1-1 2-6z', '#545c34'),
  baret: p('M-13.5-14q0-14 13.5-14t13.5 14q-13 5-27 0z', 'url(#gG)') + p('M-3-28.5h6v11h-6z', '#ffe278', 1.3) + p('M-16-14.5q16 6 32 0v3.4q-16 6-32 0z', '#f2b71c', 1.5),
  ayna: p('M-13-17.5q13-4 26 0v3.5q-13-4-26 0z', '#f2f5f8', 1.4) + p(cd(0, -21, 5.8), 'url(#gM)', 1.5) + f(cd(-1.6, -22.6, 1.9), '#ffffff'),
  kask: p('M-14-12q-2-17 14-17t14 17q-14 5-28 0z', RED) + f('M-8-25q8-4 14 2q-6-2-14-2z', '#ffffff', 0.45) + p('M-12-13q12-6 24 0v4q-12-5-24 0z', '#9fd8f2', 1.4),
  fiyonk: p('M-2-19l-11-7q-4 7 0 13l11-4zM2-19l11-7q4 7 0 13l-11-4z', '#ff85b3', 1.5) + p(cd(0, -18.5, 3.6), '#ff5f9a', 1.4),
};

const torso = 'M-11 17q11 5 22 0 6 12 4 31h-30q-2-19 4-31z';
const pants = (color) => p('M-15 38q15 4 30 0l1 11h-32z', color) + l('M-9 41v7M-3 42v6M3 42v6M9 41v7', '#ffffff', 1.5);
const chitinPlates = () => p(torso, 'url(#gC)') + l('M0 20v24M-11 28h22M-12 36h24', '#6e4024', 1.3);
const WEAR = {
  atlet: (c) => chitinPlates() + p('M-13 40q-1-8 1-13l3-8.5h3q1 6.5 6 6.5t6-6.5h3l3 8.5q2 5 1 13-13 3-26 0z', '#f7f4ec', 1.6) + l('M-6 31q6 2 12 0M-8 36q8 2 14 0', '#cfd6dc', 1.2) + pants(c),
  asker: (c) => p(torso, '#6f7748') + camo('M-11 24q5-3 8 1 0 5-5 5-5-1-3-6zM4 20q6 0 6 5-4 3-7 0zM3 32q5-3 9 1-1 5-6 5-5-2-3-6zM-10 35q4-2 6 1l-2 5-5-1z') + l('M0 20v22', INK, 1.2) + p('M-10 26h7v6h-7zM3 26h7v6H3z', '#838b58', 1.1) + p('M-15 39q15 4 30 0v4q-15 4-30.5 0z', c) + p('M-3 39.5h6v4h-6z', '#262b19', 1.1),
  duktur: () => p(torso, '#85bee0') + p('M-11 17l-3 9q-2 8-1 22h12L-3 21zM11 17l3 9q2 8 1 22H3L3 21z', '#f8fafc') + l('M-7 19q-2 12 5 12M7 19q2 10-2 14', '#2f3740', 2) + p(cd(5, 35, 3), 'url(#gM)', 1.2) + f('M-11 33h5v1.6h-5z', RED),
  gomlek: () => p('M-13 17q13 6 26 0 7 12 4 31h-34q-2-19 4-31z', '#efe6d1') + l('M-15 26h30M-16 44h32', '#9b7c54', 2.4) + p('M-16 29q16 13 31 7l1 7q-20 6-33-7zM16 29q-14 13-31 8l-1 6q20 6 33-7z', '#f8f2e2', 1.6) + p('M-3.5 23.5h7v5.5h-7z', 'url(#gM)', 1.3),
  hamamsu: () => p(torso, '#ff9ec4') + p('M-4 19h8v28h-8z', '#fff5f8', 1.3) + p('M-15 37q15 4 30 0l2 12h-34z', '#f472a8', 1.5) + l('M-7 25h-4M7 25h4M-7 31h-4M7 31h4', '#fff', 1.4),
};
const bust = (color = RED, wear = 'atlet') => p('M-12 18Q-24 26-22 48H22Q24 26 12 18z', 'url(#gW)')
  + (wear === 'gomlek' ? '' : ll('M-12 24l-9 6 3 8M12 24l9 6-3 8', LIMB, 1.8)) + WEAR[wear](color);
const arm = (d) => ll(d, LIMB, 2.6);

const ammo = (c = '#637538') => p('M-16-10h32v22h-32z', c) + p('M-18-13h36v6h-36z', '#4a5929') + f('M-14 0h28v4h-28z', '#ffd23f') + p('M-5-4h10v10h-10z', 'url(#gG)', 1.4) + l('M-5-13q0-5 5-5t5 5', INK, 2.1);
const slingshot = () => ll('M0 14V2M0 2l-9-13M0 2l9-13', WOOD, 3.2) + l('M-9-11l9 13 9-13', '#e8b46a', 1.8) + p(cd(0, 2, 4.2), 'url(#gM)', 1.5);
const heart = (x, y, s = 1, c = '#ff6fa3') => at(x, y, s, p('M0 7C-10 0-12-9-6-10c3-.6 5 1 6 3 1-2 3-3.6 6-3 6 1 4 10-6 17z', c, 1.6));
// Delikli tuğla: önü altı gözlü, üstü ve yanı görünür
const brick = (c = BRICK) => p('M-14-4l6-6h21l-5 6z', c) + f('M-14-4l6-6h21l-5 6z', '#ffffff', 0.35) + p('M8-4l5-6v12l-5 7z', c) + f('M8-4l5-6v12l-5 7z', '#3a1206', 0.28) + p('M-14-4H8V9h-22z', c)
  + f([-12, -5, 2].flatMap((x) => [-2, 3.8].map((y) => `M${x} ${y}h4.4v3.4h-4.4z`)).join(''), '#5d2110');
// Kule: her katı ayrı renkte, balkonlu apartman
const FLOORS = ['#f6e6c8', '#f0bda4', '#bfdde6', '#f5d88c', '#cfe3bd'];
const tower = (x, top, w, n, h, roof = BLUE) => Array.from({ length: n }, (_, i) => {
  const y = top + i * h;
  const last = i === n - 1;
  return p(`M${x} ${y}h${w}v${h}h${-w}z`, FLOORS[(n - 1 - i) % 5], 1.5)
    + (last ? p(`M${x + w / 2 - 3} ${y + 2.5}h6v${h - 2.5}h-6z`, '#6b4a33', 1.3)
      : f([0.14, 0.43, 0.72].map((k) => `M${(x + w * k).toFixed(1)} ${y + 2.6}h${(w * 0.16).toFixed(1)}v${h - 5.6}h${(-w * 0.16).toFixed(1)}z`).join(''), i % 2 ? '#3f86ab' : '#4d6b86')
        + l(`M${i % 2 ? x - 2.5 : x + w - 8} ${y + h - 2.4}h10.5`, roof, 2.6));
}).join('') + p(`M${x - 3} ${top - 5}h${w + 6}v5.5h${-w - 6}z`, roof, 1.6);
const capsule = (c = RED) => p('M0-7h9a7 7 0 0 1 0 14H0z', c) + p('M0-7h-9a7 7 0 0 0 0 14H0z', '#ffffff') + f('M-9-4.5h16v2.4h-16z', '#ffffff', 0.7);
const pill = (x, y, r2, c = '#ffffff') => p(cd(x, y, r2), c, 1.6) + l(`M${x - r2 * 0.55} ${y}h${r2 * 1.1}`, INK, 1.4);
const paper = (body) => p('M11 5h32l10 10v44H11z', PAPER) + p('M43 5v10h10z', '#dfe5ea') + l('M17 14h17M17 20h24', '#9fb3c4', 2) + body;
const cross = (x, y, k = 1) => p(cd(x, y, 11 * k), RED) + l(`M${x - 5 * k} ${y - 5 * k}l${10 * k} ${10 * k}M${x + 5 * k} ${y - 5 * k}l${-10 * k} ${10 * k}`, '#ffffff', 3.4 * k);
const sign = (x, y, k = 1, c = BLUE) => p(`M${x - 7 * k} ${y - 7 * k}h${14 * k}v${14 * k}h${-14 * k}z`, c, 1.5) + l(`M${x - 3 * k} ${y - 4 * k}v${8 * k}M${x + 3 * k} ${y - 4 * k}v${8 * k}M${x - 3 * k} ${y}h${6 * k}`, '#ffffff', 2 * k);
const windows = (x, y, cols, rows, dx = 9, dy = 10) => Array.from({ length: cols * rows }, (_, i) => p(`M${x + (i % cols) * dx} ${y + Math.floor(i / cols) * dy}h5v6h-5z`, i % 3 === 1 ? '#8fc4de' : '#ffd95a', 1.3)).join('');
const wall = (x, y, cols, rows, w, h) => p(`M${x} ${y}h${cols * w}v${rows * h}h${-cols * w}z`, BRICK) + l(Array.from({ length: rows }, (_, j) => `M${x} ${y + j * h}h${cols * w}` + Array.from({ length: cols }, (_, i) => `M${x + i * w + (j % 2 ? w / 2 : w)} ${y + j * h}v${h}`).slice(0, j % 2 ? cols : cols - 1).join('')).join(''), INK, 1.4);
const wire = (x, y, n) => l(`M${x} ${y}` + Array.from({ length: n }, () => 'q3.5-9 7 0').join(''), '#8a94a0', 1.8) + l(Array.from({ length: n }, (_, i) => `M${x + 2 + i * 7} ${y - 6}l3 3m0-3l-3 3`).join(''), INK, 1.2);
const star = (x, y, r, c = '#ffd23f') => p(`M${x} ${y - r}l${r * 0.3} ${r * 0.7} ${r * 0.7} ${r * 0.3} ${-r * 0.7} ${r * 0.3} ${-r * 0.3} ${r * 0.7} ${-r * 0.3} ${-r * 0.7} ${-r * 0.7} ${-r * 0.3} ${r * 0.7} ${-r * 0.3}z`, c, 1.3);
const ekmek = p('M-9-4q-3-7 5-8h8q8 1 5 8v10H-9z', '#e8b46a') + f('M-6-3q-1-4 3-5h6q4 1 3 5v6H-6z', '#f8e0b0');
const supurge = (len) => ll(`M0 ${len}V-6`, WOOD, 3) + p('M-5-10h10l5 14q-10 4-20 0z', 'url(#gG)') + l('M-4-3l-2 7M0-3v8M4-3l2 7', '#b9793f', 1.4) + p('M-6-11h12v4H-6z', RED);
const redo = (x, y, r) => ll(`M${x - r} ${y - 3}a${r} ${r} 0 0 1 ${r * 1.75} ${-r * 0.45}M${x + r} ${y + 3}a${r} ${r} 0 0 1 ${-r * 1.75} ${r * 0.45}`, '#6cc04a', 3.4) + p(`M${x + r * 0.5} ${y - r * 0.95}l9 6 1-10z`, '#6cc04a', 1.5) + p(`M${x - r * 0.5} ${y + r * 0.95}l-9-6-1 10z`, '#6cc04a', 1.5);

const hero = (opts, towel, s = 1, x = 32, y = 26) => at(x, y + 3, s * 0.86, bust(towel, opts.wear) + head(opts));

const ICONS = {
  // Kaynaklar
  'stat-builders': at(27, 40, 1.12, head({ hat: HAT.baret, antenna: false, wings: false })) + at(53, 44, 1, ll('M0 14V-4', WOOD, 3) + p('M-8-12h15v8H-8z', 'url(#gM)')),
  'stat-bricks': at(18, 50, 1.02, brick()) + at(47, 50, 1.02, brick('#d9704c')) + at(32, 26, 1.1, brick()),
  'stat-soldiers': at(32, 37, 1.2, head({ hat: HAT.kepi, antenna: false })),
  'stat-weapons': at(32, 36, 1.35, ammo()),
  'stat-mages': at(32, 38, 1.15, head({ hat: HAT.ayna, antenna: false })),
  'stat-crystals': at(26, 24, 1.35, capsule(), -40) + at(42, 44, 1.2, capsule('#3f86d8'), 25) + pill(48, 17, 8) + pill(16, 49, 7, '#ffe45c'),
  'stat-castle': l('M25 9V2', INK, 2) + p('M26 2l11 3-11 3z', RED, 1.3) + tower(14, 12, 36, 4, 12),
  'stat-fence': wire(4, 16, 8) + wall(4, 18, 4, 4, 14, 10),
  // Tuğla kartları
  'card-siper': [[17, 48], [46, 48], [32, 33], [32, 50]].map(([x, y]) => at(x, y, 1, p('M-13-6q13-5 26 0 5 6 0 12-13 4-26 0-5-6 0-12z', '#cdb27a') + l('M-9-2q8-2 14 0', '#8f7440', 1.4) + p('M12-5l5-3v5z', '#cdb27a', 1.4))).join(''),
  'card-temel': p('M12 28h32l-5 30H17z', '#7d8894') + p('M9 24h38v7H9z', '#96a1ad') + p('M12 24q6-11 16-7 8-6 15 7z', CONCRETE) + l('M12 28Q28-6 44 28', INK, 1.7) + at(48, 22, 1, ll('M4 12L12 26', WOOD, 3) + p('M-10-6l14 6 2 12q-12-4-16-18z', 'url(#gM)')),
  'card-barikat': p('M8 30h9v28H8z', '#ff9ec4') + p('M5 22h15v11H5z', '#5a6672') + f(cd(12.5, 27, 2.6), '#ff5f9a') + p('M18 24h43v8H18z', '#ffffff') + f('M22 25h7v6h-7zM36 25h7v6h-7zM50 25h7v6h-7z', '#ff6fa3') + p('M53 32h5v26h-5z', 'url(#gM)') + heart(38, 46, 0.9),
  'card-devsirme': wall(3, 24, 3, 5, 11, 7) + p('M17 37h18v12H17z', '#4a2013', 1.5) + at(47, 27, 0.66, head({ look: [-3, 1] })) + ll('M50 41q-2 7-9 5', LIMB, 2.8) + at(31, 43, 0.72, brick('#e0784e')) + l('M40 33l4-3M39 54l5 2', INK, 1.8),
  'card-burc': p('M8 50h48v8H8z', CONCRETE) + p('M12 30h7v20h-7zM29 30h7v20h-7zM46 30h7v20h-7z', '#b9b3a6') + p('M6 23h52v8H6z', CONCRETE) + l('M12 23V8M18 23V12M30 23V7M36 23V11M48 23V8M53 23V12', '#8f4a2a', 2.2) + p('M20 36h8v7h-8z', RED, 1.4) + p('M37 36h8v9h-8z', BLUE, 1.4) + l('M19 36h27', INK, 1.3),
  'card-cirak': hero({ hat: HAT.baret }, '#ffb02e', 1.05, 28, 28) + arm('M38 52q10-2 11-9') + at(52, 32, 0.9, ll('M0 12V2', WOOD, 3) + p('M-8-12q8-6 16 0L4 3h-8z', 'url(#gM)')),
  'card-mancinik': ll('M14 50l14-22 14 22M8 50h44', WOOD, 4.4) + ll('M46 34L18 18', WOOD, 3.4) + p('M6 14h22q-2 9-11 9T6 14z', 'url(#gM)') + at(17, 10, 0.72, brick()) + p(cd(17, 52, 7), WOOD) + p(cd(43, 52, 7), WOOD) + f(cd(17, 52, 2.2) + cd(43, 52, 2.2), INK) + l('M34 12q8-3 13 2', INK, 1.7) + at(52, 22, 0.56, brick('#d9704c'), 28),
  'card-tassur': wire(3, 13, 8) + wall(3, 15, 4, 4, 14.5, 11),
  'card-ickale': l('M22 8V2M28 8V3M42 8V2', '#8f4a2a', 2.2) + tower(13, 12, 38, 5, 9.8, RED),
  'card-saray': l('M32 7V1', INK, 2) + p('M33 1l9 2.5-9 2.5z', RED, 1.2) + tower(20, 11, 24, 7, 7.2) + p(cd(9, 52, 5), '#6fae4e', 1.5) + p(cd(55, 52, 5), '#6fae4e', 1.5) + l('M9 57v4M55 57v4', '#7a5230', 2.4),
  // Cephane kartları
  'card-okcu': hero({ look: [2, -1] }, BLUE, 1, 22, 28) + arm('M33 50q11-4 14-14') + at(49, 26, 0.95, slingshot(), 12),
  'card-mizrakci': hero({ brow: 1, mouth: 'angry' }, '#5c8c42', 1, 25, 27) + at(53, 26, 0.95, `<g transform="translate(0 14) scale(1 -1)">${supurge(26)}</g>`) + arm('M36 51q9 0 15-8'),
  'card-akinci': p(cd(16, 51, 8), '#3b4048') + p(cd(50, 51, 8), '#3b4048') + f(cd(16, 51, 3) + cd(50, 51, 3), 'url(#gM)') + p('M10 44q0-9 9-9h16l4 9h6l4-16h-5v-4h9l3 21q-3 5-9 2H18q-7 1-8-3z', RED) + p('M3 20h17v15H3z', 'url(#gG)') + sign(11.5, 27.5, 0.6, RED) + at(31, 20, 0.62, head({ hat: HAT.kask, look: [2, 0] })) + ll('M36 34q5 1 8-4', LIMB, 2),
  'card-boluk': `<g id="yan">${at(13, 35, 0.64, bust('#3b4227', 'asker') + head({ hat: HAT.kepi, antenna: false, wings: false, fine: false }))}</g><use href="#yan" x="38"/>` + at(32, 34, 0.84, bust('#3b4227', 'asker') + head({ hat: HAT.kepi, brow: 1, mouth: 'shout', antenna: false, fine: false })),
  'card-acemi': hero({ hat: HAT.kepi, wear: 'asker', look: [-1, 1] }, '#3b4227', 1.05, 30, 27) + arm('M43 54q12-8 5-24'),
  'card-hucum': hero({ hat: HAT.kepi, wear: 'asker', mouth: 'shout', look: [2, 0] }, '#3b4227', 0.95, 22, 29) + p('M34 32l22-13v28L34 40z', 'url(#gG)') + p('M34 31h-5v10h5z', RED) + l('M59 25l4-3M60 33h4M59 41l4 3', INK, 2.2),
  'card-kundakci': hero({ wear: 'gomlek', mouth: 'shout', look: [0, -1] }, RED, 1.02, 32, 30),
  'card-yagmaci': hero({ look: [3, 1], hat: p('M-13-17q13-4 26 0l1 5q-14-4-28 0z', '#2c2440') }, '#2c2440', 0.95, 24, 26) + p('M38 30q-8 27 9 28t14-15q-3-10-13-13z', '#c79a5b') + ll('M40 30l10-2', '#8a5a2a', 2) + at(50, 45, 0.85, ekmek),
  'card-lagimci': p('M8 19Q32 2 56 19q-12-4-24-4T8 19z', RED) + f('M22 10q10-4 20 0l-2 6q-8-2-16 0z', 'url(#gG)') + l('M14 18l11 22M26 15l3 24M50 18L39 40M38 15l-3 24', '#6b7280', 1.4) + p(cd(22, 44, 11), 'url(#gM)', 1.5) + l('M14 44h16M22 36v16', '#5a6672', 1.5) + at(36, 44, 0.62, head({ hat: HAT.kask, antenna: false, wings: false })),
  'card-dev': star(50, 14, 13, '#fff3b0') + star(50, 14, 8, '#ff8a1f') + hero({ hat: HAT.kepi, wear: 'asker', look: [2, -1] }, '#3b4227', 0.92, 23, 32) + at(43, 29, 0.95, p('M-22-5h34v10h-34z', '#556330') + p('M12-7h5V7h-5z', '#3e4923') + l('M-14-5v10M4-5v10', INK, 1.3), -38) + arm('M33 54q9-3 9-17'),
  // İlaç kartları
  'card-tasbuyusu': p('M3 40h40v7H3z', '#d99a48') + at(13, 32, 0.72, brick()) + at(32, 32, 0.72, brick('#d9704c')) + at(22, 20, 0.72, brick()) + p('M43 24h11l7 10v13H43z', BLUE) + p('M47 27h6l4 7H47z', '#bfe3f2', 1.4) + p(cd(14, 50, 6), '#2f343b') + p(cd(50, 50, 6), '#2f343b') + f(cd(14, 50, 2.4) + cd(50, 50, 2.4), 'url(#gM)'),
  'card-demirbuyusu': at(32, 43, 1.12, ammo()) + at(32, 20, 0.84, ammo('#76884a')) + p('M8 57q-3-5 0-9 3 4 0 9zM55 57q-3-5 0-9 3 4 0 9z', '#ffd23f', 1.4),
  'card-kristalbuyusu': ll('M46 4v52M38 58h16M46 8H26', '#8a94a0', 2.4) + p('M16 9h20q3 0 3 3v22q0 8-9 9v4h-8v-4q-9-1-9-9V12q0-3 3-3z', '#eaf7fb') + f('M14.4 22h23.2v12q0 6-8 7.4h-7q-8.2-1.4-8.2-7.4z', '#72d4f0') + sign(26, 17, 0.5, RED) + l('M26 47q0 12-14 11', '#5fb6d6', 2.4),
  'card-toz': paper(l('M17 27h26M17 33h18', '#9fb3c4', 2) + `<g transform="rotate(-14 32 44)">${p('M16 38h32v12H16z', '#ffd9d2', 2.2)}${l('M21 44h22', RED, 3)}</g>`) + at(49, 50, 0.8, p('M-13-7h11l-3 6 4 8h-12zM3-7H13V7H4l-3-7z', BRICK)),
  'card-pas': at(30, 35, 1.18, ammo('#7b8560')) + cross(46, 46, 0.95),
  'card-karanlik': p('M17 18h26q4 3 4 9v26q0 5-5 5H18q-5 0-5-5V27q0-6 4-9z', '#f0b45c') + f('M16 30q0-6 4-9h4q-4 4-4 10v22h-4z', '#ffffff', 0.4) + p('M15 7h30v11H15z', '#ffffff') + l('M20 8v9M25 8v9M30 8v9M35 8v9M40 8v9', '#b9c3cc', 1.4) + p('M13 32h34v15H13z', '#ffffff', 1.6) + cross(47, 47),
  'card-kahin': hero({ hat: HAT.ayna, wear: 'duktur', look: [1, 0] }, RED, 1, 27, 27) + arm('M38 51q9 0 11-6') + at(52, 38, 0.9, p('M-9-13H9v26H-9z', '#b9793f') + p('M-6-9H6V9H-6z', PAPER, 1.3) + l('M-3-4h6M-3 0h6M-3 4h4', '#9fb3c4', 1.5)),
  'card-ejderha': l('M10 14h44M14 14v8M50 14v8', '#2c323b', 3.2) + p('M4 11h18v4H4zM42 11h18v4H42z', 'url(#gM)', 1.4) + p('M22 10h20v11H22z', '#3b424d', 1.6) + l('M22 21l-4 10M42 21l4 10', '#2c323b', 2.4) + at(32, 43, 0.68, head({ brow: 1, antenna: false, wings: false })),
  'card-ankakusu': heart(11, 14, 0.72) + heart(54, 18, 0.72) + star(54, 46, 5, '#ffd23f') + hero({ hamamsu: true, hat: HAT.fiyonk, wear: 'hamamsu' }, '#ff85b3', 1, 31, 31),
  'card-lanet': p('M20 26h24v31q0 3-3 3H23q-3 0-3-3z', '#7fbf4a') + p('M20 34h24v18H20z', PAPER, 1.6) + p('M22 18h20l2 8H20z', 'url(#gM)') + p('M27 10h12v8H27z', RED) + p('M25 41q0-6 7-6t7 6q0 3-2 4v4H27v-4q-2-1-2-4z', '#ffffff', 1.5) + f(cd(29.4, 41, 1.7) + cd(34.6, 41, 1.7), INK) + l('M22 12l-8-3M22 14H11M22 16l-8 4', '#b78cff', 2.5),
};

const wrap = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" stroke-linecap="round" stroke-linejoin="round">${defsFor(body)}${body}</svg>\n`;
const out = new URL('../public/icons/hamamcan3d/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const [name, body] of Object.entries(ICONS)) writeFileSync(new URL(`${name}.svg`, out), wrap(body));
console.log(`${Object.keys(ICONS).length} simge yazıldı (hamamcan3d)`);
