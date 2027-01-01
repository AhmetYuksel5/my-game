// Her temanın kendi çizim dilinde (Pastel boya, Piksel, Vitray, Kâğıt, Osmanlı, Karınca, Şövalye)
// 38 özgün Hamamcan simgesi üretir: node tools/make-hamamcan-themes.js
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// ---- Renk yardımcıları ----
const clamp = (n, a = 0, b = 255) => Math.max(a, Math.min(b, Math.round(n)));
function parseHex(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
const toHex = (r, g, b) => '#' + [r, g, b].map((v) => clamp(v).toString(16).padStart(2, '0')).join('');
function mix(c1, c2, t) {
  const [r1, g1, b1] = parseHex(c1);
  const [r2, g2, b2] = parseHex(c2);
  return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

// ---- Tema paletleri ----
const PALETTES = {
  pastel: {
    ink: '#3a2a50', skin: '#f7c499', wing: '#eb8f52', limb: '#b06d4a',
    red: '#f0625d', blue: '#5cb3f2', green: '#65c97a', yellow: '#ffe05a',
    purple: '#c486f5', brick: '#e67c62', wood: '#c98e54', metal: '#b8d0e0',
    paper: '#fffdf7', concrete: '#ded8ca', dark: '#54456e', army: '#88b36b',
    floors: ['#ffefc4', '#ffd0c2', '#c8ecfa', '#ffe699', '#d2f2c4'],
    smile: true,
  },
  vitray: {
    ink: '#15131c', skin: '#d89054', wing: '#c45218', limb: '#7d3414',
    red: '#e3203a', blue: '#1d6de0', green: '#1ca65c', yellow: '#ffbe24',
    purple: '#8a3ef0', brick: '#d1431f', wood: '#a35824', metal: '#8ebcd6',
    paper: '#fff3d6', concrete: '#b5a898', dark: '#231e36', army: '#3c8549',
    floors: ['#ffd970', '#ff9468', '#68c8f5', '#f5b83d', '#68d488'],
  },
  kagit: {
    ink: '#4d4137', skin: '#d4a67c', wing: '#b86a42', limb: '#8c563a',
    red: '#c25447', blue: '#5889a8', green: '#729963', yellow: '#e8c468',
    purple: '#8e78ad', brick: '#bd654d', wood: '#a67b51', metal: '#b5bfc4',
    paper: '#f7eedc', concrete: '#d9ceb8', dark: '#524942', army: '#7d8a64',
    floors: ['#ebd8b7', '#dfb89d', '#b8cdd4', '#e8cf8e', '#c1d4b0'],
  },
  osmanli: {
    ink: '#1b2a6b', skin: '#e0ac7c', wing: '#c45828', limb: '#874324',
    red: '#d63a28', blue: '#2458c4', green: '#1f9982', yellow: '#f2c230',
    purple: '#6b4bc4', brick: '#c94c34', wood: '#9e6234', metal: '#98c8d4',
    paper: '#fbf7eb', concrete: '#e0e6e8', dark: '#1b2a6b', army: '#24826e',
    floors: ['#f7f0dc', '#f0c4b0', '#a8ded9', '#f5d982', '#c8e6d8'],
    ottoman: true,
  },
  karinca: {
    ink: '#4a2410', skin: '#e0a26c', wing: '#c44f1c', limb: '#823b1c',
    red: '#e8452f', blue: '#3a8ae0', green: '#58b338', yellow: '#ffca2c',
    purple: '#8a5cd6', brick: '#cc562b', wood: '#ad6b32', metal: '#b2c4d4',
    paper: '#fff6e0', concrete: '#dfd2b8', dark: '#4a2410', army: '#648f36',
    floors: ['#ffecc2', '#f7be96', '#b8e2f5', '#ffd878', '#c7eb9e'],
  },
  sovalye: {
    ink: '#2d2640', skin: '#d1986a', wing: '#b85626', limb: '#7d4426',
    red: '#c93c3c', blue: '#386ec4', green: '#458f48', yellow: '#ebb838',
    purple: '#7052bd', brick: '#b85238', wood: '#996438', metal: '#9db0c4',
    paper: '#f5efe0', concrete: '#c8c3b6', dark: '#302a42', army: '#5a7042',
    floors: ['#eddcb8', '#e3b596', '#b2cedb', '#ebd082', '#bfd4a9'],
  },
  piksel: {
    ink: '#1a1424', skin: '#dfa06b', wing: '#c44e1e', limb: '#7d3b1e',
    red: '#e03c3c', blue: '#3b6cd9', green: '#42a84b', yellow: '#ffd43b',
    purple: '#9252e0', brick: '#c95232', wood: '#a36432', metal: '#b8cad9',
    paper: '#fff8e8', concrete: '#cfc7b8', dark: '#241e33', army: '#5e8040',
    floors: ['#f5e0b8', '#ebb090', '#a8d8eb', '#f5d272', '#b8de98'],
  },
};

// ---- Stil motoru: her temaya özgü çizim dili ----
function makeStyle(themeId) {
  const C = PALETTES[themeId];
  const defs = new Map();
  let gradSeq = 0;

  const regGrad = (kind, color) => {
    const key = `${kind}:${color}`;
    if (defs.has(key)) return defs.get(key).id;
    const id = `${themeId[0]}${gradSeq++}`;
    let xml = '';
    if (kind === 'vitray') {
      const hi = mix(color, '#ffffff', 0.45);
      const lo = mix(color, '#160c2a', 0.36);
      xml = `<radialGradient id="${id}" cx=".4" cy=".35" r=".72"><stop offset="0" stop-color="${hi}"/><stop offset=".58" stop-color="${color}"/><stop offset="1" stop-color="${lo}"/></radialGradient>`;
    } else if (kind === 'osmanli') {
      const hi = mix(color, '#ffffff', 0.26);
      const lo = mix(color, '#2b1c12', 0.16);
      xml = `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset="1" stop-color="${lo}"/></linearGradient>`;
    } else if (kind === 'karinca') {
      const hi = mix(color, '#ffffff', 0.24);
      const lo = mix(color, '#4a2410', 0.2);
      xml = `<radialGradient id="${id}" cx=".34" cy=".28" r=".76"><stop offset="0" stop-color="${hi}"/><stop offset=".68" stop-color="${color}"/><stop offset="1" stop-color="${lo}"/></radialGradient>`;
    }
    defs.set(key, { id, xml });
    return id;
  };

  if (themeId === 'pastel') {
    defs.set('pat-sc', {
      id: 'sc',
      xml: '<pattern id="sc" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><path d="M0 2h6M0 5h6" stroke="#ffffff" stroke-width="1.2" opacity=".34"/></pattern>',
    });
  } else if (themeId === 'vitray') {
    defs.set('pat-gl', {
      id: 'gl',
      xml: '<pattern id="gl" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M0 0L14 14M14 0L7 7" stroke="#15131c" stroke-width=".9" opacity=".35"/></pattern>',
    });
  } else if (themeId === 'sovalye') {
    defs.set('pat-lp', {
      id: 'lp',
      xml: '<pattern id="lp" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 0L12 0L6 12z" fill="#ffffff" opacity=".14"/><path d="M12 0L12 12L6 12z" fill="#1b1230" opacity=".16"/></pattern>',
    });
  }

  // Temaya göre doldurulan şekil
  const p = (d, fill, w = 1.6) => {
    if (themeId === 'pastel') {
      const pale = mix(fill, '#ffffff', 0.16);
      return `<path d="${d}" fill="${pale}"/>`
        + `<path d="${d}" fill="url(#sc)"/>`
        + `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="${Math.max(1.4, w)}"/>`
        + `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width=".8" opacity=".55" transform="translate(.7 -.6)"/>`;
    }
    if (themeId === 'vitray') {
      const gid = regGrad('vitray', fill);
      return `<path d="${d}" fill="url(#${gid})" stroke="${C.ink}" stroke-width="${Math.max(2.1, w + 0.6)}"/>`
        + `<path d="${d}" fill="url(#gl)" stroke="none"/>`;
    }
    if (themeId === 'kagit') {
      const rim = mix(fill, '#ffffff', 0.48);
      return `<path d="${d}" transform="translate(1.2 1.6)" fill="#210" opacity=".16"/>`
        + `<path d="${d}" fill="${fill}" stroke="${rim}" stroke-width=".75"/>`;
    }
    if (themeId === 'osmanli') {
      const gid = regGrad('osmanli', fill);
      return `<path d="${d}" fill="url(#${gid})" stroke="${C.ink}" stroke-width="${Math.max(1.5, w)}"/>`;
    }
    if (themeId === 'karinca') {
      const gid = regGrad('karinca', fill);
      return `<path d="${d}" fill="url(#${gid})" stroke="${C.ink}" stroke-width="${Math.max(2.0, w + 0.4)}"/>`;
    }
    if (themeId === 'sovalye') {
      const edge = mix(fill, '#1b1230', 0.22);
      return `<path d="${d}" fill="${fill}" stroke="${edge}" stroke-width=".65"/>`
        + `<path d="${d}" fill="url(#lp)"/>`;
    }
    // piksel ara vektörü (sonradan 32x32 pikselleştirilir)
    return `<path d="${d}" fill="${fill}" stroke="${C.ink}" stroke-width="${Math.max(2.1, w + 0.4)}"/>`;
  };

  const f = (d, fill, o = 1) => `<path d="${d}" fill="${fill}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
  const l = (d, color, w) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
  const ll = (d, color, w) => (themeId === 'kagit'
    ? l(d, '#210', w + 1.4).replace('/>', ' opacity=".18" transform="translate(1 1.4)"/>') + l(d, color, w)
    : l(d, C.ink, w + (themeId === 'vitray' ? 2.6 : 2.0)) + l(d, color, w));
  const cd = (x, y, r, ry = r) => `M${x - r} ${y}a${r} ${ry} 0 1 0 ${2 * r} 0a${r} ${ry} 0 1 0 ${-2 * r} 0z`;
  const at = (x, y, s, body, rot = 0) => `<g transform="translate(${x} ${y})${rot ? ` rotate(${rot})` : ''} scale(${s})">${body}</g>`;

  // ---- Hamamcan kafa (temanın çizim diline göre karakterize!) ----
  function head({ look = [0, 0], brow = 0, mouth = 'grin', hat = '', antenna = true, wings = true } = {}) {
    const side = (d, draw) => draw(d) + `<g transform="scale(-1 1)">${draw(d)}</g>`;
    const eye = (x) => p(cd(x, -7, 8.2), '#ffffff', 1.5)
      + f(cd(x + look[0], -6.5 + look[1], 3.3), themeId === 'pastel' ? C.ink : '#6b7538')
      + f(cd(x + look[0], -6.5 + look[1], 1.6), '#140f0b')
      + f(cd(x + look[0] - 1.2, -8 + look[1], 1.15), '#ffffff')
      + (themeId === 'pastel' ? '' : p(`M${x - 8}-9.4a8.2 8.2 0 0 1 16 0q-8-8.5-16 0z`, mix(C.skin, C.limb, 0.45), 1.2));
    const teeth = 'M-8.8 8.4l4.5 1.2-.3 4-3.8-.9zM4.3 9.6l4.5-1.2-.3 4.2-3.8.9z';
    const mouths = {
      grin: themeId === 'pastel'
        ? l('M-11 8Q0 18 11 8', C.ink, 2.2) + f(cd(-11, 5, 2.7), '#ff78ad', 0.72) + f(cd(11, 5, 2.7), '#ff78ad', 0.72)
        : p('M-13.5 6Q0 13.5 13.5 6 12 17.5 0 18-12 17.5-13.5 6z', '#3a110e', 1.4) + f(teeth, '#f7eed6'),
      shout: p('M-9.5 5.4Q0 10 9.5 5.4 12 18.5 0 19-12 18.5-9.5 5.4z', '#3a110e', 1.4) + f('M-4 18q4-4 8 0z', '#e05870'),
      angry: p('M-10.5 12.5Q0 5 10.5 12.5 0 16.5-10.5 12.5z', '#3a110e', 1.4) + f('M-5.5 10l3.2-1v3.2l-3 .4zM2.3 9l3.2 1-.2 2.6-3-.4z', '#f7eed6'),
    };
    const gloss = themeId === 'karinca' ? f('M-7-15q7-3 12 1q-6-1-12-1z', '#ffffff', 0.55) : '';
    const ottoHat = !hat && C.ottoman ? p('M-9-17l2-11h14l2 11q-9 3-18 0z', C.red, 1.4) + l('M7-27q5 3 4 9', C.yellow, 1.8) : '';
    return (wings ? side('M-9-13C-20-9-25 8-23 21q4 5 10-1L-7-2z', (d) => p(d, C.wing)) : '')
      + (antenna ? ll('M-4-17q-2-12-15-15M4-17q2-12 15-15', C.limb, 1.4) : '')
      + p('M-10-15C-8-20.5 8-20.5 10-15 14-6 19 2 17.6 10 15.6 18.6 8 22 0 22S-15.6 18.6-17.6 10C-19 2-14-6-10-15z', C.skin)
      + gloss
      + eye(-9.4) + eye(9.4)
      + (brow ? l(`M-16.5 ${-15 - brow}L-5 ${-13.2 + brow}M16.5 ${-15 - brow}L5 ${-13.2 + brow}`, C.ink, 2.6) : l('M-15.5-15.5q5-2.2 9.5 0M15.5-15.5q-5-2.2-9.5 0', C.ink, 1.5))
      + mouths[mouth] + (hat || ottoHat);
  }

  const HAT = {
    kepi: p('M-13-14q-2-13 1-15 12-5 24 0 3 2 1 15-13 4-26 0z', C.ottoman ? C.red : C.army)
      + p(cd(0, -22, 3.2), C.yellow, 1.2)
      + p('M-15-14q15-5 30 0 3 5 2 6-17-5-34 0-1-1 2-6z', mix(C.ottoman ? C.red : C.army, '#000000', 0.22)),
    baret: p('M-13.5-14q0-14 13.5-14t13.5 14q-13 5-27 0z', C.yellow)
      + p('M-3-28.5h6v11h-6z', mix(C.yellow, '#ffffff', 0.3), 1.2)
      + p('M-16-14.5q16 6 32 0v3.4q-16 6-32 0z', mix(C.yellow, '#c46a00', 0.2), 1.4),
    ayna: p('M-13-17.5q13-4 26 0v3.5q-13-4-26 0z', C.paper, 1.4) + p(cd(0, -21, 5.8), C.metal, 1.5) + f(cd(-1.6, -22.6, 1.9), '#ffffff'),
    kask: p('M-14-12q-2-17 14-17t14 17q-14 5-28 0z', C.red) + p('M-12-13q12-6 24 0v4q-12-5-24 0z', '#9fd8f2', 1.4),
  };

  const torso = 'M-11 17q11 5 22 0 6 12 4 31h-30q-2-19 4-31z';
  const pants = (color) => p('M-15 38q15 4 30 0l1 11h-32z', color) + l('M-9 41v7M-3 42v6M3 42v6M9 41v7', '#ffffff', 1.4);
  const WEAR = {
    atlet: (c) => p(torso, C.paper) + pants(c),
    asker: (c) => p(torso, C.army) + p('M-10 26h7v6h-7zM3 26h7v6H3z', mix(C.army, '#ffffff', 0.16), 1.1) + p('M-15 39q15 4 30 0v4q-15 4-30.5 0z', c),
    duktur: () => p(torso, C.blue) + p('M-11 17l-3 9q-2 8-1 22h12L-3 21zM11 17l3 9q2 8 1 22H3L3 21z', C.paper) + l('M-7 19q-2 12 5 12M7 19q2 10-2 14', C.dark, 2) + p(cd(5, 35, 3), C.metal, 1.2),
  };
  const bust = (color = C.red, wear = 'atlet') => p('M-12 18Q-24 26-22 48H22Q24 26 12 18z', C.wing)
    + ll('M-12 24l-9 6 3 8M12 24l9 6-3 8', C.limb, 1.8) + WEAR[wear](color);
  const arm = (d) => ll(d, C.limb, 2.6);
  const hero = (opts, towel, s = 1, x = 32, y = 26) => at(x, y + 3, s * 0.86, bust(towel, opts.wear) + head(opts));

  const slingshot = () => ll('M0 14V2M0 2l-9-13M0 2l9-13', C.wood, 3.2) + l('M-9-11l9 13 9-13', C.yellow, 1.8) + p(cd(0, 2, 4.2), C.metal, 1.5);
  const brick = (c = C.brick) => p('M-14-4l6-6h21l-5 6z', mix(c, '#ffffff', 0.28)) + p('M8-4l5-6v12l-5 7z', mix(c, '#200a04', 0.28)) + p('M-14-4H8V9h-22z', c)
    + f([-12, -5, 2].flatMap((x) => [-2, 3.8].map((y) => `M${x} ${y}h4.4v3.4h-4.4z`)).join(''), mix(c, '#1c0802', 0.52));
  const tower = (x, top, w, n, h, roof = C.blue) => Array.from({ length: n }, (_, i) => {
    const y = top + i * h;
    const last = i === n - 1;
    return p(`M${x} ${y}h${w}v${h}h${-w}z`, C.floors[(n - 1 - i) % 5], 1.5)
      + (last ? p(`M${x + w / 2 - 3} ${y + 2.5}h6v${h - 2.5}h-6z`, C.wood, 1.3)
        : f([0.14, 0.43, 0.72].map((k) => `M${(x + w * k).toFixed(1)} ${y + 2.6}h${(w * 0.16).toFixed(1)}v${h - 5.6}h${(-w * 0.16).toFixed(1)}z`).join(''), themeId === 'vitray' ? C.yellow : C.blue)
          + l(`M${i % 2 ? x - 2.5 : x + w - 8} ${y + h - 2.4}h10.5`, roof, 2.5));
  }).join('') + p(`M${x - 3} ${top - 5}h${w + 6}v5.5h${-w - 6}z`, roof, 1.6);

  const potion = (c = C.purple) => p('M-4.5-16h9v10l10 15q4 9-6 10h-17q-10-1-6-10l10-15z', '#eefbff')
    + f('M-7.6-.2h15.2l6 9.4q2.6 6.4-5 7.3h-17.2q-7.6-.9-5-7.3z', c)
    + f(cd(-4, 9, 2.3) + cd(4, 5, 1.6), '#ffffff', 0.75)
    + p('M-6-18.5h12v4H-6z', '#eefbff', 1.5) + p('M-4-23.5h8v5.5h-8z', C.wood, 1.5);

  const wall = (x, y, cols, rows, w, h) => p(`M${x} ${y}h${cols * w}v${rows * h}h${-cols * w}z`, C.brick)
    + l(Array.from({ length: rows }, (_, j) => `M${x} ${y + j * h}h${cols * w}` + Array.from({ length: cols }, (_, i) => `M${x + i * w + (j % 2 ? w / 2 : w)} ${y + j * h}v${h}`).slice(0, j % 2 ? cols : cols - 1).join('')).join(''), C.ink, 1.3);
  const ivy = (x, y, w) => [0.1, 0.3, 0.55, 0.8, 0.92].map((k, i) => p(cd(x + w * k, y + (i % 2 ? 4 : 1), 3.6), i % 2 ? C.green : mix(C.green, '#ffffff', 0.2), 1.1)).join('');
  const star = (x, y, r, c = C.yellow) => p(`M${x} ${y - r}l${r * 0.3} ${r * 0.7} ${r * 0.7} ${r * 0.3} ${-r * 0.7} ${r * 0.3} ${-r * 0.3} ${r * 0.7} ${-r * 0.3} ${-r * 0.7} ${-r * 0.7} ${-r * 0.3} ${r * 0.7} ${-r * 0.3}z`, c, 1.2);
  const ekmek = p('M-9-4q-3-7 5-8h8q8 1 5 8v10H-9z', C.yellow) + f('M-6-3q-1-4 3-5h6q4 1 3 5v6H-6z', C.paper);
  const supurge = (len) => ll(`M0 ${len}V-6`, C.wood, 3) + p('M-5-10h10l5 14q-10 4-20 0z', C.yellow) + p('M-6-11h12v4H-6z', C.red);
  const MASKE = p('M-13-14q-1-14 13-14t13 14z', C.dark) + p('M-15-16q15-5 30 0v4q-15-5-30 0z', C.red, 1.5)
    + `<path fill-rule="evenodd" d="M-19.5-11q19.5-5 39 0l1 8q-9 7-16 2.5-4.5-3-9 0-7 4.5-16-2.5z${cd(-9.4, -7, 6.4)}${cd(9.4, -7, 6.4)}" fill="${C.dark}"/>`;
  const gun = () => p('M-17-10h34v9h-3l-4 4h-20l-7-4z', C.metal) + p('M-16 0h12l-4 17h-12z', C.wood) + l('M-3 4q1 7 7 6 4-1 3-6', C.ink, 2) + p('M17-8h3v5h-3z', C.dark, 1.3);
  const balyoz = () => ll('M0 20V-10', C.wood, 3.4) + p('M-12-20h24v11h-24z', C.metal) + p('M-14-21.5h4v14h-4zM10-21.5h4v14h-4z', mix(C.metal, '#ffffff', 0.28), 1.4);
  const alev = (x, y, k) => at(x, y, k, p('M0 0c-9 0-11-9-5-16 1 4 3 4 3 0 0-6 3-9 6-13 0 8 9 11 8 19-1 6-6 10-12 10z', C.red, 1.5) + f('M0-2c-4 0-5-5-2-8 2-2 2-4 2-6 3 4 6 6 5 10-1 3-3 4-5 4z', C.yellow));
  const kir = (body) => `<g transform="rotate(-14 20 46)">${at(20, 45, 0.9, body)}</g>` + l('M33 36l-4 7 5 4-3 8', '#ffffff', 3.8) + l('M33 36l-4 7 5 4-3 8', C.ink, 1.6) + at(44, 22, 0.86, balyoz(), 52);

  const ICONS = {
    'stat-builders': at(27, 40, 1.12, head({ hat: HAT.baret, antenna: false, wings: false })) + at(53, 44, 1, ll('M0 14V-4', C.wood, 3) + p('M-8-12h15v8H-8z', C.metal)),
    'stat-bricks': at(18, 50, 1.02, brick()) + at(47, 50, 1.02, brick(mix(C.brick, C.yellow, 0.22))) + at(32, 26, 1.1, brick()),
    'stat-soldiers': at(32, 37, 1.2, head({ hat: HAT.kepi, antenna: false })),
    'stat-weapons': at(32, 30, 1.5, gun(), -6),
    'stat-mages': at(32, 38, 1.15, head({ hat: HAT.ayna, antenna: false })),
    'stat-crystals': at(32, 36, 1.4, potion()),
    'stat-castle': l('M25 9V2', C.ink, 2) + p('M26 2l11 3-11 3z', C.red, 1.3) + tower(14, 12, 36, 4, 12),
    'stat-fence': wall(4, 20, 4, 4, 14, 10) + p('M2 16h60v6H2z', C.concrete) + ivy(4, 17, 56),
    'card-siper': wall(5, 36, 4, 3, 13.5, 7) + p('M3 31h58v6H3z', C.concrete) + ivy(5, 32, 54),
    'card-temel': at(18, 51, 1.05, brick()) + at(46, 51, 1.05, brick(mix(C.brick, C.yellow, 0.22))) + p('M5 36q27-5 54 0v5H5z', C.concrete, 1.7) + p('M10 33l28-15 6 11z', C.metal) + ll('M47 15l10-7', C.wood, 4.5),
    'card-barikat': wall(6, 24, 4, 5, 13, 7) + p('M4 19h56v6H4z', C.concrete) + ivy(6, 20, 52),
    'card-devsirme': wall(3, 24, 3, 5, 11, 7) + p('M17 37h18v12H17z', C.dark, 1.4) + at(47, 27, 0.66, head({ look: [-3, 1] })) + ll('M50 41q-2 7-9 5', C.limb, 2.8) + at(31, 43, 0.72, brick(mix(C.brick, C.yellow, 0.2))),
    'card-burc': tower(13, 32, 38, 2, 14) + `<g transform="rotate(-4 32 28)">${wall(13, 14, 3, 3, 11, 5)}${p('M20 18h7v8h-7zM34 18h7v11h-7z', C.dark, 1.4)}${p('M8 9l44-3v5L8 14z', C.metal)}</g>` + l('M15 6V2M20 6V1M44 4V1M48 4V2', C.wood, 2),
    'card-cirak': hero({ hat: HAT.baret }, C.yellow, 1.05, 28, 28) + arm('M38 52q10-2 11-9') + at(52, 32, 0.9, ll('M0 12V2', C.wood, 3) + p('M-8-12q8-6 16 0L4 3h-8z', C.metal)),
    'card-mancinik': ll('M14 50l14-22 14 22M8 50h44', C.wood, 4.4) + ll('M46 34L18 18', C.wood, 3.4) + p('M6 14h22q-2 9-11 9T6 14z', C.metal) + at(17, 10, 0.72, brick()) + p(cd(17, 52, 7), C.wood) + p(cd(43, 52, 7), C.wood) + at(52, 22, 0.56, brick(), 28),
    'card-tassur': wall(3, 15, 4, 4, 14.5, 11) + p('M1 11h62v6H1z', C.concrete) + ivy(3, 13, 58),
    'card-ickale': l('M22 8V2M28 8V3M42 8V2', C.wood, 2.2) + tower(13, 12, 38, 5, 9.8, C.red),
    'card-saray': l('M32 7V1', C.ink, 2) + p('M33 1l9 2.5-9 2.5z', C.red, 1.2) + tower(20, 11, 24, 7, 7.2) + p(cd(9, 52, 5), C.green, 1.5) + p(cd(55, 52, 5), C.green, 1.5) + l('M9 57v4M55 57v4', C.wood, 2.4),
    'card-okcu': hero({ look: [2, -1] }, C.blue, 1, 22, 28) + arm('M33 50q11-4 14-14') + at(49, 26, 0.95, slingshot(), 12),
    'card-mizrakci': `<g transform="translate(16 42) scale(.62)"><g id="h">${head({ look: [1, 1], wings: false })}</g></g><use href="#h" transform="translate(36 47) scale(.56)"/><use href="#h" transform="translate(53 53) scale(.4)"/>` + at(34, 12, 0.72, supurge(26)) + ll('M49 45l3-9', C.dark, 2) + p(cd(54, 30, 6.2), C.metal),
    'card-akinci': p(cd(14, 52, 6.5), C.dark) + p(cd(50, 52, 6.5), C.dark) + p('M12 49h38v5H12z', C.yellow) + ll('M47 48l-4-27h-7', C.blue, 3) + at(28, 28, 0.64, head({ hat: HAT.kask, look: [2, 0], wings: false })) + ll('M33 41l9-10', C.limb, 2.4),
    'card-boluk': p(cd(14, 52, 7.5), C.dark) + p(cd(50, 52, 7.5), C.dark) + p('M10 46q6-9 18-9h16l6 9z', C.red) + `<g transform="translate(18 28) scale(.44)"><g id="h">${head({ hat: HAT.kepi, antenna: false, wings: false })}</g></g><use href="#h" transform="translate(32 25) scale(.48)"/><use href="#h" transform="translate(45 29) scale(.46)"/>`,
    'card-acemi': hero({ hat: HAT.kepi, wear: 'asker', look: [-1, 1] }, C.army, 1.05, 30, 27) + arm('M43 54q12-8 5-24'),
    'card-hucum': p('M6 37l7-14h28l9 14h8v14H6z', C.blue) + p('M15 26h11v10H15zM29 26h10v10H29z', '#d8f2ff', 1.3) + `<g transform="translate(21 30) scale(.34)"><g id="h">${head({ hat: HAT.kepi, antenna: false, wings: false })}</g></g><use href="#h" transform="translate(34 30) scale(.34)"/>` + p(cd(17, 52, 7), C.dark) + p(cd(47, 52, 7), C.dark) + p(cd(57, 42, 2.8), C.yellow),
    'card-kundakci': alev(14, 46, 1.25) + alev(32, 42, 1.5) + alev(50, 46, 1.25) + at(15, 51, 0.8, brick()) + at(50, 48, 0.62, potion()) + at(32, 48, 0.72, gun()),
    'card-yagmaci': hero({ look: [3, 1], hat: MASKE }, C.dark, 0.95, 24, 26) + p('M38 30q-8 27 9 28t14-15q-3-10-13-13z', C.wood) + at(50, 45, 0.85, ekmek),
    'card-lagimci': p('M8 19Q32 2 56 19q-12-4-24-4T8 19z', C.red) + f('M22 10q10-4 20 0l-2 6q-8-2-16 0z', C.yellow) + l('M14 18l11 22M26 15l3 24M50 18L39 40M38 15l-3 24', C.dark, 1.4) + p(cd(22, 44, 11), C.metal, 1.5) + at(36, 44, 0.62, head({ hat: HAT.kask, antenna: false, wings: false })),
    'card-dev': p('M4 18q0-4 4-4h48q4 0 4 4v28H4z', C.green) + p('M4 37h56v5H4z', C.yellow, 1.2) + [10, 25, 40].map((x) => p(`M${x} 20h12v13H${x}z`, '#d8f4ff', 1.2)).join('') + `<g transform="translate(16 26) scale(.28)"><g id="h">${head({ hat: HAT.kepi, antenna: false, wings: false })}</g></g><use href="#h" transform="translate(31 26) scale(.28)"/><use href="#h" transform="translate(46 26) scale(.28)"/>` + p(cd(16, 49, 6.5), C.dark) + p(cd(48, 49, 6.5), C.dark),
    'card-tasbuyusu': at(22, 27, 0.68, brick()) + at(40, 27, 0.68, brick(mix(C.brick, C.yellow, 0.22))) + at(31, 15, 0.68, brick()) + ll('M4 31l12 4', C.wood, 3) + p('M12 33h40l-8 15H21z', C.green) + ll('M22 48l-3 10', C.dark, 2.4) + p(cd(46, 52, 7), C.dark) + f(cd(46, 52, 3), C.yellow),
    'card-demirbuyusu': at(26, 22, 0.9, gun(), -28) + at(40, 24, 0.9, gun(), -8) + p('M7 34h50v24H7z', C.army) + l('M7 42h50M7 50h50', C.ink, 1.5) + p('M11 33h6v26h-6zM47 33h6v26h-6z', mix(C.army, '#000000', 0.2), 1.5),
    'card-kristalbuyusu': ll('M46 4v52M38 58h16M46 8H26', C.metal, 2.4) + p('M16 9h20q3 0 3 3v22q0 8-9 9v4h-8v-4q-9-1-9-9V12q0-3 3-3z', '#eaf7fb') + f('M14.4 22h23.2v12q0 6-8 7.4h-7q-8.2-1.4-8.2-7.4z', C.blue) + l('M26 47q0 12-14 11', C.blue, 2.4),
    'card-toz': kir(at(3, 0, 1.25, brick())),
    'card-pas': kir(gun()),
    'card-karanlik': kir(at(4, -2, 0.95, potion())),
    'card-kahin': hero({ hat: HAT.ayna, wear: 'duktur', look: [1, 0] }, C.red, 1, 27, 27) + arm('M38 51q9 0 11-6') + at(52, 38, 0.9, p('M-9-13H9v26H-9z', C.wood) + p('M-6-9H6V9H-6z', C.paper, 1.3)),
    'card-ejderha': l('M10 14h44M14 14v8M50 14v8', C.dark, 3.2) + p('M4 11h18v4H4zM42 11h18v4H42z', C.metal, 1.4) + p('M22 10h20v11H22z', C.dark, 1.6) + l('M22 21l-4 10M42 21l4 10', C.dark, 2.4) + at(32, 43, 0.68, head({ brow: 1, antenna: false, wings: false })),
    'card-ankakusu': tower(8, 12, 30, 6, 8) + at(47, 44, 0.95, potion()) + star(44, 8, 5, C.purple) + star(55, 16, 3.6, C.yellow),
    'card-lanet': p('M20 26h24v31q0 3-3 3H23q-3 0-3-3z', C.green) + p('M20 34h24v18H20z', C.paper, 1.5) + p('M22 18h20l2 8H20z', C.metal) + p('M27 10h12v8H27z', C.red) + p('M25 41q0-6 7-6t7 6q0 3-2 4v4H27v-4q-2-1-2-4z', '#ffffff', 1.4) + f(cd(29.4, 41, 1.6) + cd(34.6, 41, 1.6), C.ink) + l('M22 12l-8-3M22 14H11M22 16l-8 4', C.purple, 2.4),
  };

  // Temaya özgü arka plan / çerçeve dokunuşu
  const decorate = (body) => {
    if (themeId === 'pastel') {
      return `<g transform="translate(2 2) scale(.94)" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
    }
    if (themeId === 'kagit') {
      // Makasla kesilmiş kağıt madalyon tabanı + çift gölge
      const cut = 'M58,36 52,48 43,57 31,58 19,55 11,45 7,33 9,20 18,11 30,6 43,8 54,15 59,25Z';
      return `<path d="${cut}" transform="translate(1.8 2.2)" fill="#210" opacity=".14"/><path d="${cut}" transform="translate(.9 1.2)" fill="#210" opacity=".24"/><path d="${cut}" fill="#e6d9be" stroke="#f7f0e0" stroke-width=".8"/><g transform="translate(3.5 3.5) scale(.89)" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
    }
    if (themeId === 'vitray') {
      return `<g transform="translate(1.5 1.5) scale(.95)" stroke-linecap="round" stroke-linejoin="round"><circle cx="32" cy="32" r="29" fill="#5e4eb8" stroke="#15131c" stroke-width="2.4"/><path d="M32 3L32 61M3 32L61 32M11 11L53 53M53 11L11 53" stroke="#15131c" stroke-width="1.2" opacity=".45"/><circle cx="32" cy="32" r="25" fill="#ffd978" opacity=".26"/>${body}</g>`;
    }
    if (themeId === 'sovalye') {
      return `<ellipse cx="33" cy="57" rx="22" ry="5" fill="#1b1230" opacity=".24"/><g transform="translate(1.5 0.5) scale(.95)" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
    }
    if (themeId === 'osmanli') {
      return `<g transform="translate(2 2) scale(.93)" stroke-linecap="round" stroke-linejoin="round"><path d="M32 3L59 18v28L32 61 5 46V18z" fill="#e6f5f2" stroke="#1b2a6b" stroke-width="1.8" opacity=".75"/>${body}</g>`;
    }
    return `<g transform="translate(1.5 1.5) scale(.95)" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
  };

  const wrap = (body) => {
    const inner = decorate(body);
    const usedDefs = [...defs.values()].filter(({ id }) => inner.includes(`url(#${id})`)).map(({ xml }) => xml).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${usedDefs ? `<defs>${usedDefs}</defs>` : ''}${inner}</svg>\n`;
  };

  return { ICONS, wrap };
}

// ---- Vektör temaları üret (pastel, vitray, kagit, osmanli, karinca, sovalye) ----
for (const themeId of ['pastel', 'vitray', 'kagit', 'osmanli', 'karinca', 'sovalye']) {
  const { ICONS, wrap } = makeStyle(themeId);
  const out = new URL(`../public/icons/hamamcan-${themeId}/`, import.meta.url);
  mkdirSync(out, { recursive: true });
  for (const [name, body] of Object.entries(ICONS)) {
    writeFileSync(new URL(`${name}.svg`, out), wrap(body));
  }
  console.log(`${Object.keys(ICONS).length} simge yazıldı (hamamcan-${themeId})`);
}

// ---- Gerçek 32x32 piksel sanat üret (hamamcan-piksel): Chrome ile 32x32'ye çiz, retro palete oturt, SVG crispEdges yaz ----
const tmp = mkdtempSync(join(tmpdir(), 'hc-pix-'));
try {
  const { ICONS, wrap } = makeStyle('piksel');
  const names = Object.keys(ICONS);
  const cols = 8;
  const rows = Math.ceil(names.length / cols);
  const cell = 32;
  const cellsHtml = names.map((name, idx) => {
    const x = (idx % cols) * cell;
    const y = Math.floor(idx / cols) * cell;
    const svg = wrap(ICONS[name]).replace('<svg ', `<svg width="${cell}" height="${cell}" `);
    return `<div style="position:absolute;left:${x}px;top:${y}px;width:${cell}px;height:${cell}px">${svg}</div>`;
  }).join('');
  const htmlPath = join(tmp, 'sheet.html');
  const pngPath = join(tmp, 'sheet.png');
  writeFileSync(htmlPath, `<!doctype html><html><body style="margin:0;background:transparent;overflow:hidden;position:relative;width:${cols * cell}px;height:${rows * cell}px">${cellsHtml}</body></html>`);
  execFileSync('google-chrome', [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--default-background-color=00000000',
    `--window-size=${cols * cell},${rows * cell}`,
    `--screenshot=${pngPath}`,
    `file://${htmlPath}`,
  ], { stdio: 'ignore' });

  const outDir = new URL('../public/icons/hamamcan-piksel/', import.meta.url).pathname;
  mkdirSync(outDir, { recursive: true });
  const py = `
import json, sys
from PIL import Image

img = Image.open(sys.argv[1]).convert('RGBA')
names = json.loads(sys.argv[2])
out_dir = sys.argv[3]
cols = ${cols}
cell = ${cell}

# Retro piksel paleti
PALETTE = [
  (26,20,36), (255,255,255), (255,246,224), (218,208,188),
  (223,160,107), (196,78,30), (125,59,30), (163,100,50),
  (224,60,60), (170,36,42), (59,108,217), (140,210,242),
  (66,168,75), (94,128,64), (255,212,59), (235,152,42),
  (146,82,224), (201,82,50), (160,178,196), (92,102,118),
  (245,224,184), (235,176,144),
]
def nearest(r, g, b):
  best = min(PALETTE, key=lambda c: (c[0]-r)**2 + (c[1]-g)**2 + (c[2]-b)**2)
  return '#%02x%02x%02x' % best

for idx, name in enumerate(names):
  ox = (idx % cols) * cell
  oy = (idx // cols) * cell
  by_color = {}
  for y in range(cell):
    x = 0
    while x < cell:
      r, g, b, a = img.getpixel((ox + x, oy + y))
      if a < 110:
        x += 1
        continue
      col = nearest(r, g, b)
      x0 = x
      x += 1
      while x < cell:
        r2, g2, b2, a2 = img.getpixel((ox + x, oy + y))
        if a2 < 110 or nearest(r2, g2, b2) != col:
          break
        x += 1
      by_color.setdefault(col, []).append(f'M{x0*2} {y*2}h{(x-x0)*2}v2h-{(x-x0)*2}z')
  paths = ''.join(f'<path fill="{c}" d="{"".join(ds)}"/>' for c, ds in by_color.items())
  svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g shape-rendering="crispEdges">{paths}</g></svg>\\n'
  with open(f'{out_dir}/{name}.svg', 'w') as f:
    f.write(svg)
print(f'{len(names)} simge yazıldı (hamamcan-piksel)')
`;
  execFileSync('python3', ['-c', py, pngPath, JSON.stringify(names), outDir], { stdio: 'inherit' });
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
