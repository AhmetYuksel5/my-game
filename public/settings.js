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
  theme: saved('theme', Object.keys(THEMES), 'hamamcan'),
  effectsVolume: level('effectsVolume', 80),
  musicVolume: level('musicVolume', 40),
  muted: localStorage.getItem('muted') === 'true',
  anim: localStorage.getItem('anim') !== 'false',
  quips: localStorage.getItem('quips') !== 'false',
  voice: localStorage.getItem('voice') !== 'false',
};

export function saveSetting(key, value) {
  settings[key] = value;
  localStorage.setItem(key, value);
}

// kind: 'stat' | 'card'
export function iconEl(kind, key, theme = settings.theme) {
  const img = document.createElement('img');
  const art = THEMES[theme]?.art?.[`${kind}-${key}`];
  img.src = art ? `art/${theme}/${art}.webp` : `icons/${theme}/${kind}-${key}.svg`;
  if (art) img.className = 'cgi-art';
  img.alt = '';
  img.draggable = false;
  return img;
}
