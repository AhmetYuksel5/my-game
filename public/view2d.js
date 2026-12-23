// Klasik 2B görünüm (SVG). Kaleler ve surlar yukarı kayarak büyür, zeminin altı kırpılır.
import { CASTLE_LEFT, CASTLE_WIDTH, FENCE_LEFT, FENCE_WIDTH, GROUND, castleHeight, fenceHeight } from './layout.js';

const NS = 'http://www.w3.org/2000/svg';

// ---- Figürler. (0,0) ayakların bastığı noktadır, yüz sağa bakar. ----
const person = (color, extra = '', skin = '#f0c9a0') => `
  <path d="M-3-10l-3 10M3-10l3 10" stroke="#33291f" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M-6-9l2-14h8l2 14z" fill="${color}"/><circle cy="-28" r="5.5" fill="${skin}"/>${extra}`;
const helmet = '<path d="M-6.5-28a6.5 6.5 0 0 1 13 0z" fill="#8b98a6"/><path d="M0-35v-4" stroke="#8b98a6" stroke-width="2"/>';
const hood = '<path d="M-7-25q0-11 8-10 6 1 5 6-7-2-8 5z" fill="#3c5b34"/>';
const hardHat = '<path d="M-6.5-29a6.5 6.5 0 0 1 13 0h3v2H-6.5z" fill="#ffc928"/>';
const bow = '<path d="M9-30q11 11 0 22" fill="none" stroke="#6b4423" stroke-width="2.5"/><path d="M9-30L4-19l5 11" fill="none" stroke="#fff" stroke-width=".8"/><path d="M0-19h9" stroke="#f0c9a0" stroke-width="3"/>';
const sword = '<path d="M5-18l5 1" stroke="#f0c9a0" stroke-width="3"/><path d="M10-17l9-13" stroke="#e8eef4" stroke-width="3"/><path d="M8-20l5 5" stroke="#6b4423" stroke-width="2.5"/>';
const hammer = '<g data-arm transform="translate(4 -19)"><path d="M0 0l12-4" stroke="#f0c9a0" stroke-width="3"/><path d="M9 2l4-14" stroke="#6b4423" stroke-width="2.5"/><rect x="8" y="-17" width="12" height="7" rx="1" fill="#59636e"/></g>';
const wizardGear = '<path d="M-8-31h16L1-49z" fill="#4b3a9b"/><path d="M-4-25q4 14 8 0z" fill="#eee"/><path d="M11 0v-38" stroke="#6b4423" stroke-width="2.5"/><circle cx="11" cy="-41" r="4.5" fill="#ffe27a"/>';
const sack = '<path d="M-6-14q-15-2-13-13 3-7 9-5 8 3 4 18z" fill="#a97a45"/><circle cx="-13" cy="-22" r="3" fill="#ffd54a"/>';
const barrel = '<g transform="translate(9 -17)"><rect x="-6" y="-8" width="13" height="16" rx="3" fill="#7a4a24"/><path d="M-6-3h13M-6 4h13" stroke="#333" stroke-width="1.5"/><path d="M0-8q1-6 6-7" fill="none" stroke="#ddd" stroke-width="1.5"/><circle cx="6" cy="-15" r="2.5" fill="#ff9a1f"/></g>';
const rider = (color) => `
  <g stroke="#5a3820" stroke-width="4" stroke-linecap="round"><path data-legs d="M-13-14l-6 14M-9-14l3 14M10-14l-3 14M14-14l6 14"/></g>
  <path d="M-19-22q15-6 30-1l8-14 10 5 1 5-8 1-6 15q-15 6-31 2z" fill="#7a4e2d"/><path d="M-19-21q-9 3-8 13" fill="none" stroke="#3d2614" stroke-width="4"/>
  <g transform="translate(-2 -14)">${person(color, helmet)}<path d="M-4-14l42-7" stroke="#d8c39c" stroke-width="2.5"/><path d="M36-24l10 1-9 5z" fill="#e8eef4"/></g>`;
