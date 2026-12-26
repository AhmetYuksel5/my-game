// Ses motoru (Web Audio). Ses dosyaları tools/make-sounds.py ile üretilir, public/sounds/ içindedir.
//
// Yeni ses: dosyayı ekle, SOUNDS'a adını ve çeşit sayısını yaz (3 ise ad-1.mp3 … ad-3.mp3).
// Yeni animasyon: CUES'a aynı adla ekle. Süreler effects.js'teki gibi ms'dir.
// Ses yüklenemezse ya da tarayıcı desteklemezse oyun sessiz devam eder.
import { animationName } from './effects.js';

export const SOUNDS = {
  tik: 1, 'kart-sec': 3, 'kart-koy': 2, 'kart-at': 2, yetersiz: 1, sira: 1,
  'hasar-sur': 2, 'hasar-kale': 2, yuruyus: 1, yay: 3, 'ok-isabet': 3, mizrak: 2, kilic: 3, nal: 1, boru: 1,
  cekic: 3, tugla: 3, 'tas-koy': 1, gicirti: 1, gorev: 1, mancinik: 1, kaya: 2,
  'buyu-bas': 1, 'buyu-isilti': 1, 'buyu-firlat': 1, 'buyu-lanet': 1,
  mesale: 1, alev: 1, para: 1, fitil: 1, patlama: 1, 'dev-ses': 1, 'dev-adim': 1, 'dev-vurus': 1,
  kanat: 1, kukreme: 1, ates: 1, anka: 1, karanlik: 1, simsek: 2,
  katildi: 1, kazandin: 1, kaybettin: 1,
  // Hamamcan'a özel
  lululu: 1, ciglik: 1, tipir: 1, motor: 1, vizilti: 1, flas: 1, roket: 1, sprey: 1,
};
export const MUSIC = 'muzik';
export const fileName = (name, variant) => `${name}${SOUNDS[name] > 1 ? `-${variant + 1}` : ''}.mp3`;

// ---- Kart sesleri: [ms, ses, yükseklik = 1, hız = 1, en uzun süre ms] ----
// 'hasar' darbe anında surun mu kalenin mi vurulduğuna göre seçilir
const hammer = (start, end, rate) => {
  const hits = [];
  for (let t = start + 393; t < end; t += 393) hits.push([t, 'cekic', 0.75, rate]);
  return hits;
};
const volley = (launch, rate) => [
  [0, 'yuruyus', 0.7, 1.1, 600],
  [800, launch], [890, launch, 0.8], [980, launch, 0.9],
  [1400, 'ok-isabet', 1, rate], [1400, 'hasar'], [1490, 'ok-isabet', 0.8, rate], [1580, 'ok-isabet', 0.9, rate],
  [1500, 'yuruyus', 0.35, 1.15, 450],
];

