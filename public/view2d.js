// Klasik 2B görünüm (SVG). Kaleler ve surlar yukarı kayarak büyür, zeminin altı kırpılır.
import { DEFS, createArt } from './figures2d.js';
import { CASTLE_GOAL, CASTLE_LEFT, CASTLE_WIDTH, FENCE_LEFT, FENCE_WIDTH, GROUND, castleHeight, fenceHeight } from './layout.js';

const NS = 'http://www.w3.org/2000/svg';

export function createView(el, theme) {
  const art = createArt(theme);
  const sides = { me: theme.me, foe: theme.foe };
  const castle = (x, side) => {
    const { back, front } = art.castle(sides[side]);
    return `<g transform="translate(${x} ${GROUND})"><g data-shake="${side}"><g class="rise" data-castle="${side}">
      ${back}<g transform="translate(${side === 'me' ? 80 : 40} 12)"><g data-guard="${side}">${art.guard(sides[side].main, side === 'foe')}</g></g>${front}
    </g></g></g>`;
  };
  const fence = (x, side) => `<g transform="translate(${x} ${GROUND})"><g class="rise" data-fence="${side}">${art.fence()}</g></g>`;
  // Hedef: 100'e varınca kulenin dolduracağı kesik çizgili boş katlar ve üstünde taç
  const goalTop = GROUND - castleHeight(CASTLE_GOAL);
  const unit = theme.kind.startsWith('roach') ? ' kat' : '';
  const half = theme.kind.startsWith('roach') ? 40 : 58;
  const goal = (x) => {
    let floors = '';
    for (let y = goalTop + 24; y < GROUND; y += 24) floors += `M${x - half} ${y}h${half * 2}`;
    return `<g stroke="#fff" stroke-width="2.5" stroke-dasharray="7 6" fill="none"><path d="M${x - half} ${GROUND}V${goalTop}h${half * 2}V${GROUND}z" fill="#fff" fill-opacity=".2"/><path d="${floors}" stroke-width="1.5" opacity=".6"/></g>
      <g transform="translate(${x} ${goalTop + 34})"><path d="M-12-14l-3-13 8 5 7-9 7 9 8-5-3 13z" fill="#ffc928" stroke="#8a5b00" stroke-width="1.6" stroke-linejoin="round"/><rect x="-36" y="-15" width="72" height="23" rx="11.5" fill="#fff" stroke="#ffc928" stroke-width="2.5"/><text y="2" text-anchor="middle" font-size="16" font-weight="800" fill="#6b4a00">${CASTLE_GOAL}${unit}</text></g>`;
  };
  // Kulenin sayısı asıl sayıdır: takım renginde, altın çerçeveli, Hamamcan'da kat diye. Surunki sade gridir.
  const label = (x, width, name, side) => (name === 'fence-value' ? `<g transform="translate(${x} ${GROUND + 26})">
    <rect x="${-width / 2}" y="-12" width="${width}" height="24" rx="12" fill="var(--stone)" stroke="#ffffffb0" stroke-width="1.5"/>
    <text data-${name}="${side}" y="6.5" text-anchor="middle" font-size="18" font-weight="700" fill="#fff"></text></g>` : `<g transform="translate(${x} ${GROUND + 28})">
    <rect x="${-width / 2}" y="-15" width="${width}" height="30" rx="15" fill="var(--${side === 'me' ? 'mine' : 'theirs'})" stroke="#ffc928" stroke-width="4"/>
    <text data-${name}="${side}" y="8" text-anchor="middle" font-size="22" font-weight="800" fill="#fff"></text></g>`);

  el.innerHTML = `<svg viewBox="0 0 600 336" preserveAspectRatio="xMidYMax meet" overflow="visible" aria-hidden="true">
    <defs>${DEFS}<clipPath id="above"><rect x="-50" y="-100" width="700" height="${GROUND + 100}"/></clipPath></defs>
    ${art.scenery()}
    <ellipse cx="90" cy="${GROUND}" rx="92" ry="9" fill="${art.mound}"/><ellipse cx="510" cy="${GROUND}" rx="92" ry="9" fill="${art.mound}"/>
    ${goal(CASTLE_LEFT + CASTLE_WIDTH / 2)}${goal(600 - CASTLE_LEFT - CASTLE_WIDTH / 2)}
    <g clip-path="url(#above)">
      ${castle(CASTLE_LEFT, 'me')}${castle(600 - CASTLE_LEFT - CASTLE_WIDTH, 'foe')}
      ${fence(FENCE_LEFT, 'me')}${fence(600 - FENCE_LEFT - FENCE_WIDTH, 'foe')}
    </g>
    ${label(90, 82, 'castle-value', 'me')}${label(199, 44, 'fence-value', 'me')}
    ${label(510, 82, 'castle-value', 'foe')}${label(401, 44, 'fence-value', 'foe')}
  </svg>`;
  const svg = el.firstElementChild;
  const find = (name, side) => svg.querySelector(`[data-${name}="${side}"]`);

  return {
    theme,
    update(me, foe) {
      for (const [side, s] of [['me', me], ['foe', foe]]) {
        find('castle', side).style.transform = `translateY(${-castleHeight(s.castle)}px)`;
        find('fence', side).style.transform = `translateY(${-fenceHeight(s.fence)}px)`;
        find('castle-value', side).textContent = s.castle + unit;
        find('castle-value', side).parentNode.classList.toggle('low', s.castle <= 10);
        find('fence-value', side).textContent = s.fence;
      }
    },
    castlePoint(side) { // kalenin üstünün ekrandaki yeri
      const { left, top, width } = find('castle', side).getBoundingClientRect();
      return { x: left + width / 2, y: top + 30 };
    },
    fencePoint(side) { // surun üstünün ekrandaki yeri
      const { left, top, width } = find('fence', side).getBoundingClientRect();
      return { x: left + width / 2, y: top };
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
          g.innerHTML = art.figure(kind, opts);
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
