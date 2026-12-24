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
  const up = kind === 'ant' ? -3 : 0; // karıncanın başı daha büyük
  const GEAR = {
    helmet: {
      knight: () => shape('M-7-28a7 7.5 0 0 1 14 0z', '#9aa6b4') + line('M0-36q-4-5-8-3', '#c73a3a', 2.6),
      ottoman: () => shape('M-7-29q1-7 7-13 6 6 7 13z', '#2aa3a8') + line('M0-42v-4', GOLD, 1.6),
      ant: () => shape('M-9-32a10 9 0 0 1 20 0q-10 3-20 0z', '#c3ccd6'),
    },
    hood: {
      knight: () => shape('M-8-24q-1-13 9-12 7 1 6 7-8-1-9 5z', '#3f7a45'),
      ottoman: () => shape('M-4-33q3-9 8 0z', '#1f8a5f') + shape('M-7-30q0-5 7-5t7 5q-7 3-14 0z', '#f7f4ea'),
      ant: () => shape('M-9-32q2-12 14-10 6 3 7 9-10-2-21 1z', '#6cc04a'),
    },
    hardHat: {
      knight: () => shape('M-7-29a7 7 0 0 1 14 0h3v2.5H-7z', '#ffc928'),
      ottoman: () => shape('M-5-32l1-8h8l1 8z', '#d1432f') + shape('M-7-30q7-4 14 0v2q-7 2-14 0z', '#f7f4ea'),
      ant: () => shape('M-9-32a10 9 0 0 1 20 0h3v3H-9z', '#ffc928'),
    },
    wizard: {
      knight: () => shape('M-9-31h18L1-51z', '#5b3fb0') + shape('M-4-25q4 14 8 0z', '#eeeeee'),
      ottoman: () => shape('M-9-31h18L2-51z', '#2453b8') + shape('M-9-32h18v3H-9z', '#d1432f') + shape('M-4-26q4 15 8 0z', '#f7f4ea'),
      ant: () => shape('M-10-33h22L3-54z', '#5fae3a') + dot(2, -40, 2, GOLD),
    },
  };
  const TOOLS = {
    bow: () => line('M9-30L4-19l5 11', '#ffffff', 0.8) + line('M9-31q12 12 0 24', WOOD, 2.6) + line('M1-19h8', kind === 'ant' ? '#3a2118' : SKIN, 2.6),
    sword: () => line('M5-18l5 1', kind === 'ant' ? '#3a2118' : SKIN, 2.6) + shape('M9-18l9-15 3 1-8 16z', STEEL) + line('M8-20l6 5', GOLD, 2),
    hammer: () => `<g data-arm transform="translate(4 -19)">${line('M0 0l11-3', kind === 'ant' ? '#3a2118' : SKIN, 2.6)}${line('M9 2l4-13', WOOD, 2.6)}${shape('M7-18h13v8H7z', '#7d8894')}</g>`,
    wizard: () => line('M12 0v-37', WOOD, 2.4) + ball(12, -41, 4.5, '#ffe27a'),
    sack: () => shape('M-6-12q-17 0-14-14 4-8 10-5 9 4 4 19z', '#b98a52') + dot(-13, -22, 2.6, GOLD),
    barrel: () => keg(9, -17),
  };
  const keg = (x, y) => shape(`M${x - 6} ${y - 8}h13q3 8 0 16h-13q-3-8 0-16z`, '#8a5526') + line(`M${x - 7} ${y - 3}h15M${x - 7} ${y + 4}h15`, '#4a4f57', 1.2) + line(`M${x} ${y - 8}q1-6 6-7`, '#dddddd', 1.2) + dot(x + 6, y - 15, 2.8, '#ff9a1f');

  const BODY = {
    knight: (c) => line('M-3-9l-2 8M3-9l2 8', '#4a4038', 3)
      + shape('M-6.5-8l2.5-16h8l2.5 16z', c) + shade('M.5-24H4l2.5 16h-6z') + ball(0, -28, 5.5, SKIN),
    ottoman: (c) => shape('M-6-4h5v4h-6zM1-4h5l2 4H1z', '#8a3a24') + shape('M-5-24H5l4 20H-9z', c) + shape('M-7-15H7l.8 4H-7.8z', '#f7f4ea') + ball(0, -28.5, 5.5, SKIN),
    ant: (c) => line('M-6-9l-4 8M2-9l4 8M-1-9v8', '#3a2118', 1.8) + ball(-9, -13, 7.5, c, 5.5) + ball(0, -16, 5, c, 6)
      + line('M-2-36q-3-7-8-6M5-36q2-6 7-5', '#3a2118', 1.4) + ball(1, -28, 9, c),
  };
  const face = () => (kind === 'ant'
    ? dot(-1, -29, 3.2, '#ffffff') + dot(6, -29, 3.2, '#ffffff') + dot(0, -29, 1.4, '#111111') + dot(7, -29, 1.4, '#111111')
    : dot(3, -29, 1, '#2a1a12')
      + (kind === 'ottoman' && !style.pixel ? '<path d="M1-26.5q2.5-1.5 5 .2" stroke="#2a1a12" stroke-width="1.4" fill="none" stroke-linecap="round"/>' : '')
      + (style.smile ? '<path d="M0-26q2 2.4 4 0" stroke="#3b3450" stroke-width="1" fill="none" stroke-linecap="round"/>' : ''));
  const person = (color, gear = []) => BODY[kind](color) + face() + gear.map((g) => (GEAR[g]?.[kind]() ?? '') + (TOOLS[g]?.() ?? '')).join('');

  const rider = (color) => {
    const steed = kind === 'ant'
      ? line('M-14-12l-10-12-3 23M-4-10l-4 9M10-10l4 9M16-12l7 11', '#4d8f2c', 2.6) + shape('M-24-14q14-12 34-6 12-1 16 7-6 8-20 6-18 3-30-7z', '#6cc04a') + ball(26, -22, 7, '#6cc04a') + dot(28, -23, 2.4, '#ffffff') + dot(29, -23, 1.1, '#111111') + line('M29-28q3-9 10-9', '#4d8f2c', 1.4)
      : line('M-13-13l-5 12M-9-13l3 12M10-13l-3 12M14-13l6 12', '#5a3820', 3.4) + line('M-19-21q-9 3-8 13', '#3d2614', 3.4)
        + shape('M-19-22q15-6 30-1l8-15 10 6 2 5-9 1-6 15q-15 6-31 2z', kind === 'ottoman' ? '#f0ece0' : '#8a5a34');
    return steed + `<g transform="translate(-2 -14)">${person(color, ['helmet'])}${line('M-4-13l42-7', '#d8c39c', 2)}${shape('M36-24l11 2-9 5z', STEEL)}</g>`;
  };

  const SKINS = { knight: ['#7fae5a', '#7b5232', '#e9dcc3'], ottoman: ['#2aa3a8', '#d1432f', '#f7f4ea'], ant: ['#5b4a9b', '#8d5fd6', '#ffc928'] };
  const giant = () => {
    const [skin, cloth, horn] = SKINS[kind];
    return line('M-10-22l-2 17M10-22l2 17', skin, 12) + shape('M-22-20l6-46h32l6 46z', cloth) + shade('M2-66h14l6 46H2z')
      + shape('M-12-88l-6-14 14 8zM12-88l8-14-1 17z', horn) + ball(0, -78, 15, skin)
      + dot(3, -81, 3.6, '#ffffff') + dot(10, -81, 3.2, '#ffffff') + dot(4, -81, 1.6, '#111111') + dot(11, -81, 1.5, '#111111')
      + shape('M0-71h12l-2 4-2-3-2 3-2-3-2 3z', '#ffffff')
      + `<g data-arm transform="translate(14 -58)">${line('M0 0l20 4', skin, 9)}${shape('M20 8l4-40q12-10 15 3l-13 39z', WOOD)}</g>`;
  };

  const DRAKE = { knight: ['#c8372d', '#f0803a', '#f1d489'], ottoman: ['#1f8a5f', '#d1432f', '#f7f4ea'], ant: ['#5fae3a', '#bfe6fa', '#ffe08a'] };
  const dragon = () => {
    const [skin, wing, belly] = DRAKE[kind];
    return shape('M-30 6q-26 14-46-4 6-1 10-6 16 8 36-2z', skin) + ball(0, 0, 37, skin, 15) + flat(round(3, 7, 27, 6), belly)
      + shape('M24-6q14-24 28-20l22 8-1 8-20 2q-9 13-22 12z', skin) + shape('M44-24l-9-12 17 8z', belly) + dot(54, -19, 2.8, '#ffe04a') + dot(55, -19, 1.2, '#111111')
      + `<g data-wing>${shape('M-10-8L-34-56l20 9 12-11 12 14 16-2L14-8z', wing)}</g>`;
  };
  const phoenix = () => line('M-16 2q-26 4-38 20M-16 4q-20 12-22 26', kind === 'ottoman' ? '#2aa3a8' : '#ff8a1f', 5) + ball(0, 0, 20, kind === 'ottoman' ? '#d1432f' : '#ff6a1f', 10)
    + ball(20, -8, 8, '#ffb52e') + shape('M27-10l10 3-10 4z', '#8a4a1a') + dot(22, -10, 1.7, '#111111')
    + `<g data-wing>${shape('M-8-4L-22-38 2-26 14-38 12-4z', kind === 'ottoman' ? '#2453b8' : '#ffb52e')}</g>`;
  const flame = () => shape('M0 0c-12 0-14-12-7-20 1 5 4 5 4 0 0-7 3-10 6-14 0 9 11 13 10 23-1 7-6 11-13 11z', '#ff7a1a') + flat('M0-1c-6 0-7-7-3-11 2-3 3-5 3-8 3 5 7 8 6 13-1 4-3 6-6 6z', '#ffe05a');

  // İskele ve vinç savaş alanının kendi koordinatlarıyla çizilir
  const beams = (d, color, size) => (style.pixel ? `<path d="${d}" stroke="${color}" stroke-width="${size}" fill="none" shape-rendering="crispEdges"/>` : line(d, color, size));

  const figures = {
    person: (o) => `<g transform="scale(${o.flip ? -1 : 1} 1)">${person(o.color, o.gear)}</g>`,
    rider: (o) => rider(o.color),
    giant, dragon, phoenix, flame,
    star: (o) => shape('M0-8l2.4 5.6L8 0 2.4 2.4 0 8l-2.4-5.6L-8 0l5.6-2.4z', o.color),
    dot: (o) => (style.pixel ? `<path d="M${-o.r} ${-o.r}h${2 * o.r}v${2 * o.r}h${-2 * o.r}z" fill="${o.color}"/>` : `<circle r="${o.r}" fill="${tone(o.color)}"${w > 1 ? ` stroke="${ink}" stroke-width="${w * 0.6}"` : ''}/>`),
    arrow: () => line('M-14 0h22', WOOD, 1.8) + shape('M8-4l9 4-9 4z', STEEL) + line('M-16-3l4 3-4 3', '#ffffff', 1.2),
    spear: () => line('M-22 0h37', '#a87a45', 2.4) + shape('M14-4.5l13 4.5-13 4.5z', STEEL),
    boulder: () => (kind === 'ant' ? ball(0, 1, 8, '#a8642c', 9) + shape('M-9-2a9 7 0 0 1 18 0q-9 3-18 0z', '#6b3f1c') : shape('M-9-3l5-7 8 1 6 6-1 8-7 5-8-2-4-6z', '#7d8894') + shade('M3-9l7 6-1 8-7 5z')),
    torch: () => line('M-13 0h16', WOOD, 3.4) + `<g transform="translate(6 5) scale(.55)">${flame()}</g>`,
    barrel: () => keg(9, -17),
    blast: () => ball(0, 0, 40, '#ffb02e') + ball(0, 0, 24, '#fff3b0'),
    catapult: () => line('M-20-8L0-34 20-8', WOOD, 5) + line('M-28-8h56', WOOD, 5)
      + `<g data-arm transform="translate(0 -32)">${line('M14 6L-38-4', '#5b3a1e', 4)}<g data-load>${ball(-39, -11, 8, kind === 'ant' ? '#a8642c' : '#7d8894')}</g>${shape('M-49-9h20q-3 9-10 9t-10-9z', '#5b3a1e')}</g>`
      + [-20, 20].map((x) => ball(x, -7, 8, '#8a5a34') + dot(x, -7, 2.4, '#e9dcc3')).join(''),
    scaffold({ top }) {
      const levels = [];
      for (let y = GROUND - 28; y > top; y -= 28) levels.push(`M22 ${y}H158`);
      return beams(`M26 ${GROUND}V${top}M58 ${GROUND}V${top}M122 ${GROUND}V${top}M154 ${GROUND}V${top}${levels.join('')}`, kind === 'ant' ? '#a87a45' : '#b07b3e', 3);
    },
    crane: ({ top }) => beams(`M176 ${GROUND}V${top - 62}M184 ${GROUND}V${top - 62}M196 ${top - 58}H84`, '#e0a21b', 3.4),
    block: () => beams('M0-60V-12', '#555555', 1.2) + shape('M-15-12h30v18h-30z', '#c9d3dd'),
    brick: () => shape('M-9-6h18v11H-9z', kind === 'ant' ? '#a8642c' : kind === 'ottoman' ? '#f7f4ea' : '#b5533c'),
    gem: (o) => shape('M-7-4l7-7 7 7-7 13z', o.color),
    orb: (o) => ball(0, 0, 12, o.color) + dot(0, 0, 6, '#ffffff'),
    cloud: () => shape('M-66 6q-2-24 22-26 6-24 34-22 14-12 34 4 26-4 28 18 20 2 20 18-6 14-24 10H-50q-14 2-16-2z', '#3a2e55'),
    bolt: () => shape('M0 0l-13 34h11l-9 34 26-44H3L14 0z', '#ffe27a'),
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
  const FENCES = {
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
    knight: () => line('M0-2v-10', land.trunk, 4) + shape('M-17-10L0-46l17 36z', land.tree) + shade('M0-46l17 36H4z') + shape('M-12-30L0-62l12 32z', land.tree2),
    ottoman: () => line('M0-2v-8', land.trunk, 3.4) + shape('M0-76q13 34 8 60-8 9-16 0-5-26 8-60z', land.tree) + shade('M0-76q13 34 8 60-3 3-6 4 4-32-2-64z'),
    ant: () => shape('M-5 0q3-14 1-26h8q-2 12 1 26z', land.trunk) + shape('M-20-22q1-24 20-24t20 24q-20 8-40 0z', land.tree) + dot(-7, -34, 3.4, land.tree2) + dot(6, -37, 3, land.tree2) + dot(11, -28, 2.6, land.tree2),
  };
  function scenery() {
    const horizon = GROUND - 16;
    let hills = `M-1800 ${horizon + 30}V${horizon - 20}`;
    for (let x = -1800, i = 0; x < 2400; x += 300, i++) hills += `q150 ${-[70, 110, 50, 90][i % 4]} 300 0`;
    let trees = '';
    for (let x = -960, i = 0; x < 1560; x += 76, i++) {
      const size = 0.6 + ((i * 37) % 10) / 18;
      trees += `<g transform="translate(${x + ((i * 53) % 34)} ${horizon + 3}) scale(${size})">${TREES[kind]()}</g>`;
    }
    const dark = neon ? ` stroke="${land.grass}" stroke-width="2"` : w > 1 ? ` stroke="${ink}" stroke-width="${w}"` : '';
    return `<path d="${hills}V${horizon + 30}z" fill="${neon ? '#1a0f38' : land.hill}"${neon ? ` stroke="${land.hill}" stroke-width="2"` : ''}/>${style.overlay === 'hatch' || style.overlay === 'scribble' ? `<path d="${hills}V${horizon + 30}z" fill="url(#ov-${style.overlay})"/>` : ''}
      ${trees}<path d="M-3000 ${horizon}H3600V3000H-3000z" fill="${neon ? '#120a26' : land.grass}"${dark}/>`;
  }

  return {
    figure: (name, opts) => figures[name](opts),
    castle: (team) => big(() => CASTLES[kind](team)),
    fence: () => big(FENCES[kind]),
    guard: (color, flip) => `<g transform="scale(${flip ? -1 : 1} 1)">${person(color, ['helmet'])}${line('M10 0v-42', WOOD, 1.8)}</g>`,
    scenery,
    mound: neon ? 'none' : `#00000026`,
    up,
  };
}