const CUES = {
  rocket: () => [
    [0, 'yuruyus', 0.7], [450, 'gicirti', 0.4, 1.5, 300], [950, 'roket'], [1650, 'patlama'], [1650, 'hasar'],
    [1860, 'patlama', 0.7, 1.1], [2060, 'patlama', 0.6, 0.9], [1800, 'alev', 0.8],
  ],
  hamamsu: () => [
    [0, 'yuruyus', 0.6], [350, 'buyu-isilti', 0.55], [1200, 'buyu-isilti', 0.85], [1200, 'tas-koy', 0.55],
  ],
  archers: () => volley('yay', 1),
  spears: () => volley('mizrak', 0.8),
  squad: () => [
    [0, 'yuruyus'], [1150, 'kilic', 0.7], [1300, 'kilic', 0.9], [1300, 'hasar'], [1550, 'kilic', 0.7],
    [1800, 'yuruyus', 0.35, 1.15, 500],
  ],
  charge: () => [
    [0, 'boru', 0.8], [0, 'yuruyus'], [90, 'yuruyus', 1, 0.88],
    [1150, 'kilic', 0.7], [1300, 'kilic', 0.9], [1300, 'hasar'], [1440, 'kilic', 0.6], [1560, 'kilic', 0.8], [1720, 'kilic', 0.6],
    [1800, 'yuruyus', 0.45, 1.1, 700],
  ],
  cavalry: () => [[0, 'nal'], [900, 'kilic'], [900, 'hasar'], [1080, 'kilic', 0.6], [1250, 'nal', 0.5, 1.05]],
  catapult: () => [
    [0, 'gicirti'], [600, 'mancinik'], [1120, 'mancinik', 0.9, 1.04], [1640, 'mancinik', 0.9, 0.97],
    [1330, 'kaya'], [1850, 'kaya', 0.85], [2370, 'kaya', 0.9],
  ],
  sapper: () => [[0, 'yuruyus', 0.6, 1.1, 1000], [1000, 'fitil'], [1450, 'patlama'], [1450, 'hasar', 0.6]],
  arson: () => [
    [0, 'yuruyus', 0.6, 1.15, 550], [700, 'mesale'], [830, 'mesale', 0.8, 1.1], [960, 'mesale', 0.9, 0.93],
    [1250, 'ok-isabet', 0.5, 0.75], [1300, 'alev', 1.2], [1510, 'ok-isabet', 0.4, 0.8],
  ],
  thief: () => [
    [0, 'yuruyus', 0.45, 1.25, 950], [1200, 'para'], [1200, 'yuruyus', 0.5, 1.3, 850], [1750, 'para', 0.5, 1.08, 600],
  ],
  giant: () => [
    [0, 'dev-ses'], [60, 'dev-adim', 0.7], [380, 'dev-adim', 0.8, 0.95], [700, 'dev-adim', 0.9], [1020, 'dev-adim', 1, 0.95],
    [1440, 'mizrak', 0.9, 0.6, 450], [1780, 'dev-vurus'], [1780, 'hasar', 0.7], [1940, 'mizrak', 0.8, 0.65, 400], [2280, 'dev-vurus', 0.8, 1.06],
  ],
  dragon: () => [
    [0, 'kanat'], [333, 'kanat'], [667, 'kanat'], [120, 'kukreme'], [1000, 'ates'],
    [1350, 'hasar'], [1400, 'alev', 0.7], [1900, 'kanat', 0.9], [2230, 'kanat', 0.6],
  ],
  build: () => [[0, 'gicirti', 0.7], ...hammer(200, 1900), ...hammer(300, 1900, 0.93), [1300, 'tas-koy']],
  wall: () => [
    ...hammer(0, 1500), ...hammer(100, 1500, 0.93),
    ...Array.from({ length: 7 }, (_, i) => [530 + i * 130, 'tugla', 0.7 + i * 0.05]), [1200, 'tas-koy', 0.7],
  ],
  recruit: (card) => [
    [0, 'yuruyus', 0.6, 1.05, 1100], [1150, 'gorev'],
    ...{
      bricks: [[1200, 'cekic', 0.7], [1400, 'cekic', 0.6]],
      weapons: [[1200, 'kilic', 0.5]],
      crystals: [[1150, 'buyu-isilti', 0.6]],
    }[card.cost[0]],
  ],
  conjure: (card) => [
    [0, 'buyu-bas'], [450, 'buyu-isilti'],
    ...{
      bricks: [[1160, 'tugla', 0.6], [1300, 'tugla', 0.8], [1450, 'tugla', 0.6], [1620, 'tugla', 0.7]],
      weapons: [[1300, 'kilic', 0.45, 1.2], [1520, 'kilic', 0.35, 1.35]],
      crystals: [[1300, 'buyu-bas', 0.8, 1.3], [1560, 'sira', 0.8, 1.5]],
    }[card.effects[0].stat],
  ],
  hex: (card) => [
    [0, 'buyu-bas'], [500, 'buyu-firlat'], [1070, 'buyu-lanet'],
    ...{
      bricks: [[1100, 'kaya', 0.45, 1.3]],
      weapons: [[1100, 'kilic', 0.4, 0.7], [1330, 'kilic', 0.25, 0.6]],
      crystals: [[1100, 'karanlik', 0.7, 1, 1300]],
    }[card.effects[0].stat],
  ],
  phoenix: () => [
    [0, 'kanat', 0.8], [500, 'kanat', 0.7], [1000, 'kanat', 0.6], [80, 'anka'],
    [1200, 'buyu-isilti', 0.7], [1200, 'tas-koy', 0.5],
  ],
  curse: () => [
    [0, 'buyu-bas'], [200, 'karanlik', 1.3], [1000, 'simsek', 0.9], [1300, 'simsek'], [1300, 'hasar'], [1600, 'simsek', 0.8],
  ],
  waddle: () => [
    [0, 'yuruyus', 0.7, 1.35, 650], [720, 'yay', 0.9, 1.15], [820, 'yay', 0.85, 1.2],
    [1250, 'ok-isabet', 1, 1.1], [1250, 'hasar'], [1400, 'yuruyus', 0.45, 1.35, 450],
  ],
  scooter: () => [[0, 'nal', 0.75, 1.35], [900, 'kilic', 0.9, 1.15], [900, 'hasar'], [1150, 'nal', 0.5, 1.4]],
  paramotor: () => [
    [0, 'motor', 0.7, 1.2], [450, 'vizilti', 0.75, 1.05], [1040, 'fitil', 0.85],
    [1350, 'patlama', 1], [1350, 'hasar'], [1560, 'patlama', 0.75, 1.1],
  ],
  drone: () => [
    [0, 'vizilti', 0.85, 1.15], [320, 'vizilti', 0.9, 1.3], [700, 'motor', 0.75, 1.45],
    [1220, 'kilic', 0.8], [1350, 'patlama', 0.95], [1350, 'hasar'], [1560, 'patlama', 0.75, 1.15], [1900, 'vizilti', 0.55, 1.25],
  ],
  car: () => [
    [0, 'nal', 0.95, 0.92], [580, 'gicirti', 0.5, 1.3, 250], [740, 'boru', 0.75],
    [1220, 'kilic', 0.8], [1350, 'kilic', 1], [1350, 'hasar'], [1520, 'kilic', 0.8], [1980, 'nal', 0.6, 1.0],
  ],
  bus: () => [
    [0, 'nal', 1, 0.72], [680, 'gicirti', 0.65, 0.85, 300], [820, 'boru', 1, 0.9],
    [1280, 'kilic', 0.85], [1500, 'patlama', 0.95], [1500, 'hasar'], [1720, 'patlama', 0.8, 1.08], [2240, 'nal', 0.65, 0.78],
  ],
};

