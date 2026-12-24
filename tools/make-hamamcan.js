// Hamamcan temasının simgelerini ve logosunu üretir: node tools/make-hamamcan.js
// Bütün çizimler buradaki ortak parçalardan kurulur; birini düzeltince hepsi değişir.
import { mkdirSync, writeFileSync } from 'node:fs';

const INK = '#3b1d10';
const SKIN = '#cf9166';
const BELLY = '#d9a673';
const WING = '#c9581f';
const LIMB = '#a9603a';
const COPPER = '#dd8f45';
const MARBLE = '#f6efe2';
const TILE = '#5cc3b8';
const SOAP = '#ff9db4';
const WOOD = '#b9793f';
const RED = '#e2473a';

// ---- Temel çizimler ----
const p = (d, fill, w = 2) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const f = (d, fill, o = 1) => `<path d="${d}" fill="${fill}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
const l = (d, color, w) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const ll = (d, color, w) => l(d, INK, w + 2.6) + l(d, color, w); // konturlu çizgi
const cd = (x, y, r, ry = r) => `M${x - r} ${y}a${r} ${ry} 0 1 0 ${2 * r} 0a${r} ${ry} 0 1 0 ${-2 * r} 0z`;
const at = (x, y, s, body, rot = 0) => `<g transform="translate(${x} ${y})${rot ? ` rotate(${rot})` : ''} scale(${s})">${body}</g>`;

// ---- Hamamcan ----
// Kafa: merkez (0,0). Tepesi dar, çenesi geniş; gözler iki yana fırlar, kanatlar baştan sarkar
function head({ look = [0, 0], brow = 0, mouth = 'grin', hat = '', antenna = true, wings = true, fine = true } = {}) {
  const side = (d, draw) => draw(d) + `<g transform="scale(-1 1)">${draw(d)}</g>`;
  const eye = (x) => p(cd(x, -7, 8.4), '#fffdf6', 1.8) + f(cd(x + look[0], -6.6 + look[1], 3), '#8c8040') + f(cd(x + look[0], -6.6 + look[1], 1.5), '#1a120c') + f(cd(x + look[0] - 1, -7.8 + look[1], 0.8), '#ffffff')
    + p(`M${x - 8.2}-9a8.4 8.4 0 0 1 16.4 0q-8.2-9.4-16.4 0z`, '#b87850', 1.3) // göz kapağı
    + l(`M${x - 6.4} 2.6q6.4 4 12.8 0`, '#8a4f33', 1.4); // göz torbası
  const teeth = 'M-9.4 8.6l5 1.3-.4 4.4-4.2-1zM4.4 9.9l5-1.3-.4 4.7-4.2 1z';
  const mouths = {
    grin: p('M-14.5 6Q0 14 14.5 6 13 18 0 18.4-13 18-14.5 6z', '#4a1512', 1.7) + f(teeth, '#fdf3d6') + f('M-3.6 18v-2.6h3V18zM.8 18v-2.8h3V18z', '#fdf3d6'),
    shout: p('M-10 5.4Q0 10 10 5.4 13 19 0 19.4-13 19-10 5.4z', '#4a1512', 1.7) + f('M-7 6.8l4.4 1.1v4l-4-.8zM2.6 7.9L7 6.8l-.4 4.3-4 .8z', '#fdf3d6') + f('M-4 19q4-4 8 0z', '#d9536a'),
    angry: p('M-11 13Q0 5 11 13 0 17-11 13z', '#4a1512', 1.7) + f('M-6 10.4l3.6-1.2v3.6l-3.4.4zM2.4 9.2L6 10.4l-.2 2.8-3.4-.4z', '#fdf3d6'),
  };
  const stubble = 'M-9 17.4h1v1.6h-1zM-6 19h1v1.6h-1zM-3 20h1v1.6h-1zM0 20.4h1V22H0zM3 20h1v1.6H3zM6 19h1v1.6H6zM9 17.2h1v1.6H9zM-12 14.6h1V16h-1zM11.6 14.4h1v1.4h-1z';
  return (wings ? side('M-9-13C-20-9-25 8-23 21q4 5 10-1L-7-2z', (d) => p(d, WING) + l('M-13-6q-6 11-6 25', '#8f3a12', 1.2)) : '')
    + (antenna ? ll('M-4-17q-2-12-15-15M4-17q2-12 15-15', '#9a3d1d', 1.2) : '')
    + p('M-10-15C-8-20.5 8-20.5 10-15 14-6 19 2 17.6 10 15.6 18.6 8 22 0 22S-15.6 18.6-17.6 10C-19 2-14-6-10-15z', SKIN)
    + f('M-16.6 11Q-14 20.6 0 21.4 14 20.6 16.6 11 12 19 0 19.2-12 19-16.6 11z', '#4a2c1c', 0.32) // kirli sakal
    + (fine ? f(stubble, '#3b2114', 0.75) + f('M-3-1h1.3v1.3H-3zM2 1h1.2v1.2H2zM-.6 3.4h1.2v1.2H-.6zM4.6 4h1.1v1.1H4.6zM-6 4.4h1.1v1.1H-6zM-1-5h1v1.4h-1zM.8-8.4h1V-7h-1zM-9.8 4.6h1v1h-1zM9 5h1v1H9z', '#7a432a', 0.8) + l('M-2-13q2 2 4 0M-1.6-10.6q1.6 1.4 3.2 0', '#8a4f33', 1.1) : '')
    + eye(-9.6) + eye(9.6)
    + (brow ? l(`M-17 ${-15 - brow}L-5 ${-13.4 + brow}M17 ${-15 - brow}L5 ${-13.4 + brow}`, INK, 2.8) : '')
    + mouths[mouth] + hat;
}
const camo = (d) => f(d, '#4b5631') ;
const HAT = {
  // Asker kepi
  kepi: p('M-13-14q-2-13 1-15 12-5 24 0 3 2 1 15-13 4-26 0z', '#7d8553') + camo('M-11-26q5 2 7-1 2 4-3 6-4 0-4-5zM2-29q6 0 5 5-4 2-6-1zM5-20q5-2 6 3l-5 1zM-9-17q4-3 7 0l-1 3-6-1z') + f('M-3-23q3-3 5 0t-3 4q-3-1-2-4z', '#b5ab78')
    + p('M-15-14q15-5 30 0 3 5 2 6-17-5-34 0-1-1 2-6z', '#636c40'),
  bowl: p('M-14-13Q-13-29 0-29T14-13q-14 5-28 0z', COPPER) + f('M-9-17q2-8 7-9-3 5-2 9z', '#ffffff', 0.45) + p(cd(0, -29, 2.2), COPPER, 1.6),
  cap: p('M-14-13q-3-16 14-16t14 16q-14 6-28 0z', '#8fdcf2') + f(cd(-6, -21, 1.9) + cd(3, -24, 1.9) + cd(8, -18, 1.9), '#ffffff') + p('M-15-14.6q15 6 30 0v3q-15 6-30 0z', '#ffffff', 1.6),
  turban: p('M-14-13q-4-14 7-16 7-4 14 0 11 2 7 16-14 6-28 0z', '#ffffff') + l('M-11-18q12 2 18-9M-3-13q10-1 15-8', '#c9b7e8', 1.9) + p(cd(0, -17, 2.7), '#8d5fd6', 1.6),
};
// Göğüs: boğumlu göbek, ince kollar, belde peştemal
const plates = f('M-6 24q2 1 4 0v3h-4zM4 29q2-1 4 1l-1 3H4zM-9 33q3-1 4 1l-1 2h-3z', '#8a5a38', 0.45) + l('M0 20v24M-12 26q12 3 24 0M-13.4 33q13 3 27 0', INK, 1.3);
const bust = (towel = RED, soldier = false) => p('M-12 18Q-24 26-22 48H22Q24 26 12 18z', WING)
  + ll('M-12 24l-9 6 3 8M12 24l9 6-3 8', LIMB, 1.8)
  + p('M-11 17q11 5 22 0 6 12 4 31h-30q-2-19 4-31z', soldier ? '#7d8553' : BELLY)
  + (soldier ? camo('M-11 24q5-3 8 1 0 5-5 5-5-1-3-6zM4 20q6 0 6 5-4 3-7 0zM3 32q5-3 9 1-1 5-6 5-5-2-3-6zM-10 35q4-2 6 1l-2 5-5-1z') + l('M0 20v22', INK, 1.3) + p('M-10 26h7v6h-7zM3 26h7v6H3z', '#8f9763', 1.2) : plates)
  + p('M-15 38q15 4 30 0l1 11h-32z', towel) + l('M-15 42.4q15 4 30.6 0', '#ffffff', 2);
const arm = (d) => ll(d, LIMB, 2.8);

// ---- Eşyalar (merkez 0,0) ----
const slipper = (c = RED) => p('M-15 5q-4-9 5-11 8-2 14 1 10 3 12 7 0 5-6 5H-10q-4 0-5-2z', '#4f7fd6') + p('M-1-8Q8-17 14-6l2 6Q8-4-2 0z', c) + l('M3-7q5-4 8 0', '#ffffff', 1.6);
const soap = (c = SOAP) => p('M-13-6h26q4 0 4 4v7q0 4-4 4h-26q-4 0-4-4v-7q0-4 4-4z', c) + f('M-12-3.5h15v2.4h-15z', '#ffffff', 0.6) + l('M-7 3q7 3 14 0', INK, 1.3);
const bubble = (x, y, r) => p(cd(x, y, r), '#c9f0f7', 1.6) + f(cd(x - r * 0.35, y - r * 0.35, r * 0.28), '#ffffff');
const steam = (x, y) => l(`M${x} ${y}q-4-4 0-8t0-8`, '#8fcfe0', 2.6);
const star = (x, y, r, c = '#ffd23f') => p(`M${x} ${y - r}l${r * 0.3} ${r * 0.7} ${r * 0.7} ${r * 0.3} ${-r * 0.7} ${r * 0.3} ${-r * 0.3} ${r * 0.7} ${-r * 0.3} ${-r * 0.7} ${-r * 0.7} ${-r * 0.3} ${r * 0.7} ${-r * 0.3}z`, c, 1.4);
const flame = (s = 1) => `<g transform="scale(${s})">${p('M0 12C-11 12-11 0-5-6q1 5 4 4-2-8 5-14 0 8 6 13C15 4 10 12 0 12z', '#ff8a1f')}${f('M0 10c-6 0-6-6-2-10 2 3 3 1 3-2 5 4 6 12-1 12z', '#ffe05a')}</g>`;
const brush = (len) => ll(`M0 ${len}V-6`, WOOD, 3) + p('M-9-14h18v8H-9z', WOOD) + l('M-7-16v-6M-3-16v-7M1-16v-7M5-16v-7M8-16v-6', INK, 2.4) + l('M-7-16v-5M-3-16v-6M1-16v-6M5-16v-6M8-16v-5', '#ffe9b0', 1.2);
const dome = (x, y, r, c) => p(`M${x - r} ${y}a${r} ${r * 1.05} 0 0 1 ${2 * r} 0z`, c) + f([[-0.5, -0.3], [0, -0.65], [0.45, -0.35], [-0.05, -0.25]].map(([a, b]) => cd(x + a * r, y + b * r, Math.max(1.3, r * 0.13))).join(''), '#fff3b0');
const arch = (x, y, w, h, c = '#5a3416') => p(`M${x - w / 2} ${y}v${-h + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y}z`, c, 1.6);
const tiles = (x, y, cols, rows, size) => Array.from({ length: cols * rows }, (_, i) => {
  const c = i % cols; const r = Math.floor(i / cols);
  return p(`M${x + c * size} ${y + r * size}h${size}v${size}h${-size}z`, (c + r) % 2 ? MARBLE : TILE, 1.8) + ((c + r) % 2 ? f(`M${x + (c + 0.5) * size} ${y + r * size + size * 0.25}l${size * 0.25} ${size * 0.25} ${-size * 0.25} ${size * 0.25} ${-size * 0.25} ${-size * 0.25}z`, '#4f7fd6') : '');
}).join('');
const simit = (x, y, r) => l(cd(x, y, r), INK, r * 0.95) + l(cd(x, y, r), '#d98a35', r * 0.62) + f([0, 1, 2, 3, 4, 5].map((i) => cd(x + Math.cos(i * 1.05) * r, y + Math.sin(i * 1.05) * r, 0.9)).join(''), '#fff0c4');
const tap = p('M-13-8h14q8 0 8 9v4H2v-3q0-2-3-2h-12z', COPPER) + p('M-7-14h8v6h-8z', COPPER) + p('M-12-19h18v5h-18z', RED) + p('M-18-11h5v11h-5z', '#c9ced6');
const redo = (x, y, r) => ll(`M${x - r} ${y - 3}a${r} ${r} 0 0 1 ${r * 1.75} ${-r * 0.45}M${x + r} ${y + 3}a${r} ${r} 0 0 1 ${-r * 1.75} ${r * 0.45}`, '#6cc04a', 3.4) + p(`M${x + r * 0.5} ${y - r * 0.95}l9 6 1-10z`, '#6cc04a', 1.6) + p(`M${x - r * 0.5} ${y + r * 0.95}l-9-6-1 10z`, '#6cc04a', 1.6);

const hero = (opts, towel, s = 1, x = 32, y = 26) => at(x, y + 3, s * 0.86, bust(towel, opts.soldier) + head(opts));

const ICONS = {
  // Kaynaklar
  'stat-builders': at(27, 38, 1.12, head({ hat: HAT.cap, antenna: false, wings: false })) + at(54, 46, 1, p('M-7-10q7-6 13 0v16q-6 4-13 0z', '#f2b33d') + l('M-7 2h13', INK, 1.4)),
  'stat-bricks': at(32, 48, 1.15, soap('#8fe0b0')) + at(22, 31, 1, soap()) + at(40, 16, 0.95, soap('#ffe08a')),
  'stat-soldiers': at(32, 37, 1.2, head({ hat: HAT.kepi, mouth: 'grin', antenna: false })),
  'stat-weapons': at(24, 24, 1.35, slipper(), -48) + at(40, 40, 1.35, slipper('#ffd23f'), 132),
  'stat-mages': at(32, 38, 1.15, head({ hat: HAT.turban, look: [0, -2], antenna: false })),
  'stat-crystals': bubble(24, 38, 17) + bubble(46, 25, 12) + bubble(47, 50, 8) + bubble(27, 12, 6),
  'stat-castle': dome(32, 28, 19, RED) + p('M10 28h44v30H10z', MARBLE) + f('M10 32h44v4H10z', TILE) + arch(32, 58, 13, 18) + arch(17, 52, 7, 10, '#ffd95a') + arch(47, 52, 7, 10, '#ffd95a'),
  'stat-fence': tiles(5, 14, 4, 3, 13.4),
  // Sabun kartları
  'card-siper': ll('M5 11h54', WOOD, 3.4) + p('M12 12h40v40l-5 3-5-3-5 3-5-3-5 3-5-3-5 3-5-3z', RED) + f('M12 20h40v4H12zM12 38h40v4H12z', '#ffffff') + f('M12 28h40v6H12z', '#ffd23f'),
  'card-temel': steam(20, 24) + steam(32, 18) + steam(44, 24) + p('M8 34l12-8h24l12 8v12l-12 9H20L8 46z', '#d9cdb8') + p('M8 34l12-8h24l12 8-12 8H20z', MARBLE) + l('M20 42v13M44 42v13', INK, 1.6) + f('M25 34l7-4 7 4-7 4z', TILE),
  'card-barikat': [[18, 47, 0], [46, 47, 0], [32, 28, 0]].map(([x, y]) => at(x, y, 1, p('M-14-6q14-5 28 0v5h-28z', WOOD) + p('M-12-1h7v9h-7zM5-1h7v9H5z', WOOD) + p('M-3-8q8-9 13 1l-1 3q-6-4-12 0z', RED, 1.8))).join(''),
  'card-devsirme': redo(32, 32, 23) + at(32, 32, 1, tiles(-9.5, -9.5, 2, 2, 9.5)),
  'card-burc': dome(32, 34, 24, '#e98a4a') + p('M6 34h52v8H6z', TILE) + p('M10 42h44v14H10z', MARBLE) + arch(32, 56, 9, 11) + l('M32 9V4', INK, 2.4) + p(cd(32, 5, 2.6), '#ffd23f', 1.6),
  'card-cirak': hero({ hat: HAT.cap }, '#f2b33d', 1.05, 29, 26) + arm('M42 50q8-2 10-9') + at(53, 34, 1, p('M-7-10q7-6 14 0v16q-7 4-14 0z', '#f2b33d') + l('M-7 1h14', INK, 1.4)),
  'card-mancinik': ll('M14 50l14-22 14 22M8 50h44', WOOD, 4.4) + ll('M46 34L18 18', WOOD, 3.4) + p('M8 13h18q-1 10-9 10T8 13z', COPPER) + at(17, 9, 0.6, soap()) + p(cd(17, 52, 7), WOOD) + p(cd(43, 52, 7), WOOD) + f(cd(17, 52, 2.2) + cd(43, 52, 2.2), INK) + l('M36 13q10-1 15 6', INK, 1.8) + at(54, 24, 0.5, soap(), 30),
  'card-tassur': tiles(4, 11, 4, 3, 14) + bubble(12, 8, 4) + bubble(52, 9, 5),
  'card-ickale': steam(12, 12) + steam(53, 12) + dome(32, 28, 16, RED) + p('M8 14h8v20H8zM49 14h8v20h-8z', '#c9684a') + p('M5 28h54v28H5z', MARBLE) + f('M5 32h54v5H5z', TILE) + arch(32, 56, 13, 17) + arch(15, 52, 8, 10, '#ffd95a') + arch(49, 52, 8, 10, '#ffd95a'),
  'card-saray': dome(32, 24, 15, '#ffd23f') + dome(13, 34, 10, TILE) + dome(51, 34, 10, TILE) + p('M3 34h20v24H3zM41 34h20v24H41z', MARBLE) + p('M17 24h30v34H17z', '#fff7e8') + f('M17 28h30v5H17z', RED) + arch(32, 58, 12, 18) + arch(10, 54, 7, 10, '#ffd95a') + arch(54, 54, 7, 10, '#ffd95a') + l('M32 8V3', INK, 2.4) + p(cd(32, 4, 2.6), '#ffd23f', 1.6),
  // Terlik kartları
  'card-okcu': hero({ look: [2, -1] }, RED, 1, 24, 28) + arm('M35 51q13-3 13-17') + at(49, 23, 0.85, slipper(), -40) + l('M57 34l4 4M52 40l3 5', INK, 2),
  'card-mizrakci': hero({ hat: HAT.kepi, soldier: true, brow: 1, mouth: 'angry' }, '#4f7fd6', 1, 27, 27) + at(53, 28, 0.95, brush(34)) + arm('M39 50q8 1 13-5'),
  'card-akinci': p('M8 44q-5-13 6-10 6 4 14 2 6-10 18-8 14 2 12 14-2 14-22 15T8 44z', '#ffd23f') + p(cd(48, 26, 10), '#ffd23f') + p('M57 24q8 0 5 5-5 2-7 1z', '#ff8a1f') + f(cd(50, 23, 2), INK) + f('M16 45q12 7 24 0-2 8-12 8t-12-8z', INK, 0.15) + at(24, 24, 0.62, head({ hat: HAT.kepi, look: [2, 0] })) + arm('M32 33q5 2 9 0'),
  'card-boluk': `<g id="yan">${at(13, 35, 0.64, bust('#4f7fd6', true) + head({ hat: HAT.kepi, antenna: false, fine: false }))}</g><use href="#yan" x="38"/>` + at(32, 34, 0.84, bust(RED, true) + head({ hat: HAT.kepi, brow: 1, mouth: 'shout', antenna: false, fine: false })),
  'card-acemi': hero({ hat: HAT.kepi, soldier: true, look: [-1, 1] }, '#6cc04a', 1.05, 30, 27) + arm('M43 54q12-8 5-24'),
  'card-hucum': hero({ hat: HAT.kepi, soldier: true, mouth: 'shout', look: [2, 0] }, RED, 0.95, 22, 29) + p('M34 32l22-13v28L34 40z', '#ffd23f') + p('M34 31h-5v10h5z', RED) + l('M59 25l4-3M60 33h4M59 41l4 3', INK, 2.2),
  'card-kundakci': p('M22 28h20q6 4 6 10v18q0 3-3 3H19q-3 0-3-3V38q0-6 6-10z', '#c8ec8a') + p('M16 40h32v12H16z', MARBLE) + f('M20 44h24v2H20zM24 48h16v2H24z', '#6cc04a') + p('M27 22h10v6H27z', '#ffd23f') + at(32, 13, 0.95, flame()),
  'card-yagmaci': hero({ look: [3, 1], hat: p('M-13-17q13-4 26 0l1 5q-14-4-28 0z', '#2c2440') }, '#2c2440', 0.95, 24, 26) + p('M38 30q-8 27 9 28t14-15q-3-10-13-13z', '#c79a5b') + ll('M40 30l10-2', '#8a5a2a', 2) + simit(50, 44, 5.4),
  'card-lagimci': p('M20 22q0-6 6-6h14q6 0 6 6v32q0 5-5 5H25q-5 0-5-5z', '#5fa8e6') + p('M17 34h32v7H17z', '#ffffff', 1.8) + p('M27 9h12v7H27z', '#8a94a0') + f('M24 21h4v11h-4z', '#ffffff', 0.45) + l('M39 11q9-6 13 1', INK, 2.6) + star(54, 15, 8, '#ff8a1f') + at(33, 49, 0.32, head({ antenna: false, wings: false, brow: 2, mouth: 'angry', fine: false })),
  'card-dev': p('M9 60q-4-22 12-26h22q16 4 12 26z', '#e8b184') + p('M12 50h40v11H12z', RED) + f('M12 54h40v3H12z', '#ffffff') + p('M18 18Q18 3 32 3t14 15q0 17-14 18-14-1-14-18z', '#f0bd90') + p('M20 22q12-5 24 0-1 8-7 7-5-3-5-3t-5 3q-6 1-7-7z', INK, 1) + f(cd(26, 16, 2) + cd(38, 16, 2), INK) + l('M22 11l7 2M42 11l-7 2', INK, 2.6) + l('M29 32h6', INK, 1.8) + at(56, 40, 0.8, slipper('#ffd23f'), -70),
  // Köpük kartları
  'card-tasbuyusu': at(20, 18, 0.8, soap(), -18) + at(45, 28, 0.8, soap('#8fe0b0'), 14) + at(24, 44, 0.8, soap('#ffe08a'), 8) + bubble(44, 9, 5) + bubble(50, 48, 7) + star(8, 34, 6) + star(37, 57, 5),
  'card-demirbuyusu': at(20, 20, 0.85, slipper(), 30) + at(45, 27, 0.85, slipper('#ffd23f'), -20) + at(24, 48, 0.85, slipper('#6cc04a'), 12) + star(46, 9, 6) + star(52, 48, 7) + star(7, 36, 5),
  'card-kristalbuyusu': at(32, 11, 0.7, tap) + l('M38 20v8', '#7fd3f0', 3.4) + bubble(20, 31, 8) + bubble(33, 28, 9) + bubble(46, 32, 7) + p('M6 34h52q-2 16-16 18H22Q8 50 6 34z', MARBLE) + f('M12 40h40l-1 4H14z', TILE) + p('M24 52h16l4 8H20z', MARBLE),
  'card-toz': p('M4 54q4-9 16-7 3-10 14-8 12-1 13 7 12 0 13 8-28 7-56 0z', '#ffc4d2') + at(32, 28, 1.15, p('M-13-7h24q6 0 5 6l-3 11q-2 5-5 0-3-4-6 1-3 6-7 0-4-4-8 0-4 2-5-3v-10q0-5 5-5z', SOAP) + f('M-10-4h14v2.4h-14z', '#ffffff', 0.6)) + l('M12 14l-5-5M32 10V3M52 14l5-5', INK, 2.4),
  'card-pas': at(19, 26, 1.15, p('M-15 5q-4-9 5-11 7-2 12 0l-3 5 5 3-3 5H-10q-4 0-5-2z', '#4f7fd6'), -12) + at(43, 40, 1.15, p('M-8-9l-3 5 5 4-3 6H9q6 0 6-5-3-7-13-10z', '#4f7fd6') + p('M-8-8Q3-16 8-5l2 6Q3-4-7 0z', RED), 16) + l('M33 14l3-8M42 18l7-5M22 48l-3 8', INK, 2.4),
  'card-karanlik': at(33, 28, 1.5, tap) + p('M46 45q5 8 0 11-6-2 0-11z', '#7fd3f0', 1.6) + p(cd(17, 48, 11), RED) + l('M12 43l10 10M22 43L12 53', '#ffffff', 3.4),
  'card-kahin': hero({ hat: HAT.turban, look: [2, 3] }, '#8d5fd6', 0.95, 27, 25) + p('M38 42h19q0 14-9 14T38 42z', MARBLE) + ll('M57 45q6 0 3 6l-4 1', MARBLE, 1.6) + f('M40 43h15q-1 4-7 4t-8-4z', '#4a2410') + p('M35 57h25v3H35z', MARBLE, 1.6) + steam(48, 38),
  'card-ejderha': p('M30 26Q12 2 3 10q-1 18 22 24zM34 26Q52 2 61 10q1 18-22 24z', '#e98a4a') + l('M27 27Q17 14 8 13M37 27Q47 14 56 13', '#a53f17', 1.6) + ll('M22 42l-8 6M42 42l8 6M24 50l-6 7M40 50l6 7', SKIN, 2) + p('M20 34q12-8 24 0 3 16-12 26-15-10-12-26z', BELLY) + l('M21 44q11 4 22 0M23 51q9 3 18 0', INK, 1.4) + at(32, 26, 0.8, head({ mouth: 'shout', wings: false })),
  'card-ankakusu': p('M24 32Q8 10 2 16q0 18 20 26zM40 32Q56 10 62 16q0 18-20 26z', '#ffffff') + f('M2 16q2-3 6-1-3 5 1 13-8-6-7-12zM62 16q-2-3-6-1 3 5-1 13 8-6 7-12z', '#8a94a0') + p('M20 36q12-12 24 0 2 14-6 22H26q-8-8-6-22z', '#ffffff') + p(cd(32, 20, 11), '#ffffff') + f(cd(28, 18, 2) + cd(36, 18, 2), INK) + l('M24 13l5 1M40 13l-5 1', INK, 2) + p('M27 23h10l-5 9z', '#ffb02e') + simit(32, 40, 7),
  'card-lanet': p('M20 26h24v31q0 3-3 3H23q-3 0-3-3z', '#7fbf4a') + p('M20 34h24v18H20z', MARBLE, 1.8) + p('M22 18h20l2 8H20z', '#8a94a0') + p('M27 10h12v8H27z', RED) + p('M25 41q0-6 7-6t7 6q0 3-2 4v4H27v-4q-2-1-2-4z', '#ffffff', 1.6) + f(cd(29.4, 41, 1.7) + cd(34.6, 41, 1.7), INK) + l('M22 12l-8-3M22 14H11M22 16l-8 4', '#b78cff', 2.6) + bubble(7, 8, 4) + bubble(6, 20, 3.4),
};

const wrap = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}</svg>\n`;
const out = new URL('../public/icons/hamamcan/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const [name, body] of Object.entries(ICONS)) writeFileSync(new URL(`${name}.svg`, out), wrap(body));
// Giriş ekranındaki logo
writeFileSync(new URL('../public/logo.svg', import.meta.url), wrap(hero({}, RED, 1, 27, 27) + arm('M37 51q13-2 14-14') + at(52, 29, 0.72, slipper('#ffd23f'), -50)));
console.log(`${Object.keys(ICONS).length} simge yazıldı`);
