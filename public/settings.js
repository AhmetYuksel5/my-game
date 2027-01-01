import { THEMES, resolveTheme } from './themes.js';

// Oyuncunun görünüm tercihleri (bu cihazda saklanır)
const saved = (key, options, fallback) => {
  const value = localStorage.getItem(key);
  return options.includes(value) ? value : fallback;
};

const level = (key, fallback) => { // 0-100
  const value = localStorage.getItem(key);
  return value !== null && value >= 0 && value <= 100 ? Number(value) : fallback;
};

const CLASSIC_THEMES = Object.keys(THEMES).filter((k) => k !== 'hamamcan3d');
const initialTheme = saved('theme', Object.keys(THEMES), 'hamamcan3d');

export const settings = {
  view: saved('view', ['2d', '3d'], '2d'),
  theme: initialTheme,
  classicTheme: saved('classicTheme', CLASSIC_THEMES, initialTheme !== 'hamamcan3d' ? initialTheme : 'sovalye'),
  hamamcan: initialTheme === 'hamamcan3d' ? true : localStorage.getItem('hamamcan') === 'true',
  effectsVolume: level('effectsVolume', 80),
  musicVolume: level('musicVolume', 40),
  muted: localStorage.getItem('muted') === 'true',
  anim: localStorage.getItem('anim') !== 'false',
  titles: localStorage.getItem('titles') === 'true', // kartın üstündeki ad
};

export function saveSetting(key, value) {
  settings[key] = value;
  localStorage.setItem(key, value);
}

// kind: 'stat' | 'card'
export function iconEl(kind, key, themeId = settings.theme, hamamcanMode = settings.hamamcan) {
  const img = document.createElement('img');
  const active = resolveTheme(themeId, hamamcanMode);
  const art = active.art?.[`${kind}-${key}`];
  img.src = art ? `art/${active.id}/${art}.webp` : `icons/${active.iconTheme ?? active.id}/${kind}-${key}.svg`;
  if (art) img.className = 'cgi-art';
  img.alt = '';
  img.draggable = false;
  return img;
}
