import { THEMES } from './themes.js';

// Oyuncunun görünüm tercihleri (bu cihazda saklanır)
const saved = (key, options, fallback) => {
  const value = localStorage.getItem(key);
  return options.includes(value) ? value : fallback;
};

const level = (key, fallback) => { // 0-100
  const value = localStorage.getItem(key);
  return value !== null && value >= 0 && value <= 100 ? Number(value) : fallback;
};

export const settings = {
  view: saved('view', ['2d', '3d'], '2d'),
  theme: saved('theme', Object.keys(THEMES), 'hamamcan3d'),
  effectsVolume: level('effectsVolume', 65),
  musicVolume: level('musicVolume', 30),
  muted: localStorage.getItem('muted') === 'true',
  anim: localStorage.getItem('anim') !== 'false',
  titles: localStorage.getItem('titles') === 'true', // kartın üstündeki ad
};

export function saveSetting(key, value) {
  settings[key] = value;
  localStorage.setItem(key, value);
}

// kind: 'stat' | 'card'
export function iconEl(kind, key, themeId = settings.theme) {
  const img = document.createElement('img');
  const safeId = themeId in THEMES ? themeId : 'hamamcan3d';
  const art = THEMES[safeId].art?.[`${kind}-${key}`];
  img.src = art ? `art/${safeId}/${art}.webp` : `icons/${safeId}/${kind}-${key}.svg`;
  if (art) img.className = 'cgi-art';
  img.alt = '';
  img.draggable = false;
  return img;
}
