// Ses motoru (Web Audio). Ses dosyaları tools/make-sounds.py ile üretilir, public/sounds/ içindedir.
//
// Yeni ses: dosyayı ekle, SOUNDS'a adını ve çeşit sayısını yaz (3 ise ad-1.mp3 … ad-3.mp3).
// Yeni animasyon: CUES'a aynı adla ekle. Süreler effects.js'teki gibi ms'dir.
// Ses yüklenemezse ya da tarayıcı desteklemezse oyun sessiz devam eder.
import { animationName } from './effects.js';

export const SOUNDS = {
  tik: 1, 'kart-sec': 3, 'kart-koy': 2, 'kart-at': 2, yetersiz: 1,
  'hasar-sur': 2, 'hasar-kale': 2, yuruyus: 1, yay: 3, 'ok-isabet': 3, mizrak: 2, kilic: 3, nal: 1,
  cekic: 3, tugla: 3, 'tas-koy': 1, gicirti: 1, mancinik: 1, kaya: 2,
  'buyu-bas': 1, 'buyu-isilti': 1, 'buyu-firlat': 1, 'buyu-lanet': 1,
  mesale: 1, alev: 1, fitil: 1, patlama: 1, 'dev-adim': 1, 'dev-vurus': 1,
  kanat: 1, ates: 1, simsek: 2,
  katildi: 1, kazandin: 1, kaybettin: 1,
  // Hamamcan+ temasına özel yumuşak sesler
  motor: 1, sprey: 1,
};
export const MUSIC = 'muzik';
export const fileName = (name, variant) => `${name}${SOUNDS[name] > 1 ? `-${variant + 1}` : ''}.mp3`;

// ---- Kart sesleri: [ms, ses, yükseklik = 1, hız = 1, en uzun süre ms] ----
// Her kart en fazla 2-4 sade ve yormayan ses kullanır. 'hasar' darbe anında sur/kale durumuna göre seçilir.
const volley = (launch, rate) => [
  [0, 'yuruyus', 0.35, 1.05, 450],
  [820, launch, 0.65], [960, launch, 0.48, 1.04],
  [1400, 'ok-isabet', 0.72, rate], [1400, 'hasar', 0.78],
];

