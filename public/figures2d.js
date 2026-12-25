// 2B çizimler. Aynı geometri, temanın `style` alanına göre farklı çizim diliyle çıkar.
// (0,0) figürün ayaklarının bastığı noktadır, yüz sağa bakar.
import { GROUND } from './layout.js';

// Doku ve parlaklık tanımları; sahnenin <defs> bölümüne girer
export const DEFS = `
  <pattern id="ov-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 1h5" stroke="#1d1611" stroke-width="1" opacity=".42"/></pattern>
  <pattern id="ov-scribble" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-42)"><path d="M0 2q3.5 2 7 0" stroke="#fff" stroke-width="1.6" fill="none" opacity=".55"/></pattern>
  <linearGradient id="ov-sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".65"/><stop offset=".38" stop-color="#fff" stop-opacity=".05"/><stop offset=".5" stop-color="#fff" stop-opacity=".4"/><stop offset=".62" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
  <radialGradient id="ov-glass" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".55" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient>`;

const SKIN = '#f0c9a0';
const WOOD = '#7a4e2d';
const STEEL = '#dfe6ee';
const GOLD = '#f2c230';
const ROACH = '#cf9166';
const LIMB = '#a9603a';
const WINGS = '#c9581f';

// Ağaç baskıda yalnızca mürekkep, kâğıt ve al vardır
function printColor(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const light = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
  if (r > 150 && r - g > 50 && r - b > 60) return '#c23b22';
  return light < 0.36 ? '#3a2d22' : '#efdcb4';
}

