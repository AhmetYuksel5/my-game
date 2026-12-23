// Savaş alanı çizimi. Kaleler ve surlar yukarı kayarak büyür, zeminin altı kırpılır.
const GROUND = 290;
const CASTLE_SCALE = 2; // kale puanı başına piksel

function castle(x, wall, dark, flag, side) {
  const windows = [];
  for (let y = 24; y < 210; y += 38) {
    for (const wx of [38, 56, 74]) windows.push(`<path d="M${wx} ${y + 16}v-10a4 4 0 0 1 8 0v10z"/>`);
  }
  const tower = (tx) => `<rect x="${tx}" width="28" height="240" fill="${wall}"/>
    <rect x="${tx + 20}" width="8" height="240" fill="${dark}" opacity=".5"/>
    <path d="M${tx - 5} 1l19-38 19 38z" fill="${flag}"/>`;
  return `<g transform="translate(${x} ${GROUND})"><g class="rise" data-castle="${side}">
    <path d="M60 14v-48" stroke="#5b4630" stroke-width="3"/><path d="M61-34l26 8-26 8z" fill="${flag}"/>
    <path d="M22 240V4h10v8h10V4h10v8h16V4h10v8h10V4h10v236z" fill="${dark}"/>
    <g fill="#27303f">${windows.join('')}</g>${tower(0)}${tower(92)}
  </g></g>`;
}

const fence = (x, side) => `<g transform="translate(${x} ${GROUND})"><g class="rise" data-fence="${side}">
  <rect width="18" height="240" fill="url(#brick)"/><rect x="-3" width="24" height="7" fill="#e9dcc3"/></g></g>`;

export function createScene(el) {
  el.innerHTML = `<svg viewBox="0 0 600 310" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <defs>
      <clipPath id="above"><rect x="-50" y="-100" width="700" height="${GROUND + 100}"/></clipPath>
      <pattern id="brick" width="18" height="12" patternUnits="userSpaceOnUse">
        <rect width="18" height="12" fill="#e3c9ae"/><path d="M0 0h8v5H0zM10 0h8v5h-8zM0 6h3v5H0zM5 6h9v5H5zM16 6h2v5h-2z" fill="#b5533c"/>
      </pattern>
    </defs>
    <g clip-path="url(#above)">
      ${castle(30, '#c3d2e2', '#8fa3b8', '#2563a8', 'me')}${castle(450, '#e5c4a0', '#bd946c', '#b83a3a', 'foe')}
      ${fence(190, 'me')}${fence(392, 'foe')}
    </g>
    <ellipse cx="90" cy="${GROUND + 4}" rx="90" ry="9" fill="#4d8437"/><ellipse cx="510" cy="${GROUND + 4}" rx="90" ry="9" fill="#4d8437"/>
  </svg>`;
  const move = (sel, up) => { el.querySelector(sel).style.transform = `translateY(${-up}px)`; };
  return (me, foe) => {
    for (const [side, s] of [['me', me], ['foe', foe]]) {
      // Yıkılan kale çatısıyla birlikte zemine gömülür
      move(`[data-castle="${side}"]`, s.castle > 0 ? 12 + Math.min(s.castle, 110) * CASTLE_SCALE : -50);
      move(`[data-fence="${side}"]`, s.fence > 0 ? 8 + Math.min(s.fence, 100) * CASTLE_SCALE : -10);
    }
  };
}