const CUES = {
  iksir: () => [
    [0, 'yuruyus', 0.35, 1.05, 550], [450, 'buyu-isilti', 0.55], [1200, 'tas-koy', 0.65],
  ],
  archers: () => volley('yay', 1),
  spears: () => volley('mizrak', 0.85),
  squad: () => [
    [0, 'yuruyus', 0.4, 1, 700], [1180, 'kilic', 0.55], [1300, 'kilic', 0.68], [1300, 'hasar', 0.75],
  ],
  charge: () => [
    [0, 'yuruyus', 0.48, 0.95, 780], [1180, 'kilic', 0.6], [1300, 'kilic', 0.72], [1300, 'hasar', 0.85],
  ],
  cavalry: () => [
    [0, 'nal', 0.55, 1, 820], [900, 'kilic', 0.65], [900, 'hasar', 0.78],
  ],
  catapult: () => [
    [0, 'gicirti', 0.45, 1, 480], [620, 'mancinik', 0.72], [1330, 'kaya', 0.78],
  ],
  sapper: () => [
    [0, 'yuruyus', 0.38, 1.05, 800], [1000, 'fitil', 0.55], [1450, 'patlama', 0.75], [1450, 'hasar', 0.65],
  ],
  arson: () => [
    [0, 'yuruyus', 0.35, 1.1, 500], [720, 'mesale', 0.65], [1350, 'alev', 0.75],
  ],
  thief: () => [
    [0, 'yuruyus', 0.35, 1.15, 750], [1200, 'kart-at', 0.75, 0.95],
  ],
  giant: () => [
    [120, 'dev-adim', 0.55], [640, 'dev-adim', 0.65, 0.96], [1160, 'dev-adim', 0.72],
    [1780, 'dev-vurus', 0.75], [1780, 'hasar', 0.75],
  ],
  dragon: () => [
    [0, 'kanat', 0.6], [460, 'kanat', 0.55], [1000, 'ates', 0.72], [1350, 'hasar', 0.8],
  ],
  build: () => [
    [180, 'tugla', 0.48], [720, 'cekic', 0.52], [1300, 'tas-koy', 0.78],
  ],
  wall: () => [
    [140, 'tugla', 0.45], [640, 'tugla', 0.55, 0.96], [1200, 'tas-koy', 0.72],
  ],
  recruit: (card) => [
    [0, 'yuruyus', 0.38, 1.02, 720],
    ...{
      bricks: [[1150, 'tugla', 0.62]],
      weapons: [[1150, 'kilic', 0.45]],
      crystals: [[1150, 'buyu-bas', 0.58]],
    }[card.cost[0]],
  ],
  conjure: (card) => [
    [0, 'buyu-bas', 0.55],
    ...{
      bricks: [[1300, 'tugla', 0.65]],
      weapons: [[1300, 'kilic', 0.48, 1.08]],
      crystals: [[1300, 'buyu-isilti', 0.62]],
    }[card.effects[0].stat],
  ],
  hex: (card) => [
    [0, 'buyu-bas', 0.48], [480, 'buyu-firlat', 0.55],
    ...{
      bricks: [[1100, 'kaya', 0.52, 1.15]],
      weapons: [[1100, 'kilic', 0.45, 0.78]],
      crystals: [[1100, 'buyu-lanet', 0.62]],
    }[card.effects[0].stat],
  ],
  phoenix: () => [
    [0, 'kanat', 0.55], [480, 'kanat', 0.5], [720, 'buyu-isilti', 0.55], [1200, 'tas-koy', 0.65],
  ],
  curse: () => [
    [0, 'buyu-bas', 0.48], [1300, 'simsek', 0.72], [1300, 'hasar', 0.72],
  ],
  waddle: () => [
    [0, 'yuruyus', 0.35, 1.15, 520], [740, 'yay', 0.62, 1.08], [1250, 'ok-isabet', 0.68, 1.05], [1250, 'hasar', 0.72],
  ],
  scooter: () => [
    [0, 'motor', 0.45, 1.18, 780], [900, 'ok-isabet', 0.65], [900, 'hasar', 0.75],
  ],
  paramotor: () => [
    [0, 'kanat', 0.5, 1.12], [260, 'motor', 0.42, 1.15, 880], [1350, 'patlama', 0.7], [1350, 'hasar', 0.75],
  ],
  drone: () => [
    [0, 'kanat', 0.48, 1.25], [280, 'motor', 0.38, 1.32, 900], [1350, 'patlama', 0.7], [1350, 'hasar', 0.8],
  ],
  car: () => [
    [0, 'motor', 0.55, 0.96, 1080], [1350, 'kaya', 0.5, 1.08], [1350, 'hasar', 0.82],
  ],
  bus: () => [
    [0, 'motor', 0.62, 0.76, 1280], [1500, 'dev-vurus', 0.68], [1500, 'hasar', 0.85],
  ],
};

// Darbe anları; effects.js'teki değerlerle aynı olmalı (test denetler)
export const IMPACT = {
  archers: 1400, spears: 1400, squad: 1300, charge: 1300, cavalry: 900, catapult: 1330, sapper: 1450, arson: 1350,
  thief: 1200, giant: 1780, dragon: 1350, build: 1300, wall: 1200, recruit: 1150, conjure: 1300, hex: 1100,
  phoenix: 1200, curse: 1300, iksir: 1200, waddle: 1250, scooter: 900, paramotor: 1350, drone: 1350, car: 1350, bus: 1500,
};

// sounds: temanın ses tercihi (themes.js). swap bir sesin yerine başkasını koyar, cards karta ses ekler
export const cuesFor = (card, key, sounds = {}) => [...(CUES[animationName(card)]?.(card) ?? []), ...(sounds.cards?.[key] ?? [])]
  .map(([t, name, ...rest]) => [t, sounds.swap?.[name] ?? name, ...rest]);

// ---- Motor ----
const LOOP_START = 0.1; // muzik.mp3'ün iki ucunda döngünün devamı var; bu yüzden mp3 dolgusu duyulmaz
const LOOP = 60;
const buffers = new Map();
const volume = { effects: 0.65, music: 0.3, muted: false };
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
  out.gain.value = 0.56; // telefon hoparlöründe yormayan sakin seviye
  const warmth = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 6200, Q: 0.6 });
  warmth.connect(out);
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -10, knee: 8, ratio: 10, attack: 0.003, release: 0.18 });
  limiter.connect(warmth);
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
  const stops = [];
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
