// Temalar. Bir tema simgeleri, kart ve menü renklerini, savaş alanını ve figürleri birlikte belirler;
// böylece ekrandaki her şey aynı çizim dilini konuşur.
//
//   kind  : yapıların ve kişilerin biçimi  knight | ottoman | ant | roach
//   style : 2B çizim dili (figures2d.js)
//     line kontur kalınlığı, ink kontur rengi, shade gölge koyuluğu,
//     overlay dolgu dokusu (hatch | scribble | sheen | glass), shadow kâğıt gölgesi, pixel, neon
//   solid : 3B çizim dili (view3d.js)  geo smooth | low | voxel, shine parlak metal
//   me/foe: takım renkleri { main, wall, dark }
//   land  : gökyüzü, tepe, çimen, ağaç
//   words : (isteğe bağlı) kaynak ve kartların bu temadaki adları, konuşma balonları (quips); kurallar değişmez
//   sounds: (isteğe bağlı) temaya özel sesler (sound.js, cuesFor)
//   anims : (isteğe bağlı) kartın bu temadaki animasyonu
//   css   : style.css değişkenleri; yazılmayanlar varsayılan değerini korur
// Simgeler public/icons/<tema>/ içindedir.

import { HAMAMCAN_PLUS_QUIPS, HAMAMCAN_QUIPS } from './quips.js';

const blue = { main: '#2f63b0', wall: '#bcc7d6', dark: '#8d99ae' };
const red = { main: '#b8343f', wall: '#dcc7a6', dark: '#b3966f' };
const HAMAMCAN_SOUNDS = {
  lose: 'ciglik',
  swap: { yuruyus: 'tipir', 'ok-isabet': 'terlik', kilic: 'terlik', nal: 'motor', kukreme: 'vizilti' },
  cards: { kundakci: [[200, 'lululu']], kahin: [[1420, 'lululu', 0.9, 1.08]], dev: [[1950, 'ciglik', 0.8]], lanet: [[0, 'sprey'], [500, 'sprey', 0.9]] },
};