export function createArt(theme) {
  const { kind, style, me, foe, land } = theme;
  const { line: w, ink = '#000', neon } = style;
  const keep = new Set([...Object.values(me), ...Object.values(foe), ...Object.values(land).flat()]);
  const tone = (c) => (style.print && !keep.has(c) && c.length === 7 ? printColor(c) : c);

  // ---- Piksel çizimi: şekil ızgaraya oturtulur, kenar kareleri koyulaşır ----
  const pixelCache = new Map();
  const ctx = style.pixel && document.createElement('canvas').getContext('2d');
  let area = { x0: -90, x1: 90, y0: -110, y1: 40, cell: 2.5 };
  function pixels(d, fill, stroke = 0) {
    const key = `${d}|${stroke}|${area.cell}`;
    if (!pixelCache.has(key)) {
      const path = new Path2D(d);
      const { x0, x1, y0, y1, cell } = area;
      ctx.lineWidth = Math.max(stroke, cell * 1.1);
      const hit = (x, y) => (stroke ? ctx.isPointInStroke(path, x + cell / 2, y + cell / 2) : ctx.isPointInPath(path, x + cell / 2, y + cell / 2));
      const rows = [];
      for (let y = y0; y < y1; y += cell) {
        const row = [];
        for (let x = x0; x < x1; x += cell) row.push(hit(x, y));
        rows.push(row);
      }
      let all = '';
      let edge = '';
      rows.forEach((row, j) => {
        const run = (test) => {
          let out = '';
          for (let i = 0; i < row.length; i++) {
            if (!test(i)) continue;
            const from = i;
            while (i + 1 < row.length && test(i + 1)) i++;
            out += `M${x0 + from * cell} ${y0 + j * cell}h${(i - from + 1) * cell}v${cell}h${-(i - from + 1) * cell}z`;
          }
          return out;
        };
        all += run((i) => row[i]);
        if (!stroke) edge += run((i) => row[i] && !(row[i + 1] && rows[j + 1]?.[i])); // sağ ve alt kenar gölgesi
      });
      pixelCache.set(key, [all, edge]);
    }
    const [all, edge] = pixelCache.get(key);
    return `<g shape-rendering="crispEdges"><path d="${all}" fill="${fill}"/>${edge ? `<path d="${edge}" opacity=".3"/>` : ''}</g>`;
  }

  // ---- Temel çizimler ----
  function shape(d, color) {
    const fill = tone(color);
    if (style.pixel) return pixels(d, fill);
    if (neon) return `<path d="${d}" fill="${neon}" stroke="${fill}" stroke-width="5" stroke-opacity=".28" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${fill}" stroke-width="1.8" stroke-linejoin="round"/>`;
    return (style.shadow ? `<path d="${d}" transform="translate(1.6 2.2)" opacity=".22"/>` : '')
      + `<path d="${d}" fill="${fill}"${w ? ` stroke="${ink}" stroke-width="${w}" stroke-linejoin="round"` : ''}/>`
      + (style.overlay ? `<path d="${d}" fill="url(#ov-${style.overlay})"/>` : '');
  }
  const round = (x, y, rx, ry = rx) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;
  const ball = (x, y, r, color, ry) => shape(round(x, y, r, ry), color);
  // Çizgi: kontur varsa altına kalını çekilir
  function line(d, color, size) {
    const stroke = tone(color);
    if (style.pixel) return pixels(d, stroke, size);
    const one = (c, s, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${s}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
    if (neon) return one(stroke, size + 4, ' stroke-opacity=".28"') + one(stroke, Math.min(size, 2));
    return (w > 1 ? one(ink, size + w * 1.4) : '') + one(stroke, size);
  }
  // Kontursuz küçük ayrıntı (göz, pencere, süs)
  const flat = (d, color, more = '') => (style.pixel ? pixels(d, tone(color)) : `<path d="${d}" fill="${neon ? 'none' : tone(color)}"${neon ? ` stroke="${color}" stroke-width="1.5"` : ''}${more}/>`);
  const dot = (x, y, r, color) => (neon ? `<circle cx="${x}" cy="${y}" r="${r * 0.8}" fill="${color}"/>` : flat(round(x, y, r), color));
  const shade = (d) => (style.shade ? `<path d="${d}" opacity="${style.shade}"${style.pixel ? ' shape-rendering="crispEdges"' : ''}/>` : '');

  // ---- Kişiler ----
  const isRoach = kind === 'roach' || kind === 'roach3d';
  const hand = { ant: '#3a2118', roach: LIMB, roach3d: '#8a4626' }[kind] ?? SKIN;
  const GEAR = {
    helmet: {
      knight: () => shape('M-7-28a7 7.5 0 0 1 14 0z', '#9aa6b4') + line('M0-36q-4-5-8-3', '#c73a3a', 2.6),
      ottoman: () => shape('M-7-29q1-7 7-13 6 6 7 13z', '#2aa3a8') + line('M0-42v-4', GOLD, 1.6),
      ant: () => shape('M-9-32a10 9 0 0 1 20 0q-10 3-20 0z', '#c3ccd6'),
      roach: () => shape('M-6.5-39q-1-8 1-9 6-2.4 13 0 2 1 1 9z', '#7d8553') + flat('M-4-46q4 1 4 4l-3 1zM4-46q4 1 3 5l-4-1z', '#4b5631') + shape('M-7-39.5q9-2 17-.5l2 3q-9-2-19 .5z', '#636c40'), // asker kepi
      roach3d: () => shape('M-7-39q-1-8.5 1-9.5 6.5-2.6 14 0 2 1 1 9.5z', '#6f7748') + flat('M-4.5-46.5q4 1 4 4l-3 1zM4-46.5q4 1 3 5l-4-1z', '#3e4726') + dot(1.5, -43.5, 1.5, '#c9ba7c') + shape('M-7.5-39.5q9.5-2 18-.5l2.2 3q-9.5-2-20 .5z', '#555d36'),
    },
    hood: {
      knight: () => shape('M-8-24q-1-13 9-12 7 1 6 7-8-1-9 5z', '#3f7a45'),
      ottoman: () => shape('M-4-33q3-9 8 0z', '#1f8a5f') + shape('M-7-30q0-5 7-5t7 5q-7 3-14 0z', '#f7f4ea'),
      ant: () => shape('M-9-32q2-12 14-10 6 3 7 9-10-2-21 1z', '#6cc04a'),
      roach: () => '',
      roach3d: () => '',
    },
    hardHat: {
      knight: () => shape('M-7-29a7 7 0 0 1 14 0h3v2.5H-7z', '#ffc928'),
      ottoman: () => shape('M-5-32l1-8h8l1 8z', '#d1432f') + shape('M-7-30q7-4 14 0v2q-7 2-14 0z', '#f7f4ea'),
      ant: () => shape('M-9-32a10 9 0 0 1 20 0h3v3H-9z', '#ffc928'),
      roach: () => shape('M-7-38q0-10 8.5-10t8.5 10q-8 3-17 0z', '#ffc928') + shape('M-8.5-38.5q10 3 20 0v2.4q-10 3-20 0z', '#ffc928'), // baret
      roach3d: () => shape('M-7-38q0-10.5 8.5-10.5t8.5 10.5q-8 3-17 0z', '#ffc627') + flat('M0-48.5h3v9H0z', '#ffe278') + shape('M-8.8-38.5q10 3 20.6 0v2.6q-10 3-20.6 0z', '#f5b819'),
    },
    wizard: {
      knight: () => shape('M-9-31h18L1-51z', '#5b3fb0') + shape('M-4-25q4 14 8 0z', '#eeeeee'),
      ottoman: () => shape('M-9-31h18L2-51z', '#2453b8') + shape('M-9-32h18v3H-9z', '#d1432f') + shape('M-4-26q4 15 8 0z', '#f7f4ea'),
      ant: () => shape('M-10-33h22L3-54z', '#5fae3a') + dot(2, -40, 2, GOLD),
      roach: () => shape('M-7-23l-1.5 17h6l2-17zM7-23l1.5 17h-6l-1-17z', '#ffffff') + shape('M-6.5-39h16v2.5h-16z', '#ffffff') + dot(1.5, -40, 3, '#dfe8ef'), // Duktur: önlük, alın aynası
      roach3d: () => shape('M-7-39h16.5v2.4H-7z', '#f2f5f8') + ball(1.5, -40.5, 3.6, '#d9e3ec') + dot(0.6, -41.4, 1.1, '#ffffff'),
    },
  };
  const TOOLS = {
    bow: () => (isRoach ? line('M5-20l6-5', hand, 2.6) + slipper(13, -29, -30) : line('M9-30L4-19l5 11', '#ffffff', 0.8) + line('M9-31q12 12 0 24', WOOD, 2.6) + line('M1-19h8', hand, 2.6)),
    sword: () => (isRoach ? line('M5-18l5 0', hand, 2.6) + slipper(15, -24, -60) : line('M5-18l5 1', hand, 2.6) + shape('M9-18l9-15 3 1-8 16z', STEEL) + line('M8-20l6 5', GOLD, 2)),
    hammer: () => `<g data-arm transform="translate(4 -19)">${line('M0 0l11-3', hand, 2.6)}${line('M9 2l4-13', WOOD, 2.6)}${shape('M7-18h13v8H7z', '#7d8894')}</g>`,
    wizard: () => (isRoach
      ? line('M13 0v-42h-4', '#8a94a0', 1.6) + shape('M5-40h7v10q-3.5 4-7 0z', '#7fd3f0') // serum askısı
      : line('M12 0v-37', WOOD, 2.4) + ball(12, -41, 4.5, '#ffe27a')),
    // Omuzda roketatar
    launcher: () => shape('M-17-25h32v7h-32z', '#5c6b34') + shape('M15-27h4v11h-4z', '#4b5631') + line('M4-18v6', '#4b5631', 2.4),
    // Diva: taç, tüylü şal, gözlük
    diva: () => shape('M-5-40l-2-9 5 4 4-7 4 7 5-4-2 9z', GOLD) + ball(-6, -21, 3.4, '#ff9fcb') + ball(-1, -19, 3.4, '#ff9fcb') + ball(4, -19, 3.4, '#ff9fcb') + ball(9, -21, 3.4, '#ff9fcb')
      + (kind === 'roach3d' ? '' : flat('M-8-34h7.5v5h-7.5zM3-34h7.5v5H3z', '#3a1460') + line('M-1-32h4', '#3a1460', 1)),
    sack: () => shape('M-6-12q-17 0-14-14 4-8 10-5 9 4 4 19z', '#b98a52') + dot(-13, -22, 2.6, GOLD),
    barrel: () => keg(9, -17),
  };
  const slipper = (x, y, rot = 0, color = me.main === '#2f7fd0' ? '#ffd23f' : '#e2473a') => `<g transform="translate(${x} ${y}) rotate(${rot})">${shape('M-10 3q-2-6 4-7 5-1 9 1 7 2 8 4 0 4-4 4H-7q-3 0-3-2z', '#4f7fd6')}${shape('M0-5q5-6 9 1l1 4Q5-2-1 0z', color)}</g>`;
  const keg = (x, y) => (isRoach ? gas(x, y) : cask(x, y));
  // Tüp
  const gas = (x, y) => shape(`M${x - 6} ${y - 6}q0-3 3-3h7q3 0 3 3v12q0 3-3 3h-7q-3 0-3-3z`, '#5fa8e6') + flat(`M${x - 6} ${y - 1}h13v3h-13z`, '#ffffff') + line(`M${x + 1} ${y - 9}q1-5 6-6`, '#8a94a0', 1.4) + dot(x + 7, y - 15, 2.8, '#ff9a1f');
  const cask = (x, y) => shape(`M${x - 6} ${y - 8}h13q3 8 0 16h-13q-3-8 0-16z`, '#8a5526') + line(`M${x - 7} ${y - 3}h15M${x - 7} ${y + 4}h15`, '#4a4f57', 1.2) + line(`M${x} ${y - 8}q1-6 6-7`, '#dddddd', 1.2) + dot(x + 6, y - 15, 2.8, '#ff9a1f');

  const CGI_RATIO = {
    sivil: 0.43, asker: 0.50, asker_selam: 0.40, roket: 0.47, duktur: 0.39,
    serum: 0.45, deli: 0.37, usta: 0.55, diva: 0.43, kurye: 0.44,
    terlikci: 0.53, komutan: 0.39, ucan: 0.92, hastane: 1.05, otobus: 1.22,
  };
  const cgi = (name, h, x = 0, y = 0) => {
    const iw = +(h * (CGI_RATIO[name] ?? 0.5)).toFixed(1);
    return `<image href="art/hamamcan3d/${name}.webp" x="${(x - iw / 2).toFixed(1)}" y="${(y - h).toFixed(1)}" width="${iw}" height="${h}" preserveAspectRatio="xMidYMax meet"/>`;
  };
  const roach3dPerson = (c, gear = []) => {
    const has = (g) => gear.includes(g);
    const ring = `<ellipse cx="0" cy="-1" rx="13" ry="3.8" fill="${c}" opacity=".72" stroke="#fff" stroke-width="1"/>`;
    if (has('launcher')) return ring + cgi('roket', 66);
    if (has('helmet')) return ring + cgi(has('sword') ? 'asker' : 'asker_selam', 62);
    if (has('wizard')) return ring + cgi('serum', 66);
    if (has('diva')) return ring + cgi('diva', 66);
    if (has('hardHat')) {
      return ring + cgi('usta', 62)
        + `<g data-arm transform="translate(10 -20)">${line('M0 0l7-11', WOOD, 2.4)}${shape('M2-16h11v6H2z', '#cfd7df')}</g>`;
    }
    if (has('hood') && has('sack')) return ring + TOOLS.sack() + cgi('sivil', 60);
    if (has('hood') && has('barrel')) return ring + cgi('sivil', 60) + keg(12, -16);
    if (has('hood') && has('bow')) return ring + cgi('terlikci', 62);
    if (has('hood')) return ring + cgi('deli', 62) + ball(0, -68, 5, '#ffe45c');
    return ring + cgi('terlikci', 62);
  };

  const BODY = {
    knight: (c) => line('M-3-9l-2 8M3-9l2 8', '#4a4038', 3)
      + shape('M-6.5-8l2.5-16h8l2.5 16z', c) + shade('M.5-24H4l2.5 16h-6z') + ball(0, -28, 5.5, SKIN),
    ottoman: (c) => shape('M-6-4h5v4h-6zM1-4h5l2 4H1z', '#8a3a24') + shape('M-5-24H5l4 20H-9z', c) + shape('M-7-15H7l.8 4H-7.8z', '#f7f4ea') + ball(0, -28.5, 5.5, SKIN),
    ant: (c) => line('M-6-9l-4 8M2-9l4 8M-1-9v8', '#3a2118', 1.8) + ball(-9, -13, 7.5, c, 5.5) + ball(0, -16, 5, c, 6)
      + line('M-2-36q-3-7-8-6M5-36q2-6 7-5', '#3a2118', 1.4) + ball(1, -28, 9, c),
    // Hamamcan: baştan ve sırttan sarkan kanatlar, beyaz atlet, takım renginde çizgili pijama
    roach: (c) => shape('M-3-22q-11 6-8 20 8 0 11-12z', WINGS) + line('M-3-7l-2 6M4-7l2 6', LIMB, 2.2) + ball(0, -14, 6.5, '#d9a673', 8.5) + shape('M-6-21h3.5q2.5 5 5 0H6l1.5 11h-15z', '#ffffff') + line('M-5-17l-6 5 1 4', LIMB, 1.6)
      + shape('M-7.5-11h15l1 8h-17z', c) + flat('M-5-10.5h1.5v7H-5zM-.8-10.5H.8v7H-.8zM3.5-10.5H5v7H3.5z', '#ffffff')
      + shape('M-5-38q-9 5-8 20 4 2 7-3z', WINGS) + shape('M8-38q9 5 8 20-4 2-7-3z', WINGS) + line('M-1-40q-1-9-10-11M4-40q1-9 10-11', '#9a3d1d', 1)
      + shape('M-5-39q6-4 13 0c3 5 5 9 4 14-1 6-6 8-10.5 8s-9.5-2-10.5-8c-1-5 1-9 4-14z', ROACH),
    roach3d: (c, gear) => roach3dPerson(c, gear),
  };
  const face = () => (kind === 'roach'
    ? shape(round(-3.6, -32, 4.7), '#fffdf6') + shape(round(7, -32, 4.7), '#fffdf6') + dot(-2.8, -31.6, 1.4, '#1a120c') + dot(7.8, -31.6, 1.4, '#1a120c')
      + flat('M-6.5-25.6q8 4 16.4 0-1 6.6-8.2 6.6t-8.2-6.6z', '#4a1512') + flat('M-3.6-24.4l2.8.6v2.8h-2.8zM4.4-23.8l2.8-.6v3.4H4.4z', '#fdf3d6')
    : kind === 'ant'
    ? dot(-1, -29, 3.2, '#ffffff') + dot(6, -29, 3.2, '#ffffff') + dot(0, -29, 1.4, '#111111') + dot(7, -29, 1.4, '#111111')
    : dot(3, -29, 1, '#2a1a12')
      + (kind === 'ottoman' && !style.pixel ? '<path d="M1-26.5q2.5-1.5 5 .2" stroke="#2a1a12" stroke-width="1.4" fill="none" stroke-linecap="round"/>' : '')
      + (style.smile ? '<path d="M0-26q2 2.4 4 0" stroke="#3b3450" stroke-width="1" fill="none" stroke-linecap="round"/>' : ''));
  const person = (color, gear = []) => (kind === 'roach3d'
    ? roach3dPerson(color, gear)
    : BODY[kind](color, gear) + face() + gear.map((g) => (GEAR[g]?.[kind]() ?? '') + (TOOLS[g]?.() ?? '')).join(''));

  const rider = (color) => {
    if (kind === 'roach3d') {
      return `<ellipse cx="0" cy="-1" rx="26" ry="5" fill="${color}" opacity=".62" stroke="#fff" stroke-width="1"/>`
        + shape('M-26-12q0-9 9-9h16l4 7h6l5-15h-6v-4h11l3 22q-4 6-11 5h-28q-8 1-9-6z', '#e2473a')
        + dot(21, -20, 4, '#ffe45c')
        + ball(-18, -7, 7, '#2a2d32') + ball(17, -7, 7, '#2a2d32') + dot(-18, -7, 2.6, '#dfe6ee') + dot(17, -7, 2.6, '#dfe6ee')
        + cgi('kurye', 58, -4, -13);
    }
    const steed = isRoach
      ? shape('M-26-12q0-9 9-9h16l4 7h6l5-15h-6v-4h11l3 22q-4 6-11 5h-28q-8 1-9-6z', '#e2473a') + shape('M-34-34h17v14h-17z', '#ffd23f') + ball(-18, -7, 7, '#4a4f57') + ball(17, -7, 7, '#4a4f57') + dot(-18, -7, 2.6, '#dfe6ee') + dot(17, -7, 2.6, '#dfe6ee')
      : kind === 'ant'
      ? line('M-14-12l-10-12-3 23M-4-10l-4 9M10-10l4 9M16-12l7 11', '#4d8f2c', 2.6) + shape('M-24-14q14-12 34-6 12-1 16 7-6 8-20 6-18 3-30-7z', '#6cc04a') + ball(26, -22, 7, '#6cc04a') + dot(28, -23, 2.4, '#ffffff') + dot(29, -23, 1.1, '#111111') + line('M29-28q3-9 10-9', '#4d8f2c', 1.4)
      : line('M-13-13l-5 12M-9-13l3 12M10-13l-3 12M14-13l6 12', '#5a3820', 3.4) + line('M-19-21q-9 3-8 13', '#3d2614', 3.4)
        + shape('M-19-22q15-6 30-1l8-15 10 6 2 5-9 1-6 15q-15 6-31 2z', kind === 'ottoman' ? '#f0ece0' : '#8a5a34');
    return steed + `<g transform="translate(${isRoach ? -5 : -2} -14)">${person(color, ['helmet'])}${isRoach ? slipper(17, -22, -50) : line('M-4-13l42-7', '#d8c39c', 2) + shape('M36-24l11 2-9 5z', STEEL)}</g>`;
  };

  const SKINS = { knight: ['#7fae5a', '#7b5232', '#e9dcc3'], ottoman: ['#2aa3a8', '#d1432f', '#f7f4ea'], ant: ['#5b4a9b', '#8d5fd6', '#ffc928'] };
  // Mahallenin abisi: elinde dev terlik
  const abi = () => line('M-10-22l-2 17M10-22l2 17', '#e8b184', 12) + shape('M-20-24q-4-34 12-40H8q16 6 12 40z', '#ffffff') + shape('M-21-34h42l3 22h-48z', '#3f86d8') + flat('M-12-33h3v20h-3zM-2-33h3v20h-3zM8-33h3v20H8z', '#ffffff')
    + ball(1, -80, 15, '#f0bd90', 17) + dot(6, -84, 2, '#1a120c') + dot(13, -84, 1.8, '#1a120c') + line('M2-90l7 2M16-90l-5 2', '#3b1d10', 2) + shape('M-2-75q10-7 20 0-2 7-10 4-8 3-10-4z', '#3b1d10')
    + `<g data-arm transform="translate(14 -58)">${line('M0 0l20 4', '#e8b184', 9)}<g transform="translate(29 -18) rotate(-80) scale(2.6)">${slipper(0, 0, 0, '#ffd23f')}</g></g>`;
  const giant = () => {
    if (kind === 'roach3d') {
      return '<ellipse cx="0" cy="-1" rx="22" ry="6" fill="#000" opacity=".32"/>' + cgi('komutan', 112)
        + `<g data-arm transform="translate(14 -58)"><g transform="translate(18 -10) rotate(-65) scale(1.9)">${slipper(0, 0, 0, '#ffd23f')}</g></g>`;
    }
    if (kind === 'roach') return abi();
    const [skin, cloth, horn] = SKINS[kind];
    return line('M-10-22l-2 17M10-22l2 17', skin, 12) + shape('M-22-20l6-46h32l6 46z', cloth) + shade('M2-66h14l6 46H2z')
      + shape('M-12-88l-6-14 14 8zM12-88l8-14-1 17z', horn) + ball(0, -78, 15, skin)
      + dot(3, -81, 3.6, '#ffffff') + dot(10, -81, 3.2, '#ffffff') + dot(4, -81, 1.6, '#111111') + dot(11, -81, 1.5, '#111111')
      + shape('M0-71h12l-2 4-2-3-2 3-2-3-2 3z', '#ffffff')
      + `<g data-arm transform="translate(14 -58)">${line('M0 0l20 4', skin, 9)}${shape('M20 8l4-40q12-10 15 3l-13 39z', WOOD)}</g>`;
  };

  const DRAKE = { knight: ['#c8372d', '#f0803a', '#f1d489'], ottoman: ['#1f8a5f', '#d1432f', '#f7f4ea'], ant: ['#5fae3a', '#bfe6fa', '#ffe08a'] };
  // Uçan böcek
  const flyer = () => shape('M-46 4q-2-14 14-17 30-6 60 2 12 6 8 16-8 14-40 13-34 1-42-14z', '#eab985') + line('M-24-8q-3 12 1 24M-8-11q-3 14 0 28M8-11q-2 14 1 26', '#3b1d10', 1.4)
    + line('M-18 14l-6 9M-2 16l-3 10M14 15l3 9', ROACH, 2.4) + `<g transform="translate(42 24) scale(1.35)">${line('M-1-40q-1-9-10-11M4-40q1-9 10-11', '#9a3d1d', 1)}${shape('M-5-39q6-4 13 0c3 5 5 9 4 14-1 6-6 8-10.5 8s-9.5-2-10.5-8c-1-5 1-9 4-14z', ROACH)}${face()}</g>`
    + `<g data-wing>${shape('M14-10Q-6-58-44-48q-12 12 18 38z', WINGS)}${line('M8-14Q-10-42-34-42', '#8f3a12', 1.4)}</g>`;
  const dragon = () => {
    if (kind === 'roach3d') {
      return cgi('ucan', 90, 0, 38)
        + `<g data-wing>${flat('M10-10Q-12-52-44-40q-8 10 16 30z', '#ffb84d', ' opacity=".32"')}</g>`;
    }
    if (kind === 'roach') return flyer();
    const [skin, wing, belly] = DRAKE[kind];
    return shape('M-30 6q-26 14-46-4 6-1 10-6 16 8 36-2z', skin) + ball(0, 0, 37, skin, 15) + flat(round(3, 7, 27, 6), belly)
      + shape('M24-6q14-24 28-20l22 8-1 8-20 2q-9 13-22 12z', skin) + shape('M44-24l-9-12 17 8z', belly) + dot(54, -19, 2.8, '#ffe04a') + dot(55, -19, 1.2, '#111111')
      + `<g data-wing>${shape('M-10-8L-34-56l20 9 12-11 12 14 16-2L14-8z', wing)}</g>`;
  };
  // Martı
  const gull = () => shape('M-18 0l-16-5 3 7-3 6 17-1z', '#ffffff') + ball(0, 0, 22, '#ffffff', 11) + ball(20, -9, 9, '#ffffff') + shape('M28-11l13 3-12 4z', '#ffb02e') + dot(23, -11, 1.8, '#1a120c') + line('M19-15l6 1', '#3b1d10', 1.4)
    + `<g data-wing>${shape('M-10-5L-30-40 2-30 14-6z', '#f1f4f6')}${flat('M-30-40l14 4-7 8z', '#8a94a0')}</g>`;
  const phoenix = () => (isRoach ? gull() : line('M-16 2q-26 4-38 20M-16 4q-20 12-22 26', kind === 'ottoman' ? '#2aa3a8' : '#ff8a1f', 5) + ball(0, 0, 20, kind === 'ottoman' ? '#d1432f' : '#ff6a1f', 10)
    + ball(20, -8, 8, '#ffb52e') + shape('M27-10l10 3-10 4z', '#8a4a1a') + dot(22, -10, 1.7, '#111111')
    + `<g data-wing>${shape('M-8-4L-22-38 2-26 14-38 12-4z', kind === 'ottoman' ? '#2453b8' : '#ffb52e')}</g>`);
  const flame = () => shape('M0 0c-12 0-14-12-7-20 1 5 4 5 4 0 0-7 3-10 6-14 0 9 11 13 10 23-1 7-6 11-13 11z', '#ff7a1a') + flat('M0-1c-6 0-7-7-3-11 2-3 3-5 3-8 3 5 7 8 6 13-1 4-3 6-6 6z', '#ffe05a');

  // İskele ve vinç savaş alanının kendi koordinatlarıyla çizilir
  const beams = (d, color, size) => (style.pixel ? `<path d="${d}" stroke="${color}" stroke-width="${size}" fill="none" shape-rendering="crispEdges"/>` : line(d, color, size));



  const figures = {
    person: (o) => `<g transform="scale(${o.flip ? -1 : 1} 1)">${person(o.color, o.gear)}</g>`,
    rider: (o) => rider(o.color),
    giant, dragon, phoenix, flame,
    star: (o) => shape('M0-8l2.4 5.6L8 0 2.4 2.4 0 8l-2.4-5.6L-8 0l5.6-2.4z', o.color),
    dot: (o) => (style.pixel ? `<path d="M${-o.r} ${-o.r}h${2 * o.r}v${2 * o.r}h${-2 * o.r}z" fill="${o.color}"/>` : `<circle r="${o.r}" fill="${tone(o.color)}"${w > 1 ? ` stroke="${ink}" stroke-width="${w * 0.6}"` : ''}/>`),
    arrow: () => (isRoach ? slipper(0, 0) : line('M-14 0h22', WOOD, 1.8) + shape('M8-4l9 4-9 4z', STEEL) + line('M-16-3l4 3-4 3', '#ffffff', 1.2)),
    spear: () => line('M-22 0h37', '#a87a45', 2.4) + (isRoach ? shape('M11-4l13-5v18L11 4z', '#ffd23f') + shape('M9-5h4V5H9z', '#e2473a') : shape('M14-4.5l13 4.5-13 4.5z', STEEL)),
    boulder: () => (isRoach ? slipper(0, 0) : kind === 'ant' ? ball(0, 1, 8, '#a8642c', 9) + shape('M-9-2a9 7 0 0 1 18 0q-9 3-18 0z', '#6b3f1c') : shape('M-9-3l5-7 8 1 6 6-1 8-7 5-8-2-4-6z', '#7d8894') + shade('M3-9l7 6-1 8-7 5z')),
    torch: () => (isRoach ? ball(0, -3, 7, '#ffe45c') + shape('M-3 3h6v6h-6z', '#9aa3ad') : line('M-13 0h16', WOOD, 3.4) + `<g transform="translate(6 5) scale(.55)">${flame()}</g>`),
    barrel: () => keg(9, -17),
    rocket: () => shape('M-16-4h22q8 1 12 4-4 3-12 4h-22z', '#6f7a4a') + shape('M7-4q8 1 11 4-3 3-11 4z', '#e2473a') + shape('M-16-4l-6-5v18l6-5z', '#4b5631') + `<g transform="translate(-22 0) rotate(-90) scale(.6)">${flame()}</g>`,
    flash: () => '<path d="M-3000-3000H3000V3000H-3000z" fill="#fff6c8"/>', // ortalık aydınlanır
    blast: () => ball(0, 0, 40, '#ffb02e') + ball(0, 0, 24, '#fff3b0'),
    catapult: () => line('M-20-8L0-34 20-8', WOOD, 5) + line('M-28-8h56', WOOD, 5)
      + `<g data-arm transform="translate(0 -32)">${line('M14 6L-38-4', '#5b3a1e', 4)}<g data-load>${isRoach ? slipper(-39, -12) : ball(-39, -11, 8, kind === 'ant' ? '#a8642c' : '#7d8894')}</g>${shape('M-49-9h20q-3 9-10 9t-10-9z', '#5b3a1e')}</g>`
      + [-20, 20].map((x) => ball(x, -7, 8, '#8a5a34') + dot(x, -7, 2.4, '#e9dcc3')).join(''),
    scaffold({ top }) {
      const levels = [];
      for (let y = GROUND - 28; y > top; y -= 28) levels.push(`M22 ${y}H158`);
      return beams(`M26 ${GROUND}V${top}M58 ${GROUND}V${top}M122 ${GROUND}V${top}M154 ${GROUND}V${top}${levels.join('')}`, kind === 'ant' ? '#a87a45' : '#b07b3e', 3);
    },
    crane: ({ top }) => beams(`M176 ${GROUND}V${top - 62}M184 ${GROUND}V${top - 62}M196 ${top - 58}H84`, '#e0a21b', 3.4),
    block: () => beams('M0-60V-12', '#555555', 1.2) + shape('M-15-12h30v18h-30z', '#c9d3dd'),
    brick: () => shape('M-9-6h18v11H-9z', { ant: '#a8642c', ottoman: '#f7f4ea', roach: '#c9583a', roach3d: '#c9583a' }[kind] ?? '#b5533c'),
    gem: (o) => shape('M-7-4l7-7 7 7-7 13z', o.color),
    orb: (o) => ball(0, 0, 12, o.color) + dot(0, 0, 6, '#ffffff'),
    cloud: () => shape('M-66 6q-2-24 22-26 6-24 34-22 14-12 34 4 26-4 28 18 20 2 20 18-6 14-24 10H-50q-14 2-16-2z', '#3a2e55'),
    bolt: () => shape('M0 0l-13 34h11l-9 34 26-44H3L14 0z', '#ffe27a'),
    scooter: (o) => `<ellipse cx="0" cy="-1" rx="19" ry="4" fill="${o.color}" opacity=".62" stroke="#fff" stroke-width="1"/>`
      + shape('M-18-7h34v5h-34z', '#2b323d') + line('M12-7l4-32M11-39h10', '#cfd8e3', 2.8)
      + dot(17, -34, 3.2, '#ffe45c')
      + ball(-14, -4, 4.5, '#1f2329') + ball(14, -4, 4.5, '#1f2329') + dot(-14, -4, 1.6, '#22d3ee') + dot(14, -4, 1.6, '#22d3ee')
      + (kind === 'roach3d' ? cgi('kurye', 52, -3, -9) : `<g transform="translate(-3 -9)">${person(o.color, ['helmet'])}</g>`),
    rod: () => shape('M-12 0h24l-5-10h-14z', '#8a94a0') + line('M0-10v-44', '#cfd8e3', 3.4)
      + line('M-9-38h18M-6-29h12', '#9aa4b0', 2) + ball(0, -56, 5, '#ffd23f') + dot(-1.4, -57.5, 1.4, '#ffffff'),
    car: (o) => `<ellipse cx="0" cy="-1" rx="44" ry="6" fill="${o.color}" opacity=".55" stroke="#fff" stroke-width="1.2"/>`
      + shape('M-42-10q0-14 10-16l10-18h40l14 18q12 2 12 16v6h-86z', '#f5c531')
      + flat('M-42-15h86v4h-86z', o.color)
      + shape('M-20-40h18v14h-22z', '#c4e6f5') + shape('M2-40h18l8 14H2z', '#c4e6f5')
      + (kind === 'roach3d' ? cgi('asker', 24, -10, -24) + cgi('komutan', 24, 12, -24) : '')
      + dot(41, -18, 4, '#fff299') + dot(-40, -18, 3.4, '#e03e36')
      + ball(-24, -7, 10, '#23272e') + ball(24, -7, 10, '#23272e') + dot(-24, -7, 4, '#dfe6ee') + dot(24, -7, 4, '#dfe6ee'),
    bus: (o) => `<ellipse cx="0" cy="-1" rx="64" ry="8" fill="${o.color}" opacity=".52" stroke="#fff" stroke-width="1.4"/>`
      + (kind === 'roach3d'
        ? cgi('otobus', 94, 0, 4)
        : shape('M-58-8v-42q0-6 6-6h104q6 0 6 6v42z', '#2e7d52') + flat('M-58-22h116v8h-116z', '#f5c72c')
          + [-46, -24, -2, 20, 40].map((x) => shape(`M${x}-46h16v18h-16z`, '#bfe7f7')).join('')
          + ball(-34, -8, 10, '#23272e') + ball(34, -8, 10, '#23272e') + dot(-34, -8, 4, '#dfe6ee') + dot(34, -8, 4, '#dfe6ee')),
  };

  // ---- Kaleler: yerel y=0 üst hizadır, gövde aşağı uzanır ----
  const rows = (draw) => { let out = ''; for (let y = 26; y < 216; y += 38) out += draw(y); return out; };
  const glass = neon ? null : { vitray: '#ffd95a' }[theme.id];
  const CASTLES = {
    knight(t) {
      const tower = (x) => shape(`M${x} 0h28v240H${x}z`, t.wall) + shade(`M${x + 18} 7h10v233h-10z`) + rows((y) => flat(`M${x + 11} ${y + 10}h5v11h-5z`, glass ?? '#27303f'))
        + shape(`M${x - 6}-1l20-39 20 39z`, t.main) + shade(`M${x + 14}-40l20 39h-12z`) + shape(`M${x - 2}-2h32v9H${x - 2}z`, t.dark);
      return {
        back: line('M60 14v-48', WOOD, 2.4) + shape('M61-35l27 8-27 9z', t.main),
        front: shape('M22 240V4h11v8h9V4h11v8h14V4h11v8h9V4h11v236z', t.dark) + rows((y) => [38, 56, 74].map((x) => flat(`M${x} ${y + 16}v-10a4 4 0 0 1 8 0v10z`, glass ?? '#27303f')).join('') + (style.pixel || neon ? '' : flat(`M30 ${y + 24}h9v3h-9zM66 ${y + 26}h11v3H66zM84 ${y + 22}h7v3h-7z`, '#000000', ' opacity=".13"')))
          + tower(0) + tower(92),
      };
    },
    ottoman(t) {
      const minaret = (x) => shape(`M${x + 6} 0h16v240h-16z`, t.wall) + shade(`M${x + 16} 0h6v240h-6z`)
        + rows((y) => flat(`M${x + 12} ${y}h4v9h-4z`, '#1b2a6b')) + shape(`M${x + 6}-2v-10l8-30 8 30v10z`, t.main) + dot(x + 14, -44, 2.6, GOLD) + shape(`M${x + 1} 4h26l-4 9h-18z`, t.main);
      return {
        back: line('M60-38v-10', GOLD, 2) + shape('M24 8c-6-30 20-36 36-48 16 12 42 18 36 48z', t.main) + shade('M66-36c14 9 34 15 30 44H78q4-24-12-44z')
          + flat('M36 0q-1-14 9-21 7 9 3 21zM56 0q-3-16 4-26 7 10 4 26zM72 0q-4-12 3-21 10 7 9 21z', '#ffffff', ' opacity=".35"'),
        front: shape('M20 6h80v234H20z', t.wall) + rows((y) => [34, 54, 74].map((x) => shape(`M${x} ${y + 18}v-9q0-6 6-10 6 4 6 10v9z`, '#1b2a6b')).join('') + flat(`M50 ${y + 27}l3-3.5 3 3.5-3 3.5zM64 ${y + 27}l3-3.5 3 3.5-3 3.5zM36 ${y + 27}l3-3.5 3 3.5-3 3.5zM78 ${y + 27}l3-3.5 3 3.5-3 3.5z`, t.main))
          + shape('M17 3h86v9H17z', '#2aa3a8') + minaret(0) + minaret(92),
      };
    },
    ant(t) {
      const mushroom = (x) => shape(`M${x + 2} 0h24v240h-24z`, t.wall) + shade(`M${x + 17} 4h9v236h-9z`) + rows((y) => shape(round(x + 14, y + 14, 4.5), '#5a3416'))
        + shape(`M${x - 9} 4c0-28 14-38 23-38s23 10 23 38q-23 9-46 0z`, t.main) + dot(x + 6, -14, 4.5, '#ffffff') + dot(x + 20, -20, 3.6, '#ffffff') + dot(x + 26, -5, 3.6, '#ffffff') + dot(x - 1, -1, 2.6, '#ffffff');
      return {
        back: line('M60 14v-46', WOOD, 2.2) + shape('M61-34q14-7 28 4-13 13-28 6z', '#6cc04a'),
        front: shape('M22 240V7q9-7 19 0t19 0 19 0 19 0v233z', t.dark) + rows((y) => shape(round(42, y + 12, 6.5), '#ffd95a') + shape(round(60, y + 12, 6.5), '#ffd95a') + shape(round(78, y + 12, 6.5), '#ffd95a') + flat(`M32 ${y + 26}h10v3h-10zM62 ${y + 28}h12v3H62z`, '#4a2410', ' opacity=".35"'))
          + mushroom(0) + mushroom(92),
      };
    },
  };
  // Hastane: düz çatılar, parmaklıklı pencereler, çatıda çanak, su deposu ve yarım kalmış kat filizleri
  CASTLES.roach = (t) => {
    const barred = (x, y, w, lit) => shape(`M${x} ${y}h${w}v15h-${w}z`, lit ? '#ffd95a' : '#a9d3e6') + flat(`M${x + w / 2 - 0.6} ${y}h1.2v15h-1.2zM${x} ${y + 7}h${w}v1.2h-${w}z`, '#5b5f66');
    let floor = 0;
    const wing = (x) => shape(`M${x} 2h28v238H${x}z`, t.wall) + shade(`M${x + 20} 4h8v236h-8z`) + rows((y) => barred(x + 8, y + 2, 12, floor++ % 3 !== 1)) + shape(`M${x - 3}-4h34v9H${x - 3}z`, t.main);
    return {
      back: line('M6-4v-13M11-4v-9M17-4v-14M22-4v-10', '#a5552f', 1.6) + line('M106-4v-8', '#8a94a0', 1.8) + shape('M95-24q3 14 18 13-2-14-18-13z', '#eef2f5') // filizler, çanak
        + line('M50 6v-16M70 6v-16', '#8a94a0', 2) + shape('M45-40h30v30H45z', t.main) + flat('M52-34h4v7h8v-7h4v18h-4v-7h-8v7h-4z', '#ffffff'),
      front: shape('M22 240V8h76v232z', t.dark) + rows((y) => barred(33, y, 12, floor++ % 2) + barred(54, y, 12, floor++ % 3) + barred(75, y, 12, floor++ % 2) + flat(`M22 ${y + 21}h76v4H22z`, t.main)) + shape('M20 4h80v9H20z', '#b9b3a6') + wing(0) + wing(92),
    };
  };
  // Hastane+ (Hamamcan+): gündüz hastanesi, belirgin H tabelası, kırmızı-mavi acil siren, klima ünitesi
  CASTLES.roach3d = (t) => {
    const pane = (x, y, w, warm) => shape(`M${x} ${y}h${w}v16h-${w}z`, warm ? '#ffe588' : '#9ed4ec')
      + flat(`M${x + 1.5} ${y + 1.5}h${w - 3}v5h-${w - 3}z`, '#ffffff', ' opacity=".42"')
      + flat(`M${x + w / 2 - 0.6} ${y}h1.2v16h-1.2zM${x} ${y + 7.5}h${w}v1.2h-${w}z`, '#58606d');
    let floor = 0;
    const wing = (x) => shape(`M${x} 2h28v238H${x}z`, t.wall) + shade(`M${x + 19} 4h9v236h-9z`)
      + rows((y) => pane(x + 7, y + 2, 14, floor++ % 3 === 0))
      + shape(`M${x - 4}-5h36v10H${x - 4}z`, t.main);
    return {
      back: line('M6-5v-15M11-5v-11M17-5v-16M22-5v-12', '#a5552f', 1.8)
        + line('M106-5v-9', '#8a94a0', 1.8) + shape('M95-26q3 14 18 13-2-14-18-13z', '#eef2f5')
        + dot(31, -8, 4.2, '#e83b3b') + dot(89, -8, 4.2, '#2d8ef0')
        + line('M50 6v-18M70 6v-18', '#7d8794', 2.2)
        + shape('M43-44h34v34H43z', '#ffffff') + shape('M45-42h30v30H45z', t.main)
        + flat('M52-36h4.2v7.5h7.6v-7.5h4.2v19h-4.2v-7.5h-7.6v7.5h-4.2z', '#ffffff'),
      front: shape('M22 240V8h76v232z', t.dark)
        + rows((y) => pane(32, y, 13, floor++ % 2 === 0) + pane(53, y, 14, floor++ % 3 === 1) + pane(75, y, 13, floor++ % 2 === 1)
          + flat(`M22 ${y + 21}h76v4.5H22z`, t.main))
        + shape('M19 3h82v10H19z', '#c2bcb0') + shape('M-10 38h10v14h-10z', '#dfe5ec') + dot(-5, 45, 3.6, '#58606d')
        + wing(0) + wing(92),
    };
  };
  const FENCES = {
    // Tuğla duvar, üstünde dikenli tel
    roach: () => {
      let marks = '';
      for (let y = 10; y < 240; y += 10) marks += `M0 ${y}h18v1.5H0zM${y % 20 ? 5 : 12} ${y}h1.5v10h-1.5z`;
      return line('M-3-9q3-7 6 0t6 0 6 0 6 0', '#8a94a0', 1.2) + shape('M0 0h18v240H0z', '#c9583a') + flat(marks, '#f0c4ad') + shape('M-3-4h24v7H-3z', '#cfcabf');
    },
    // Beton bariyer: kırmızı-beyaz şeritler ve metal dikenli tel
    roach3d: () => {
      let seams = '';
      for (let y = 16; y < 240; y += 16) seams += `M0 ${y}h18v1.8H0z`;
      return line('M-4-11q4-8 8 0t8 0 8 0', '#8a94a0', 1.6)
        + shape('M0 0h18v240H0z', '#9298a1') + flat(seams, '#69707a')
        + shape('M-4-6h26v11H-4z', '#f7f7f7')
        + flat('M-3-6h6v11h-6zM9-6h6v11H9z', '#d9342b');
    },
    knight: () => {
      let marks = '';
      for (let y = 8; y < 240; y += 12) marks += `M0 ${y}h18v1.8H0zM${y % 24 === 8 ? 5 : 12} ${y}h1.8v12h-1.8z`;
      return shape('M0 0h18v240H0z', '#b5533c') + flat(marks, '#e3c9ae') + shape('M-3-3h24v9H-3z', '#e9dcc3');
    },
    ottoman: () => {
      let marks = '';
      for (let y = 18; y < 240; y += 18) marks += `M9 ${y - 6}l4 6-4 6-4-6z`;
      return shape('M0 0h18v240H0z', '#f7f4ea') + flat(marks, '#2453b8') + shape('M0 3l9-15 9 15z', '#2aa3a8') + shape('M-2 1h22v6H-2z', '#d1432f');
    },
    ant: () => {
      let logs = '';
      for (let y = 226; y >= 0; y -= 14) logs += shape(`M0 ${y}h18q4 7 0 14H0q-4-7 0-14z`, (y / 14) % 2 ? '#a8642c' : '#c07a3a');
      return logs + shape('M9 1q-2-12 10-14 2 12-10 14z', '#6cc04a');
    },
  };
  const big = (draw) => { // büyük yapılar daha kaba piksellidir
    const old = area;
    area = { x0: -16, x1: 136, y0: -56, y1: 240, cell: 4 };
    const out = draw();
    area = old;
    return out;
  };

  // ---- Arka plan: tepeler ve ağaçlar iki yana doğru sürer, çimen aşağıya uzanır ----
  const TREES = {
    // Hastane bahçesi: çam, sokak lambası, çöp konteyneri
    roach: (i) => (i % 4 === 1 ? shape('M-18-4v-20h36v20z', land.trunk) + shape('M-20-24q20-9 40 0v4h-40z', land.tree) + ball(-11, -3, 3.5, '#4a4f57') + ball(11, -3, 3.5, '#4a4f57')
      : i % 4 === 3 ? line('M0 0v-62q0-8 12-8', '#6b7280', 2.6) + shape('M9-73h13v6H9z', '#ffe45c')
        : TREES.knight()),
    knight: () => line('M0-2v-10', land.trunk, 4) + shape('M-17-10L0-46l17 36z', land.tree) + shade('M0-46l17 36H4z') + shape('M-12-30L0-62l12 32z', land.tree2),
    ottoman: () => line('M0-2v-8', land.trunk, 3.4) + shape('M0-76q13 34 8 60-8 9-16 0-5-26 8-60z', land.tree) + shade('M0-76q13 34 8 60-3 3-6 4 4-32-2-64z'),
    ant: () => shape('M-5 0q3-14 1-26h8q-2 12 1 26z', land.trunk) + shape('M-20-22q1-24 20-24t20 24q-20 8-40 0z', land.tree) + dot(-7, -34, 3.4, land.tree2) + dot(6, -37, 3, land.tree2) + dot(11, -28, 2.6, land.tree2),
  };
  TREES.roach3d = (i) => (i % 5 === 2 ? cgi('otobus', 68, 0, 2) : TREES.roach(i));
  function scenery() {
    const horizon = GROUND - 16;
    let hills = `M-1800 ${horizon + 30}V${horizon - 20}`;
    for (let x = -1800, i = 0; x < 2400; x += 300, i++) hills += `q150 ${-[70, 110, 50, 90][i % 4]} 300 0`;
    let trees = '';
    for (let x = -960, i = 0; x < 1560; x += 76, i++) {
      const size = 0.6 + ((i * 37) % 10) / 18;
      trees += `<g transform="translate(${x + ((i * 53) % 34)} ${horizon + 3}) scale(${size})">${TREES[kind](i)}</g>`;
    }
    const dark = neon ? ` stroke="${land.grass}" stroke-width="2"` : w > 1 ? ` stroke="${ink}" stroke-width="${w}"` : '';
    const road = kind === 'roach3d'
      ? `<path d="M-3000 ${GROUND - 10}H3600v26H-3000z" fill="${land.path}"/><path d="M-3000 ${GROUND + 3}H3600" stroke="#f2c230" stroke-width="2.6" stroke-dasharray="22 18" opacity=".82"/>`
      : '';
    return `<path d="${hills}V${horizon + 30}z" fill="${neon ? '#1a0f38' : land.hill}"${neon ? ` stroke="${land.hill}" stroke-width="2"` : ''}/>${style.overlay === 'hatch' || style.overlay === 'scribble' ? `<path d="${hills}V${horizon + 30}z" fill="url(#ov-${style.overlay})"/>` : ''}
      ${trees}<path d="M-3000 ${horizon}H3600V3000H-3000z" fill="${neon ? '#120a26' : land.grass}"${dark}/>${road}`;
  }

  return {
    figure: (name, opts) => figures[name](opts),
    castle: (team) => big(() => CASTLES[kind](team)),
    fence: () => big(FENCES[kind]),
    guard: (color, flip) => (kind === 'roach3d'
      ? `<g transform="scale(${flip ? -1 : 1} 1)">${cgi('komutan', 56, 0, -4)}</g>`
      : `<g transform="scale(${flip ? -1 : 1} 1)">${person(color, ['helmet'])}${line('M10 0v-42', WOOD, 1.8)}</g>`),
    scenery,
    mound: neon ? 'none' : `#00000026`,
  };
}