// Darbe anları; effects.js'teki değerlerle aynı olmalı (test denetler)
export const IMPACT = {
  archers: 1400, spears: 1400, squad: 1300, charge: 1300, cavalry: 900, catapult: 1330, sapper: 1450, arson: 1350,
  thief: 1200, giant: 1780, dragon: 1350, build: 1300, wall: 1200, recruit: 1150, conjure: 1300, hex: 1100,
  phoenix: 1200, curse: 1300, rocket: 1650, hamamsu: 1200, waddle: 1250, scooter: 900, paramotor: 1350, drone: 1350, car: 1350, bus: 1500,
};

// sounds: temanın ses tercihi (themes.js). swap bir sesin yerine başkasını koyar, cards karta ses ekler
export const cuesFor = (card, key, sounds = {}) => [...(CUES[animationName(card)]?.(card) ?? []), ...(sounds.cards?.[key] ?? [])]
  .map(([t, name, ...rest]) => [t, sounds.swap?.[name] ?? name, ...rest]);

// ---- Motor ----
const LOOP_START = 0.1; // muzik.mp3'ün iki ucunda döngünün devamı var; bu yüzden mp3 dolgusu duyulmaz
const LOOP = 60;
const buffers = new Map();
const volume = { effects: 0.8, music: 0.4, muted: false };
let ctx;
let master;
let effectsBus;
let musicBus;
let musicOn = false;
let track = null; // çalan müzik
let position = 0;

const live = () => ctx?.state === 'running';
const curve = (v) => v * v; // kulağa eşit aralıklı gelen kaydırma

function load(file) {
  if (!buffers.has(file)) {
    buffers.set(file, fetch(new URL(`./sounds/${file}`, import.meta.url))
      .then((res) => { if (!res.ok) throw new Error(res.status); return res.arrayBuffer(); })
      .then((data) => ctx.decodeAudioData(data))
      .catch(() => { buffers.delete(file); return null; }));
  }
  return buffers.get(file);
}

async function preload() {
  const files = Object.keys(SOUNDS).flatMap((name) => Array.from({ length: SOUNDS[name] }, (_, i) => fileName(name, i)));
  await Promise.all([0, 1, 2, 3].map(async () => { while (files.length) await load(files.shift()); }));
}

function setup() {
  if (!globalThis.AudioContext) return;
  try {
    ctx = new AudioContext();
  } catch { return; }
  // iPhone'da sessiz tuşuna uyar, arkada çalan müziği kesmez
  if (navigator.audioSession) navigator.audioSession.type = 'ambient';
  const gain = (to) => { const g = ctx.createGain(); g.connect(to); return g; };
  const out = gain(ctx.destination);
  out.gain.value = 0.62; // sıkıştırıcının kendiliğinden eklediği yükseltmeyi geri alır
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -8, knee: 6, ratio: 12, attack: 0.002, release: 0.18 });
  limiter.connect(out);
  master = gain(limiter);
  effectsBus = gain(master);
  musicBus = gain(master);
  ctx.onstatechange = updateMusic;
  setVolume(volume);
  preload();
}

// Tarayıcılar sesi ancak dokunuştan sonra açar; iPhone arama gelince yeniden durdurabilir
function unlock() {
  if (!ctx) setup();
  if (ctx && !live()) ctx.resume().catch(() => {});
}

export function initSound() {
  for (const type of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(type, unlock, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && ctx && !live()) ctx.resume().catch(() => {});
    updateMusic();
  });
}