const giant = `
  <path d="M-10-24l-3 24M10-24l3 24" stroke="#5c7a45" stroke-width="13" stroke-linecap="round"/><path d="M-21-20l5-46h32l5 46z" fill="#7b5232"/>
  <circle cy="-78" r="15" fill="#86a867"/><circle cx="6" cy="-81" r="3" fill="#fff"/><circle cx="7" cy="-81" r="1.4"/><path d="M0-70q7 4 12 0" fill="none" stroke="#2d3b20" stroke-width="2"/>
  <path d="M-8-91l-4-9 9 6M8-91l5-9-1 11" fill="#e9dcc3"/>
  <g data-arm transform="translate(14 -58)"><path d="M0 0l20 4" stroke="#86a867" stroke-width="10" stroke-linecap="round"/><path d="M20 8l4-40q12-10 15 3l-13 39z" fill="#5b3a1e"/></g>`;
const dragon = `
  <path d="M-34 4q-24 12-42-2 14 16 42 12z" fill="#2f8a57"/><ellipse rx="37" ry="15" fill="#36a067"/><ellipse cx="3" cy="6" rx="28" ry="8" fill="#f1d489"/>
  <path d="M26-6q14-22 26-19l22 7-1 8-20 2q-9 11-20 12z" fill="#36a067"/><path d="M46-24l-9-11 16 8z" fill="#f1d489"/><circle cx="54" cy="-19" r="2.6" fill="#ffd400"/>
  <g data-wing><path d="M-8-8L-34-56l20 9 12-11 12 14 16-2L14-8z" fill="#1f6b43"/></g>`;
const phoenix = `
  <path d="M-16 2q-26 4-38 20M-16 4q-20 12-22 26" stroke="#ff8a1f" stroke-width="6" fill="none" stroke-linecap="round"/><ellipse rx="20" ry="10" fill="#ff6a1f"/>
  <circle cx="20" cy="-8" r="8" fill="#ffb52e"/><path d="M27-9l9 3-9 3z" fill="#7a3b10"/><circle cx="22" cy="-10" r="1.6"/><g data-wing><path d="M-6-4L-22-38 2-26 14-38 12-4z" fill="#ffb52e"/></g>`;
const flame = '<path d="M0 0c-12 0-14-12-7-20 1 5 4 5 4 0 0-7 3-10 6-14 0 9 11 13 10 23-1 7-6 11-13 11z" fill="#ff7a1a"/><path d="M0 0c-6 0-7-7-3-11 2-3 3-5 3-8 3 5 7 8 6 13-1 4-3 6-6 6z" fill="#ffe05a"/>';
const star = (c) => `<path d="M0-7l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="${c}"/>`;

const GEAR = { helmet, hood, hardHat, bow, sword, hammer, wizard: wizardGear, sack, barrel };

