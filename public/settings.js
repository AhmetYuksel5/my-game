// Oyuncunun görünüm tercihleri (bu cihazda saklanır)
export const ICON_SETS = {
  emoji: 'Emoji',
  '01-piksel': 'Piksel',
  '02-cini': 'İznik çinisi',
  '03-karinca': 'Karıncalar',
  '04-vitray': 'Vitray',
  '05-agac-baski': 'Ağaç baskı',
  '06-low-poly': 'Köşeli 3B',
  '07-kagit-kesme': 'Kâğıt kesme',
  '08-neon': 'Neon',
  '09-altin-madalyon': 'Altın kabartma',
  '10-pastel-boya': 'Pastel boya',
};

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
  icons: saved('icons', Object.keys(ICON_SETS), '03-karinca'),
  effectsVolume: level('effectsVolume', 80),
  musicVolume: level('musicVolume', 40),
  muted: localStorage.getItem('muted') === 'true',
};

export function saveSetting(key, value) {
  settings[key] = value;
  localStorage.setItem(key, value);
}

// kind: 'stat' | 'card'
export function iconEl(kind, key, emoji) {
  if (settings.icons === 'emoji') {
    const span = document.createElement('span');
    span.textContent = emoji;
    return span;
  }
  const img = document.createElement('img');
  img.src = `icons/${settings.icons}/${kind}-${key}.svg`;
  img.alt = '';
  img.draggable = false;
  return img;
}