/** effects ve music 0-1 arasıdır */
export function setVolume(next) {
  Object.assign(volume, next);
  if (!ctx) return;
  const now = ctx.currentTime;
  master.gain.setTargetAtTime(volume.muted ? 0 : 1, now, 0.02);
  effectsBus.gain.setTargetAtTime(curve(volume.effects), now, 0.02);
  musicBus.gain.setTargetAtTime(curve(volume.music), now, 0.05);
  updateMusic();
}

const last = {};
function pick(name) { // aynı çeşit arka arkaya çalmaz
  const n = SOUNDS[name];
  last[name] = n > 1 && name in last ? (last[name] + 1 + Math.floor(Math.random() * (n - 1))) % n : Math.floor(Math.random() * n);
  return fileName(name, last[name]);
}

/** Bir sesi `at` ms sonra çalar. Dönen fonksiyon sesi iptal eder. */
export function play(name, { at = 0, gain = 1, rate = 1, pan = 0, length = 0 } = {}) {
  if (!live() || volume.muted || !volume.effects) return () => {};
  const when = ctx.currentTime + at / 1000;
  let cancelled = false;
  let stop = () => {};
  load(pick(name)).then((buffer) => {
    if (!buffer || cancelled || ctx.currentTime > when + 0.15) return; // geç yüklenen ses hiç çalmasın
    const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate * (0.98 + Math.random() * 0.04) });
    const level = new GainNode(ctx, { gain });
    source.connect(level).connect(new StereoPannerNode(ctx, { pan })).connect(effectsBus);
    const start = Math.max(when, ctx.currentTime);
    source.start(start);
    const end = (t, fade) => { level.gain.setTargetAtTime(0, t, fade / 4); source.stop(t + fade); };
    if (length) end(start + length / 1000, 0.15);
    stop = () => {
      if (ctx.currentTime < start) return source.stop();
      level.gain.cancelScheduledValues(0);
      end(ctx.currentTime, 0.25);
    };
  });
  return () => { cancelled = true; stop(); };
}

/**
 * Oynanan kartın bütün sesleri. damage: { fence, castle } hangi savunma vuruldu.
 * still: animasyon yoksa yürüyüş gibi hazırlık sesleri atlanır. Dönen fonksiyon hepsini durdurur.
 */
export function playCard(card, { key, sounds, mine, damage = {}, still = false }) {
  const impact = IMPACT[animationName(card)];
  const side = mine ? -0.3 : 0.3;
  const hostile = card.effects.some((e) => e.attack || e.steal || e.who === 'enemy');
  const skip = still ? impact - 500 : 0;
  const stops = [play('kart-koy', { pan: side })];
  for (const [t, cue, gain, rate, length] of cuesFor(card, key, sounds)) {
    if (t < skip) continue;
    // Saldırının sesi, saldıranın tarafından hedefe doğru kayar
    const pan = hostile ? side * (1 - 2 * Math.min(1, t / impact)) : side;
    const names = cue !== 'hasar' ? [cue] : [damage.fence && 'hasar-sur', damage.castle && 'hasar-kale'].filter(Boolean);
    for (const name of names) stops.push(play(name, { at: t - skip, gain, rate, length, pan }));
  }
  return () => stops.forEach((stop) => stop());
}

/** Kazanma / kaybetme; bu sırada müzik geri çekilir */
export function playResult(win, at = 0) {
  if (live()) {
    const now = ctx.currentTime + at / 1000;
    track?.level.gain.setTargetAtTime(0.15, now, 0.15);
    track?.level.gain.setTargetAtTime(1, now + 4, 0.8);
  }
  return play(win ? 'kazandin' : 'kaybettin', { at });
}

export function setMusic(on) {
  musicOn = on;
  updateMusic();
}

// Müzik yalnızca oyunda, ses açıkken ve sekme görünürken çalar; kaldığı yerden sürer
async function updateMusic() {
  const wanted = () => musicOn && live() && !document.hidden && !volume.muted && volume.music > 0;
  if (!wanted()) {
    if (!track) return;
    const { source, level, began } = track;
    track = null;
    position = (position + ctx.currentTime - began) % LOOP;
    level.gain.cancelScheduledValues(0);
    level.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    source.stop(ctx.currentTime + 0.4);
    return;
  }
  if (track) return;
  const buffer = await load(`${MUSIC}.mp3`);
  if (!buffer || track || !wanted()) return;
  const source = new AudioBufferSourceNode(ctx, { buffer, loop: true, loopStart: LOOP_START, loopEnd: LOOP_START + LOOP });
  const level = new GainNode(ctx, { gain: 0 });
  source.connect(level).connect(musicBus);
  level.gain.setTargetAtTime(1, ctx.currentTime, 0.7);
  source.start(0, LOOP_START + position);
  track = { source, level, began: ctx.currentTime };
}