const FIGURES = {
  person: (o) => `<g transform="scale(${o.flip ? -1 : 1} 1)">${person(o.color, o.gear.map((g) => GEAR[g]).join(''))}</g>`,
  rider: (o) => rider(o.color),
  giant: () => giant,
  dragon: () => dragon,
  phoenix: () => phoenix,
  flame: () => flame,
  star: (o) => star(o.color),
  dot: (o) => `<circle r="${o.r}" fill="${o.color}"/>`,
  arrow: () => '<path d="M-13 0h22" stroke="#6b4423" stroke-width="2"/><path d="M8-3.5l8 3.5-8 3.5z" fill="#dfe6ee"/><path d="M-15-3l5 3-5 3" stroke="#fff" fill="none" stroke-width="1.5"/>',
  spear: () => '<path d="M-22 0h38" stroke="#8a6236" stroke-width="3"/><path d="M15-4.5l12 4.5-12 4.5z" fill="#dfe6ee"/>',
  boulder: () => '<circle r="9" fill="#6d747c"/><circle cx="-3" cy="-3" r="3" fill="#98a1aa"/>',
  torch: () => `<path d="M-12 0h16" stroke="#6b4423" stroke-width="4"/><g transform="translate(6 5) scale(.5)">${flame}</g>`,
  barrel: () => barrel,
  blast: () => '<circle r="40" fill="#ffb02e"/><circle r="24" fill="#fff3b0"/>',
  catapult: () => `<path d="M-28-8h56M-20-8L0-34 20-8" stroke="#7a5230" stroke-width="6" fill="none"/>
    <g data-arm transform="translate(0 -32)"><path d="M14 6L-38-4" stroke="#5b3a1e" stroke-width="5"/><path d="M-46-10q8 12 14 2z" fill="#3d2614"/><circle data-load cx="-39" cy="-11" r="8" fill="#6d747c"/></g>
    ${[-20, 20].map((x) => `<circle cx="${x}" cy="-7" r="8" fill="#5b3a1e"/><circle cx="${x}" cy="-7" r="2.5" fill="#d8c39c"/>`).join('')}`,
  scaffold({ top }) {
    const levels = [];
    for (let y = GROUND - 28; y > top; y -= 28) levels.push(`M22 ${y}H158`);
    return `<path d="M26 ${GROUND}V${top}M58 ${GROUND}V${top}M122 ${GROUND}V${top}M154 ${GROUND}V${top}${levels.join('')}" stroke="#b07b3e" stroke-width="3.5" fill="none"/>`;
  },
  crane: ({ top }) => `<path d="M176 ${GROUND}V${top - 62}M184 ${GROUND}V${top - 62}M196 ${top - 58}H84" stroke="#e0a21b" stroke-width="4" fill="none"/>`,
  block: () => '<path d="M0-60V-12" stroke="#444" stroke-width="1.5"/><path d="M-15-12h30v18h-30z" fill="#c9d3dd" stroke="#6d7b89" stroke-width="2"/>',
  brick: () => '<rect x="-9" y="-6" width="18" height="11" rx="1" fill="#b5533c" stroke="#e3c9ae" stroke-width="1.5"/>',
  gem: (o) => `<path d="M-6-4l6-6 6 6-6 11z" fill="${o.color}" stroke="#fff"/>`,
  orb: (o) => `<circle r="13" fill="${o.color}" opacity=".5"/><circle r="7" fill="#fff"/>`,
  cloud: () => '<g fill="#2b2140"><circle cx="-42" r="24"/><circle cx="-12" cy="-12" r="30"/><circle cx="26" cy="-6" r="28"/><circle cx="52" cy="4" r="20"/></g>',
  bolt: () => '<path d="M0 0l-13 34h11l-9 34 26-44H3L14 0z" fill="#ffe27a" stroke="#fff"/>',
};

// ---- Kaleler ----
// Surdaki muhafız; bazı saldırılarda vurulup düşer
const guard = (x, color, side) => `<g transform="translate(${x} 12)"><g data-guard="${side}">
    <path d="M-6-9l2-14h8l2 14z" fill="${color}"/><circle cy="-28" r="5.5" fill="#f0c9a0"/><path d="M-6.5-28a6.5 6.5 0 0 1 13 0z" fill="#8b98a6"/>
    <path d="M${side === 'me' ? 9 : -9} 0v-42" stroke="#6b4423" stroke-width="2"/></g></g>`;

function castle(x, wall, dark, flag, side) {
  const windows = [];
  for (let y = 24; y < 210; y += 38) {
    for (const wx of [38, 56, 74]) windows.push(`<path d="M${wx} ${y + 16}v-10a4 4 0 0 1 8 0v10z"/>`);
  }
  const tower = (tx) => `<rect x="${tx}" width="28" height="240" fill="${wall}"/>
    <rect x="${tx + 20}" width="8" height="240" fill="${dark}" opacity=".5"/>
    <path d="M${tx - 5} 1l19-38 19 38z" fill="${flag}"/>`;
  return `<g transform="translate(${x} ${GROUND})"><g data-shake="${side}"><g class="rise" data-castle="${side}">
    ${guard(side === 'me' ? 80 : 40, flag, side)}
    <path d="M60 14v-48" stroke="#5b4630" stroke-width="3"/><path d="M61-34l26 8-26 8z" fill="${flag}"/>
    <path d="M22 240V4h10v8h10V4h10v8h16V4h10v8h10V4h10v236z" fill="${dark}"/>
    <g fill="#27303f">${windows.join('')}</g>${tower(0)}${tower(92)}
  </g></g></g>`;
}

// Kale ve surun altındaki sayı
const label = (x, width, color, name, side) => `<g transform="translate(${x} ${GROUND + 28})">
  <rect x="${-width / 2}" y="-15" width="${width}" height="30" rx="15" fill="${color}" stroke="#fff" stroke-width="2.5"/>
  <text data-${name}="${side}" y="8.5" text-anchor="middle" font-size="24" font-weight="800" fill="#fff"></text></g>`;