export const THEMES = {
  hamamcan: {
    name: 'Hamamcan', kind: 'roach', style: { line: 1.8, ink: '#3b1d10', shade: 0.12 }, solid: { geo: 'smooth' },
    me: { main: '#2f7fd0', wall: '#fbfaf5', dark: '#e6e2d8' }, foe: { main: '#e2473a', wall: '#fbfaf5', dark: '#e6e2d8' },
    land: { sky: ['#a9dcee', '#fff3d6'], hill: '#c9d39a', grass: '#93b065', tree: '#4f7d46', tree2: '#6a9a58', trunk: '#5f8a5a', path: '#b9b6ad' },
    css: { ink: '#3b1d10', paper: '#fff6e6', bricks: '#b9502f', weapons: '#5b6b2f', crystals: '#1f7f8c', stone: '#5b5f66', mine: '#2368b0', theirs: '#c93a2e', segment: '#ecdcc0', edge: '#c2a582', radius: '14px' },
    // Bu temada bazı kartların animasyonu farklıdır
    anims: { dev: 'rocket', ankakusu: 'diva' },
    sounds: HAMAMCAN_SOUNDS,
    words: {
      lose: 'Duktur yok mu duktur?', quips: HAMAMCAN_QUIPS,
      stats: { builders: 'Usta', bricks: 'Tuğla', soldiers: 'Asker', weapons: 'Terlik', mages: 'Duktur', crystals: 'İlaç', castle: 'Hastane', fence: 'Duvar' },
      cards: {
        siper: 'Kum Torbası', temel: 'Bol Harç', barikat: 'Diva Bariyeri', devsirme: 'Duvardan Çal', burc: 'Kaçak Kat', cirak: 'Çırak', mancinik: 'Terlik Topu', tassur: 'Tuğla Duvar', ickale: 'Ek Bina', saray: 'Şehir Hastanesi',
        okcu: 'Terlikçi', mizrakci: 'Süpürgeci', akinci: 'Kurye Böcek', boluk: 'Böcek Bölüğü', acemi: 'Acemi Er', hucum: 'Hücuuum!', kundakci: 'Ampulüm Lülülü', yagmaci: 'Mutfak Baskını', lagimci: 'Tüpçü', dev: 'Aydınlat Hele!',
        tasbuyusu: 'Tuğla Reçetesi', demirbuyusu: 'Terlik Reçetesi', kristalbuyusu: 'Serum', toz: 'Yıkım Kararı', pas: 'Kopuk Terlik', karanlik: 'İlaç Bitti', kahin: 'Duktur Geldi', ejderha: 'Uçan Böcek', ankakusu: 'Ben Divayım', lanet: 'Böcek İlacı',
      },
    },
  },
  hamamcan3d: {
    name: 'Hamamcan+', kind: 'roach3d', style: { line: 1.5, ink: '#24140d', shade: 0.2 }, solid: { geo: 'smooth', pbr: true },
    me: { main: '#2575d6', wall: '#e8dec9', dark: '#c7baa2' }, foe: { main: '#e03e36', wall: '#e8dec9', dark: '#c7baa2' },
    land: { sky: ['#1e2749', '#ef8a53'], hill: '#4b405c', grass: '#3d523a', tree: '#283f2e', tree2: '#3c5e41', trunk: '#4a3e38', path: '#343942' },
    css: { ink: '#fff2da', paper: '#231814', surface: '#35251f', bricks: '#c9532b', weapons: '#5f732e', crystals: '#1b8599', stone: '#48505e', mine: '#2575d6', theirs: '#d9382e', name1: '#8fc8ff', name2: '#ff9c94', poor: '#2b2422', veil: '#1c1512b8', segment: '#17100d', edge: '#9b7444', hi: '#ffcf48', radius: '14px' },
    art: {
      'stat-castle': 'hastane', 'stat-builders': 'usta', 'stat-soldiers': 'komutan', 'stat-mages': 'duktur',
      'card-barikat': 'diva', 'card-devsirme': 'ifade_sinsi', 'card-burc': 'otobus', 'card-cirak': 'usta', 'card-ickale': 'hastane', 'card-saray': 'hastane',
      'card-okcu': 'terlikci', 'card-mizrakci': 'ifade_kizgin', 'card-akinci': 'kurye', 'card-boluk': 'asker', 'card-acemi': 'asker_selam',
      'card-hucum': 'komutan', 'card-kundakci': 'deli', 'card-yagmaci': 'sivil', 'card-lagimci': 'ifade_bagir', 'card-dev': 'roket',
      'card-kristalbuyusu': 'serum', 'card-toz': 'ifade_panik', 'card-karanlik': 'ifade_bayik', 'card-kahin': 'duktur',
      'card-ejderha': 'ucan', 'card-ankakusu': 'diva', 'card-lanet': 'ifade_panik',
    },
    anims: { dev: 'rocket', ankakusu: 'diva' },
    sounds: HAMAMCAN_SOUNDS,
    words: {
      win: 'Kurban olduğum, buraları aydınlattın!', lose: 'Duktur yok mu duktuuur?!', quips: HAMAMCAN_PLUS_QUIPS,
      stats: { builders: 'Usta', bricks: 'Tuğla', soldiers: 'Asker', weapons: 'Terlik', mages: 'Duktur', crystals: 'İlaç', castle: 'Hastane', fence: 'Duvar' },
      cards: {
        siper: 'Kum Torbası', temel: 'Bol Harç', barikat: 'Diva Bariyeri', devsirme: 'Duvardan Çal', burc: 'Kaçak Kat', cirak: 'Çırak Muhittin', mancinik: 'Terlik Topu', tassur: 'Tuğla Duvar', ickale: 'Ek Bina', saray: 'Şehir Hastanesi',
        okcu: 'Terlikçi', mizrakci: 'Süpürgeci', akinci: 'Makarayız Abi', boluk: 'Böcek Bölüğü', acemi: 'Acemi Muhittin', hucum: 'Hücuuum!', kundakci: 'Ampulüm Lülülü', yagmaci: 'Mutfak Baskını', lagimci: 'Tüpçü', dev: 'Aydınlat Hele!',
        tasbuyusu: 'Tuğla Reçetesi', demirbuyusu: 'Terlik Reçetesi', kristalbuyusu: 'B12 Serumu', toz: 'Yıkım Kararı', pas: 'Kopuk Terlik', karanlik: 'İlaç Bitti', kahin: 'Duktur Geldi', ejderha: 'Uçan Böcek', ankakusu: 'Ben Divayım', lanet: 'Böcek İlacı',
      },
    },
  },
  sovalye: {
    name: 'Şövalye', kind: 'knight', style: { line: 0, shade: 0.2 }, solid: { geo: 'low' }, me: blue, foe: red,
    land: { sky: ['#8fc7e8', '#e3f1f4'], hill: '#9cc48a', grass: '#7fb35a', tree: '#4c8a57', tree2: '#5f9e62', trunk: '#7a5230', path: '#cdb283' },
    css: {},
  },
  osmanli: {
    name: 'Osmanlı', kind: 'ottoman', style: { line: 1.7, ink: '#1b2a6b', shade: 0.08 }, solid: { geo: 'smooth' },
    me: { main: '#2453b8', wall: '#f7f4ea', dark: '#dfe6ee' }, foe: { main: '#d1432f', wall: '#f7f4ea', dark: '#eadfce' },
    land: { sky: ['#9fdcd8', '#f6f1df'], hill: '#8fcfc4', grass: '#4fa787', tree: '#1f7a63', tree2: '#2b9276', trunk: '#7a4a2b', path: '#ead9b0' },
    css: { ink: '#1b2a6b', paper: '#fbf8ee', bricks: '#c4402d', weapons: '#1d7a5f', crystals: '#2453b8', stone: '#33518c', mine: '#2453b8', theirs: '#c4402d', segment: '#dcebe6', edge: '#9db7c9', radius: '14px' },
  },
  karinca: {
    name: 'Karınca', kind: 'ant', style: { line: 2, ink: '#4a2410', shade: 0.12 }, solid: { geo: 'smooth' },
    me: { main: '#3f8fe0', wall: '#e9dcc3', dark: '#c9b28d' }, foe: { main: '#e8452f', wall: '#e9dcc3', dark: '#c9b28d' },
    land: { sky: ['#7fd0f5', '#e6f8e4'], hill: '#a6dc7a', grass: '#7cc950', tree: '#f2a03d', tree2: '#ffd9a8', trunk: '#f6ead0', path: '#d9b27c' },
    css: { ink: '#4a2410', paper: '#fff6e0', bricks: '#c4562b', weapons: '#4d8f2c', crystals: '#7b55c7', stone: '#7a6248', mine: '#2a76c4', theirs: '#cf3a25', segment: '#f0dcb4', radius: '14px' },
  },
  piksel: {
    name: 'Piksel', kind: 'knight', style: { line: 0, pixel: true, shade: 0.25 }, solid: { geo: 'voxel' },
    me: { main: '#3b5dc9', wall: '#a9b6c9', dark: '#76839b' }, foe: { main: '#b13e53', wall: '#d9a066', dark: '#a56b3f' },
    land: { sky: ['#5fcde4', '#cbf0f5'], hill: '#6abe30', grass: '#4f9a2c', tree: '#2f6b34', tree2: '#37946e', trunk: '#663931', path: '#d9a066' },
    css: { ink: '#1a1c2c', paper: '#f4eedb', bricks: '#a53030', weapons: '#2f7a3a', crystals: '#4b3fa8', stone: '#4a5068', mine: '#3350b8', theirs: '#a8324a', radius: '0px', font: 'ui-monospace, "Cascadia Mono", "Roboto Mono", monospace' },
  },
  vitray: {
    name: 'Vitray', kind: 'knight', style: { line: 2.6, ink: '#15131c', shade: 0.14, overlay: 'glass' }, solid: { geo: 'low', shine: 60 },
    me: { main: '#1f6fe0', wall: '#9fd2f2', dark: '#5f9fd6' }, foe: { main: '#d92b3a', wall: '#ffd479', dark: '#ee9d3c' },
    land: { sky: ['#6b5bd2', '#ffc58a'], hill: '#2fa39a', grass: '#2f9e5b', tree: '#157a4e', tree2: '#5cc46b', trunk: '#8a4a22', path: '#f2b84b' },
    css: { ink: '#1c1830', paper: '#fdf4e3', bricks: '#c2381f', weapons: '#17804c', crystals: '#4b3cc4', stone: '#3d4a63', mine: '#1c5fc4', theirs: '#c42334', segment: '#e8d9f2', radius: '6px' },
  },
  gravur: {
    name: 'Ağaç baskı', kind: 'knight', style: { line: 1.8, ink: '#1d1611', shade: 0.0, overlay: 'hatch', print: true }, solid: { geo: 'low' },
    me: { main: '#2c4a6e', wall: '#efdcb4', dark: '#dcc393' }, foe: { main: '#c23b22', wall: '#efdcb4', dark: '#dcc393' },
    land: { sky: ['#e2cd9f', '#f3e6c6'], hill: '#dcc698', grass: '#cbb17c', tree: '#5a4a35', tree2: '#6e5b41', trunk: '#1d1611', path: '#efdcb4' },
    css: { ink: '#1d1611', paper: '#f6e9cb', surface: '#fbf3de', bricks: '#a8321c', weapons: '#3d3a2a', crystals: '#2c4a6e', stone: '#5c4a36', mine: '#2c4a6e', theirs: '#b2351e', segment: '#e2cd9f', edge: '#8c7550', radius: '3px', font: 'Georgia, "Noto Serif", serif' },
  },
  kagit: {
    name: 'Kâğıt', kind: 'knight', style: { line: 0.8, ink: '#ffffffa0', shade: 0.1, shadow: true }, solid: { geo: 'low' },
    me: { main: '#4b7f9e', wall: '#d9d3c4', dark: '#a9a290' }, foe: { main: '#c0493d', wall: '#e8cfa6', dark: '#c39c6b' },
    land: { sky: ['#b9d3cf', '#f4e8d2'], hill: '#b8c79a', grass: '#8da871', tree: '#5e7f5a', tree2: '#7c9a6b', trunk: '#8a6242', path: '#dec394' },
    css: { ink: '#3c3530', paper: '#fbf1de', bricks: '#b5553c', weapons: '#5b7d50', crystals: '#6c5b8f', stone: '#6d675d', mine: '#3f718f', theirs: '#b0433a', segment: '#ead9ba', radius: '8px' },
  },
  neon: {
    name: 'Neon', kind: 'knight', style: { line: 0, neon: '#140c2a', shade: 0 }, solid: { geo: 'low', neon: '#140c2a' },
    me: { main: '#2ee6ff', wall: '#5b8cff', dark: '#3d5fd0' }, foe: { main: '#ff3d81', wall: '#ff9a3d', dark: '#d0632f' },
    land: { sky: ['#0b0620', '#3a1460'], hill: '#5a2bb0', grass: '#7a35ff', tree: '#24d18a', tree2: '#24d18a', trunk: '#8a5bff', path: '#ff3df0' },
    css: { grass: '#120a26', ink: '#efeaff', paper: '#1c1338', surface: '#2b1f52', bricks: '#c4461f', weapons: '#0f8a55', crystals: '#6a3df0', stone: '#3a3468', mine: '#1565c9', theirs: '#c71f62', name1: '#7ff0ff', name2: '#ff9cc0', poor: '#2a2740', veil: '#2a2740a8', segment: '#120b28', edge: '#5b4a96', hi: '#ffe04a', radius: '12px' },
  },
  altin: {
    name: 'Altın', kind: 'knight', style: { line: 1.4, ink: '#2a1708', shade: 0.12, overlay: 'sheen' }, solid: { geo: 'smooth', shine: 120 },
    me: { main: '#2c5fc4', wall: '#cfd6e0', dark: '#97a2b3' }, foe: { main: '#c42b2b', wall: '#e6b44a', dark: '#b07a24' },
    land: { sky: ['#2c1c3f', '#c98a4b'], hill: '#5b4a4e', grass: '#5f6b34', tree: '#33502f', tree2: '#46663a', trunk: '#5b3a1e', path: '#c79a4a' },
    css: { ink: '#fbe9c0', paper: '#3a2430', surface: '#51343f', bricks: '#94361f', weapons: '#2f6b3c', crystals: '#3a4fa8', stone: '#5e4a45', mine: '#2a55ac', theirs: '#a82626', name1: '#a9c8ff', name2: '#ffb3a6', poor: '#4a4248', veil: '#4a4248a0', segment: '#26161f', edge: '#a9803a', hi: '#ffcf4a', radius: '10px', font: 'Georgia, "Noto Serif", serif' },
  },
  pastel: {
    name: 'Pastel boya', kind: 'knight', style: { line: 1.9, ink: '#3b3450', shade: 0, overlay: 'scribble', smile: true }, solid: { geo: 'smooth' },
    me: { main: '#4a90e2', wall: '#c9d6ea', dark: '#a7b8d6' }, foe: { main: '#ef5350', wall: '#ffd9a0', dark: '#f0b56a' },
    land: { sky: ['#a8dcff', '#fffbe8'], hill: '#b9e48f', grass: '#93d35f', tree: '#4caf50', tree2: '#7bcf5b', trunk: '#a86b3c', path: '#ffe08a' },
    css: { ink: '#3b3450', paper: '#fffdf6', bricks: '#cf5530', weapons: '#3f8f45', crystals: '#6b5bd0', stone: '#6d7390', mine: '#2f74c8', theirs: '#d13f3f', segment: '#ffe9b8', radius: '18px' },
  },
};

const DEFAULTS = {
  ink: '#24304a', paper: '#fff8e8', surface: '#ffffff', edge: '#b9b39f', segment: '#e6dcc4',
  mine: '#2563a8', theirs: '#b83a3a', name1: '', name2: '', bricks: '#a8452f', weapons: '#39743c', crystals: '#4a4fa8', stone: '#56606e',
  poor: '#c9c6bd', veil: '#c9c6bd8c', hi: '#ffd54a', radius: '10px', font: 'system-ui, sans-serif',
};

// Kartın temadaki hali: aynı kural, gerekirse başka animasyon
export const themedCard = (card, key, theme) => (theme.anims?.[key] ? { ...card, anim: theme.anims[key] } : card);

export function applyTheme(id) {
  const { css, land } = THEMES[id];
  const vars = { ...DEFAULTS, ...css };
  vars.name1 ||= vars.mine;
  vars.name2 ||= vars.theirs;
  Object.assign(vars, { sky1: land.sky[0], sky2: land.sky[1], grass: css.grass ?? land.grass });
  for (const [key, value] of Object.entries(vars)) document.documentElement.style.setProperty(`--${key}`, value);
  document.body.dataset.theme = id;
}