const fence = (x, side) => `<g transform="translate(${x} ${GROUND})"><g class="rise" data-fence="${side}">
  <rect width="18" height="240" fill="url(#brick)"/><rect x="-3" width="24" height="7" fill="#e9dcc3"/></g></g>`;

export function createView(el) {
  el.innerHTML = `<svg viewBox="0 0 600 336" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <defs>
      <clipPath id="above"><rect x="-50" y="-100" width="700" height="${GROUND + 100}"/></clipPath>
      <pattern id="brick" width="18" height="12" patternUnits="userSpaceOnUse">
        <rect width="18" height="12" fill="#e3c9ae"/><path d="M0 0h8v5H0zM10 0h8v5h-8zM0 6h3v5H0zM5 6h9v5H5zM16 6h2v5h-2z" fill="#b5533c"/>
      </pattern>
    </defs>
    <g clip-path="url(#above)">
      ${castle(CASTLE_LEFT, '#c3d2e2', '#8fa3b8', '#2563a8', 'me')}${castle(600 - CASTLE_LEFT - CASTLE_WIDTH, '#e5c4a0', '#bd946c', '#b83a3a', 'foe')}
      ${fence(FENCE_LEFT, 'me')}${fence(600 - FENCE_LEFT - FENCE_WIDTH, 'foe')}
    </g>
    <ellipse cx="90" cy="${GROUND + 4}" rx="90" ry="9" fill="#4d8437"/><ellipse cx="510" cy="${GROUND + 4}" rx="90" ry="9" fill="#4d8437"/>
    ${label(90, 64, '#2563a8', 'castle-value', 'me')}${label(199, 54, '#2563a8', 'fence-value', 'me')}
    ${label(510, 64, '#b83a3a', 'castle-value', 'foe')}${label(401, 54, '#b83a3a', 'fence-value', 'foe')}
  </svg>`;
  const svg = el.firstElementChild;
  const find = (name, side) => svg.querySelector(`[data-${name}="${side}"]`);

  return {
    update(me, foe) {
      for (const [side, s] of [['me', me], ['foe', foe]]) {
        find('castle', side).style.transform = `translateY(${-castleHeight(s.castle)}px)`;
        find('fence', side).style.transform = `translateY(${-fenceHeight(s.fence)}px)`;
        find('castle-value', side).textContent = s.castle;
        find('fence-value', side).textContent = s.fence;
      }
    },
    castlePoint(side) { // kalenin üstünün ekrandaki yeri
      const { left, top, width } = find('castle', side).getBoundingClientRect();
      return { x: left + width / 2, y: top + 30 };
    },
    shake: (side, dx) => find('shake', side).setAttribute('transform', `translate(${dx} 0)`),
    guard(side, visible) { find('guard', side).style.display = visible ? '' : 'none'; },
    addLayer(mirrored) {
      const root = document.createElementNS(NS, 'g');
      if (mirrored) root.setAttribute('transform', 'translate(600 0) scale(-1 1)');
      svg.append(root);
      return {
        remove: () => root.remove(),
        add(kind, opts) {
          const g = document.createElementNS(NS, 'g');
          g.innerHTML = FIGURES[kind](opts);
          g.style.display = 'none';
          root.append(g);
          const arm = g.querySelector('[data-arm]');
          const armBase = arm?.getAttribute('transform');
          return {
            place(x, y, rot, sx, sy) {
              g.style.display = '';
              g.setAttribute('transform', `translate(${x} ${y}) rotate(${rot}) scale(${sx} ${sy})`);
            },
            opacity: (v) => g.setAttribute('opacity', v),
            arm: (deg) => arm.setAttribute('transform', `${armBase} rotate(${deg})`),
            flap: (k) => g.querySelector('[data-wing]').setAttribute('transform', `scale(1 ${k})`),
            load(visible) { g.querySelector('[data-load]').style.display = visible ? '' : 'none'; },
            remove: () => g.remove(),
          };
        },
      };
    },
    destroy: () => el.replaceChildren(),
  };
}
