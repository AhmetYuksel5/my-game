// Kart animasyonları. Her animasyon "soldaki saldırıyor" diye yazılır;
// rakip oynadığında sahne aynalanır, ayrıca çizmek gerekmez.
//
// Yeni animasyon: ANIMATIONS içine bir fonksiyon ekle, cards.js'te karta `anim: 'adı'` yaz.
// Fonksiyon, darbenin indiği anı (ms) döndürür; sayılar ve kaleler o anda güncellenir.
//
// Figürler burada çizilmez; `s.add('person', {...})` ile istenir. Aynı senaryoyu
// view2d.js SVG ile, view3d.js üç boyutlu modellerle oynatır. Yeni figür ikisine de eklenmelidir.
import { CASTLE_LEFT, CASTLE_WIDTH, FENCE_LEFT, FENCE_WIDTH, GROUND, castleTop } from './layout.js';

const HOME = CASTLE_LEFT + CASTLE_WIDTH / 2; // kendi kalenin ortası
const TARGET = 600 - HOME; // rakip kalenin ortası
const GUARD_X = TARGET - 20;
const RES_COLOR = { bricks: '#d9653f', weapons: '#9fb4c8', crystals: '#b48cff' };
const TAU = Math.PI * 2;

// ---- Zaman çizelgesi ve ortak hareketler ----
function stage(view, mine, foeStats, meStats) {
  const layer = view.addLayer(!mine);
  const tweens = [];
  const cleanups = [];
  const foeSide = mine ? 'foe' : 'me';
  const s = {
    tint: view.theme[mine ? 'me' : 'foe'].main,
    foeTint: view.theme[foeSide].main,
    foeTop: castleTop(foeStats.castle),
    meTop: castleTop(meStats.castle),
    end: 0,
    add: (kind, opts = {}) => layer.add(kind, opts),
    at(start, dur, fn) {
      tweens.push({ start, dur, fn, done: false });
      s.end = Math.max(s.end, start + dur);
    },
    // z yalnızca 3B'de görünür: + izleyiciye yakın
    put(el, x, y, { rot = 0, scale = 1, opacity = 1, z = 0 } = {}) {
      el.place(x, y, rot, scale, scale, z);
      el.opacity(opacity);
    },
    // Yürüyüş/koşu: her adımda hafif zıplar. x1 < x0 ise figür geri döner.
    walk(el, start, dur, x0, x1, { y = GROUND, scale = 1.25, hop = 4, z = 0 } = {}) {
      const steps = Math.abs(x1 - x0) / 26;
      s.at(start, dur, (p) => {
        const up = Math.abs(Math.sin(p * steps * Math.PI)) * hop;
        el.place(x0 + (x1 - x0) * p, y - up, 0, x1 < x0 ? -scale : scale, scale, z);
      });
    },
    // Kavisli atış: nesne uçuş yönüne döner, hedefe varınca kaybolur
    shot(kind, start, dur, x0, y0, x1, y1, lift, spin = false, opts = {}) {
      const el = s.add(kind, opts);
      s.at(start, dur, (p) => {
        const slope = (y1 - y0) - 4 * lift * (1 - 2 * p);
        s.put(el, x0 + (x1 - x0) * p, y0 + (y1 - y0) * p - 4 * lift * p * (1 - p),
          { rot: spin ? p * 540 : Math.atan2(slope, x1 - x0) * 360 / TAU });
        if (p === 1) el.remove();
      });
    },
    burst(x, y, start, colors, count = 12, reach = 32, dur = 500) {
      for (let i = 0; i < count; i++) {
        const el = s.add('dot', { r: 2 + Math.random() * 4, color: colors[i % colors.length] });
        const a = Math.random() * TAU;
        const d = reach * (0.4 + Math.random() * 0.6);
        const depth = (Math.random() - 0.3) * reach;
        s.at(start, dur, (p) => s.put(el, x + Math.cos(a) * d * p, y + Math.sin(a) * d * p + 18 * p * p, { opacity: 1 - p, z: depth * p }));
      }
    },
    fade(el, start, dur = 250) {
      s.at(start, dur, (p) => { el.opacity(1 - p); if (p === 1) el.remove(); });
    },
    arm(el, start, dur, angle) {
      s.at(start, dur, (p) => el.arm(angle(p)));
    },
    flap(el, start, dur, speed = 5) {
      s.at(start, dur, (p) => el.flap(Math.cos(p * dur / 1000 * speed * TAU) * 0.8 + 0.2));
    },
    shake(start, power = 5, dur = 450) {
      s.at(start, dur, (p) => view.shake(foeSide, Math.sin(p * 40) * power * (1 - p)));
      cleanups.push(() => view.shake(foeSide, 0));
    },
    flames(start, dur, spots) {
      spots.forEach(([x, y, scale], i) => {
        const el = s.add('flame');
        s.at(start, dur, (p) => s.put(el, x, y, { scale: scale * Math.min(1, p * 6, (1 - p) * 5) * (1 + Math.sin(p * 50 + i * 2) * 0.12) }));
      });
    },
    // Kaledeki muhafız vurulur, surdan aşağı düşer; bir süre sonra yenisi gelir
    dropGuard(start) {
      const el = s.add('person', { color: s.foeTint, gear: ['helmet'], flip: true });
      const y0 = s.foeTop + 12;
      const fall = 650;
      s.at(start, fall, (p) => {
        view.guard(foeSide, false);
        s.put(el, GUARD_X - 60 * p, y0 + (GROUND - 4 - y0) * p * p, { rot: -90 - 360 * p + 90 * (1 - p) });
      });
      s.burst(GUARD_X - 60, GROUND, start + fall, ['#cbb98e', '#9c8a63'], 8, 20, 350);
      s.fade(el, start + fall + 350);
      cleanups.push(() => { view.guard(foeSide, true); });
    },
  };
  let raf;
  const finish = () => {
    cancelAnimationFrame(raf);
    layer.remove();
    cleanups.forEach((fn) => fn());
  };
  s.run = () => {
    const began = performance.now();
    const frame = (now) => {
      const t = now - began;
      for (const w of tweens) {
        if (w.done || t < w.start) continue;
        const p = Math.min(1, (t - w.start) / w.dur);
        w.fn(p);
        w.done = p === 1;
      }
      if (t < s.end) raf = requestAnimationFrame(frame);
      else finish();
    };
    raf = requestAnimationFrame(frame);
    return finish;
  };
  return s;
}

const home = (el, s, start, from) => { s.walk(el, start, 450, from, HOME + 40); s.fade(el, start + 300, 150); };

function volley(s, gear, ammo, count) {
  for (let i = 0; i < count; i++) {
    const x = 215 + i * 28;
    const el = s.add('person', { color: s.tint, gear });
    s.walk(el, i * 60, 550, HOME + 40, x);
    s.shot(ammo, 800 + i * 90, 600, x + 12, GROUND - 26, GUARD_X, s.foeTop - 10, 55);
    home(el, s, 1500, x);
  }
  s.burst(GUARD_X, s.foeTop - 10, 1400, ['#fff', '#ffd54a'], 7, 18, 300);
  s.dropGuard(1400);
  return 1400;
}

function infantry(s, count) {
  for (let i = 0; i < count; i++) {
    const el = s.add('person', { color: s.tint, gear: ['helmet', 'sword'] });
    const x = TARGET - 72 - (i % 4) * 22;
    const t = i * 90;
    const [y, z] = i > 3 ? [GROUND - 7, -16] : [GROUND, 0]; // arka sıra
    s.walk(el, t, 1000, HOME + 40, x, { y, z });
    s.at(1100 + t / 2, 600, (p) => s.put(el, x + Math.abs(Math.sin(p * 9)) * 12, y, { scale: 1.25, z }));
    home(el, s, 1800, x);
  }
  for (let i = 0; i < 3; i++) s.burst(TARGET - 55, GROUND - 20 - i * 16, 1150 + i * 200, ['#fff', '#ffd54a', '#aaa'], 8, 26, 350);
  s.shake(1200, 4, 600);
  return 1300;
}

function wizard(s) {
  const el = s.add('person', { color: '#5b49b5', gear: ['wizard'] });
  s.at(0, 300, (p) => s.put(el, 228, GROUND, { scale: 1.35 * p }));
  s.burst(228, GROUND - 25, 0, ['#d9ccff', '#8f74ff'], 10, 30, 400);
  s.fade(el, 1900, 300);
}

function swirl(s, x, y, start, dur, colors, radius = 70) {
  for (let i = 0; i < 16; i++) {
    const el = s.add('star', { color: colors[i % colors.length] });
    s.at(start, dur, (p) => {
      const a = i / 16 * TAU + p * 7;
      s.put(el, x + Math.cos(a) * radius * (1 - p * 0.4), y - p * 110 * (i % 4) / 3 + Math.sin(a) * 16,
        { scale: 1.5 * Math.min(1, p * 5), rot: p * 360, opacity: Math.min(1, (1 - p) * 3), z: Math.sin(a) * radius - 60 });
    });
  }
}

function hammering(s, x, start, dur, flip = false) {
  const g = s.add('person', { color: '#e08a2e', gear: ['hardHat', 'hammer'], flip });
  s.at(start, 150, (p) => s.put(g, x, GROUND, { scale: 1.25 * p }));
  s.arm(g, start, dur, (p) => Math.abs(Math.sin(p * dur / 1000 * 8)) * -75);
  s.fade(g, start + dur, 200);
}

export const ANIMATIONS = {
  archers: (s) => volley(s, ['hood', 'bow'], 'arrow', 3),
  spears: (s) => volley(s, ['helmet'], 'spear', 3),
  squad: (s) => infantry(s, 4),
  charge: (s) => infantry(s, 8),

  cavalry(s) {
    for (let i = 0; i < 3; i++) {
      const el = s.add('rider', { color: s.tint });
      const x = TARGET - 90 - i * 48;
      s.walk(el, i * 80, 850, HOME, x, { hop: 9, scale: 1.05 });
      s.walk(el, 1250 + i * 60, 750, x, HOME, { hop: 9, scale: 1.05 });
    }
    s.burst(TARGET - 55, GROUND - 35, 900, ['#fff', '#ffd54a', '#bbb'], 14, 40);
    s.shake(900);
    return 900;
  },

  catapult(s) {
    const x = 240;
    const el = s.add('catapult');
    s.at(0, 500, (p) => s.put(el, HOME + 50 + (x - HOME - 50) * p, GROUND, { scale: 1.2 }));
    for (let i = 0; i < 3; i++) {
      const t = 600 + i * 520;
      s.arm(el, t, 450, (p) => (p < 0.25 ? p * 4 * 85 : 85 * (1 - (p - 0.25) / 0.75)));
      s.at(t, 480, (p) => { el.load(p <= 0.25 || p === 1); });
      const y = s.foeTop + 25 + i * 14;
    s.shot('boulder', t + 110, 620, x, GROUND - 80, TARGET - 40, y, 75, true);
      s.burst(TARGET - 40, y, t + 730, ['#6d747c', '#cbb98e', '#98a1aa'], 13, 45);
      s.shake(t + 730, 6, 300);
    }
    s.fade(el, 2450);
    return 1330;
  },

  sapper(s) {
    const el = s.add('person', { color: s.tint, gear: ['hood', 'barrel'] });
    s.walk(el, 0, 1000, HOME + 40, TARGET - 70, { hop: 3 });
    s.fade(el, 1000, 120);
    const keg = s.add('barrel');
    s.at(1000, 450, (p) => { s.put(keg, TARGET - 66, GROUND + 6, { scale: 1.3 + Math.sin(p * 40) * 0.08 }); if (p === 1) keg.remove(); });
    const blast = s.add('blast');
    s.at(1450, 350, (p) => s.put(blast, TARGET - 50, GROUND - 25, { scale: 0.3 + p * 1.7, opacity: 1 - p }));
    s.burst(TARGET - 50, GROUND - 25, 1450, ['#ff7a1a', '#ffe05a', '#555', '#8b98a6'], 30, 95, 850);
    s.shake(1450, 10, 700);
    s.dropGuard(1500);
    return 1450;
  },

  arson(s) {
    for (let i = 0; i < 3; i++) {
      const x = 215 + i * 28;
      const el = s.add('person', { color: '#40384a', gear: ['hood'] });
      s.walk(el, i * 60, 500, HOME + 40, x);
      s.shot('torch', 700 + i * 130, 550, x + 10, GROUND - 30, TARGET - 30 + i * 28, s.foeTop + 30, 60, true);
      home(el, s, 1500, x);
    }
    s.flames(1250, 1300, [[TARGET - 34, s.foeTop + 40, 1.3], [TARGET, s.foeTop + 28, 1.7], [TARGET + 32, s.foeTop + 45, 1.2]]);
    return 1350;
  },

  thief(s) {
    const go = s.add('person', { color: '#40384a', gear: ['hood', 'mask'] });
    s.walk(go, 0, 950, HOME + 40, TARGET - 50, { hop: 3 });
    s.fade(go, 950, 60);
    const back = s.add('person', { color: '#40384a', gear: ['hood', 'sack', 'mask'] });
    s.walk(back, 1200, 1000, TARGET - 50, HOME + 30, { hop: 5 });
    for (let i = 0; i < 6; i++) s.burst(TARGET - 70 - i * 48, GROUND - 25, 1300 + i * 140, ['#ffd54a', '#ffb52e'], 3, 15, 400);
    return 1200;
  },

  giant(s) {
    const el = s.add('giant');
    s.walk(el, 0, 1300, HOME, TARGET - 105, { hop: 7, scale: 1.3 });
    for (const t of [1350, 1850]) {
      s.arm(el, t, 450, (p) => (p < 0.5 ? -50 * p * 2 : -50 + 130 * (p - 0.5) * 2));
      s.burst(TARGET - 50, GROUND - 60, t + 430, ['#8b98a6', '#cbb98e', '#fff'], 18, 60);
      s.shake(t + 430, 11, 420);
    }
    s.dropGuard(1800);
    s.fade(el, 2400, 350);
    return 1780;
  },

  // "Buraları bi aydınlat hele": roket gider, ortalık bembeyaz aydınlanır
  rocket(s) {
    const x = 235;
    const top = s.foeTop + 45;
    const el = s.add('person', { color: s.tint, gear: ['helmet', 'launcher'] });
    s.walk(el, 0, 500, HOME + 40, x, { scale: 1.5 });
    s.at(950, 260, (p) => s.put(el, x - 14 * Math.sin(p * Math.PI), GROUND, { scale: 1.5 }));
    s.burst(x - 30, GROUND - 32, 950, ['#ffffff', '#c9ced6', '#8a94a0'], 16, 46, 650);
    s.shot('rocket', 950, 700, x + 26, GROUND - 32, TARGET - 25, top, 38);
    for (let i = 1; i < 14; i++) s.burst(x + 26 + (TARGET - x - 60) * i / 14, GROUND - 32 + (top - GROUND + 32) * i / 14 - 152 * (i / 14) * (1 - i / 14), 950 + i * 50, ['#ffffff', '#d5d9de'], 2, 9, 600);
    const flash = s.add('flash');
    s.at(1650, 650, (p) => s.put(flash, 300, 150, { opacity: 0.95 * (1 - p) }));
    for (const [t, dx, dy, size] of [[1650, -10, 0, 2.6], [1860, 28, 30, 1.7], [2060, -32, 45, 1.8]]) {
      const ball = s.add('blast');
      s.at(t, 480, (p) => s.put(ball, TARGET + dx, top + dy, { scale: size * (0.25 + p * 0.75), opacity: 1 - p * p }));
      s.burst(TARGET + dx, top + dy, t, ['#ff7a1a', '#ffe05a', '#5b5f66', '#c9583a'], 18, 100, 850);
      s.shake(t, 12, 420);
    }
    s.flames(1800, 1200, [[TARGET - 34, s.foeTop + 50, 1.6], [TARGET, s.foeTop + 30, 2.1], [TARGET + 32, s.foeTop + 52, 1.6]]);
    s.dropGuard(1680);
    s.fade(el, 2700);
    return 1650;
  },

  // Hamamsu sahneye çıkar: kalenin önünde neşeyle süzülür, pembe-altın ışıltılar yükselir
  hamamsu(s) {
    const x = HOME + 62;
    const el = s.add('person', { color: '#ff6fa3', gear: ['hamamsu'] });
    s.walk(el, 0, 1050, 330, x, { scale: 1.55, hop: 5 });
    s.at(1080, 1220, (p) => s.put(el, x, GROUND - Math.abs(Math.sin(p * Math.PI * 3)) * 5, { rot: Math.sin(p * 12) * 5, scale: 1.55 }));
    s.fade(el, 2300, 250);
    for (const [t, dx, dy] of [[280, 165, 70], [640, 115, 95], [1020, 65, 75], [1320, 30, 65]]) s.burst(HOME + dx, GROUND - dy, t, ['#ff85b3', '#ffd23f', '#ffffff'], 9, 30, 320);
    swirl(s, HOME, GROUND - 25, 900, 1400, ['#ff85b3', '#ffd23f', '#ffffff'], 86);
    return 1200;
  },

  // Komik yürüyüşle yayan saldırı (2 ve 3'lük saldırılar)
  waddle(s, card) {
    const count = (card?.effects?.[0]?.attack ?? 2) >= 3 ? 3 : 2;
    // Üç kişilik baskın: bücür, orta boy ve sırık gibi uzun
    const SIZES = count === 3 ? [[0.95, 0.85], [1.2, 1.1], [1.25, 1.6]] : [[1.25, 1.25], [1.25, 1.25]];
    const funny = (el, start, dur, x0, x1, [scale, tall]) => {
      const steps = Math.max(4, Math.abs(x1 - x0) / 22);
      const dir = x1 < x0 ? -1 : 1;
      s.at(start, dur, (p) => {
        const wave = Math.sin(p * steps * Math.PI);
        const hop = Math.abs(wave) * 10;
        const squash = 1 + Math.abs(wave) * 0.14;
        const stretch = 1 - Math.abs(wave) * 0.09;
        el.place(x0 + (x1 - x0) * p, GROUND - hop, wave * 18, dir * scale * stretch, tall * squash, 0);
      });
    };
    for (let i = 0; i < count; i++) {
      const x = 230 + i * 28;
      const el = s.add('person', { color: s.tint, gear: count === 2 ? ['hood', 'bow'] : [['bucur'], ['ortanca'], ['averel']][i] });
      funny(el, i * 70, 640, HOME + 40, x, SIZES[i]);
      s.shot('arrow', 720 + i * 90, 530, x + 12, GROUND - 28, GUARD_X, s.foeTop - 8, 56, true);
      funny(el, 1400 + i * 40, 480, x, HOME + 40, SIZES[i]);
      s.fade(el, 1740 + i * 40, 140);
    }
    s.burst(GUARD_X, s.foeTop - 8, 1250, ['#fff', '#ffd54a'], 9, 22, 320);
    s.shake(1250, 3, 300);
    s.dropGuard(1250);
    return 1250;
  },

  // Scooter ile hızlı dalış (4'lük saldırı)
  scooter(s) {
    for (let i = 0; i < 3; i++) {
      const el = s.add('scooter', { color: s.tint });
      const x = TARGET - 86 - i * 42;
      s.at(i * 70, 760, (p) => s.put(el, HOME + (x - HOME) * p, GROUND - Math.abs(Math.sin(p * 12)) * 3, { rot: 7 * (1 - p * 0.4), scale: 1.08 }));
      s.at(1120 + i * 50, 680, (p) => el.place(x + (HOME - x) * p, GROUND - Math.abs(Math.sin(p * 10)) * 3, -6, -1.08, 1.08, 0));
      s.fade(el, 1660 + i * 50, 140);
    }
    s.burst(TARGET - 56, GROUND - 28, 900, ['#22d3ee', '#ffd54a', '#ffffff'], 14, 38, 380);
    s.shake(900, 5, 420);
    return 900;
  },

  // Paramotor: bariyerin üstünden süzülüp doğrudan rakip hastaneye iner (10'luk)
  paramotor(s) {
    const peakY = Math.min(82, s.foeTop - 54);
    for (let i = 0; i < 2; i++) {
      const pilot = s.add('paramotor', { color: s.tint });
      const start = i * 160;
      const z = i ? -18 : 10;
      const dy = i ? -16 : 0;
      s.at(start, 2250, (p) => {
        const x = HOME - 40 + (670 - HOME) * p;
        const y = peakY + dy + Math.sin(p * Math.PI * 3) * 12 + (p < 0.25 ? (0.25 - p) * 190 : 0);
        const tilt = Math.cos(p * Math.PI * 3) * 6;
        s.put(pilot, x, y, { rot: tilt, scale: 1.05, z });
      });
      s.fade(pilot, start + 2050, 200);
      const dropAt = 1040 + i * 150;
      const dropX = TARGET - 10 + i * 18;
      s.shot('boulder', dropAt, 310, dropX - 18, peakY + 26 + dy, dropX, s.foeTop + 12, 10, false);
    }
    for (const [t, dx, dy, size] of [[1350, -8, 12, 1.45], [1560, 14, 24, 1.15]]) {
      const blast = s.add('blast');
      s.at(t, 380, (p) => s.put(blast, TARGET + dx, s.foeTop + dy, { scale: size * (0.3 + p * 0.8), opacity: 1 - p }));
      s.burst(TARGET + dx, s.foeTop + dy, t, ['#ffe27a', '#ff7a1a', '#ffffff'], 14, 46, 420);
    }
    s.flames(1400, 950, [[TARGET - 20, s.foeTop + 26, 1.2], [TARGET + 16, s.foeTop + 34, 1.1]]);
    s.shake(1350, 8, 560);
    s.dropGuard(1360);
    return 1350;
  },

  // Drone Baskını (25'lik saldırı): 4 keko drone'lara tutunup sürü halinde dalar!
  drone(s) {
    const formation = [
      { dy: -10, dz: 14, delay: 0, tx: TARGET - 34, sc: 1.08 },
      { dy: -42, dz: -12, delay: 90, tx: TARGET - 8, sc: 1.02 },
      { dy: 14, dz: 20, delay: 170, tx: TARGET - 56, sc: 1.05 },
      { dy: -26, dz: -22, delay: 250, tx: TARGET + 12, sc: 0.98 },
    ];
    const baseY = Math.max(76, Math.min(148, s.foeTop - 16));
    for (const f of formation) {
      const el = s.add('drone', { color: s.tint });
      const sy = baseY + f.dy;
      const sx = HOME - 30;
      // Yaklaşma ve dalış
      s.at(f.delay, 1080, (p) => {
        const ease = 1 - (1 - p) * (1 - p);
        const x = sx + (f.tx - sx) * ease;
        const dive = p > 0.65 ? Math.sin(((p - 0.65) / 0.35) * Math.PI) * 34 : 0;
        const y = sy + Math.sin(p * 18) * 6 + dive;
        s.put(el, x, y, { rot: 12 + Math.sin(p * 16) * 7, scale: f.sc, z: f.dz });
      });
      // Darbe üstünde sallanıp saldırma
      s.at(f.delay + 1080, 480, (p) => {
        const x = f.tx + Math.sin(p * 16) * 14;
        const y = sy + 18 - Math.abs(Math.sin(p * 12)) * 12;
        s.put(el, x, y, { rot: Math.sin(p * 20) * 14, scale: f.sc, z: f.dz });
      });
      // Geri vızıldayarak kaçış
      s.at(f.delay + 1560, 740, (p) => {
        const x = f.tx + (sx - f.tx) * p * p;
        const y = sy + 10 - p * 42 + Math.sin(p * 14) * 5;
        el.place(x, y, -12, -f.sc, f.sc, f.dz);
      });
      s.fade(el, f.delay + 2140, 160);
    }
    for (const [t, dx, dy, size] of [[1350, -24, 18, 1.55], [1500, 10, 32, 1.35], [1640, -10, 44, 1.2]]) {
      const blast = s.add('blast');
      s.at(t, 360, (p) => s.put(blast, TARGET + dx, s.foeTop + dy, { scale: size * (0.3 + p * 0.8), opacity: 1 - p }));
      s.burst(TARGET + dx, s.foeTop + dy, t, ['#ffe27a', '#ff7a1a', '#ffffff', '#e03e36'], 15, 50, 440);
    }
    s.flames(1400, 1000, [[TARGET - 30, s.foeTop + 34, 1.3], [TARGET + 12, s.foeTop + 26, 1.4]]);
    s.shake(1350, 10, 680);
    s.dropGuard(1360);
    return 1350;
  },

  // 12'lik saldırı: arabaya doluşup gelirler, inip askerler dalar!
  car(s) {
    const stopX = TARGET - 135;
    const auto = s.add('car', { color: s.tint });
    s.at(0, 680, (p) => {
      const ease = 1 - (1 - p) * (1 - p);
      s.put(auto, HOME - 10 + (stopX - HOME + 10) * ease, GROUND - Math.abs(Math.sin(p * 14)) * 2.5, { rot: p > 0.82 ? (1 - p) * 28 : 0, scale: 1.1 });
    });
    for (let i = 0; i < 6; i++) {
      const el = s.add('person', { color: s.tint, gear: ['helmet', 'sword'] });
      const tx = TARGET - 66 - (i % 3) * 18;
      const [y, z] = i > 2 ? [GROUND - 6, -14] : [GROUND, 6];
      s.walk(el, 700 + i * 65, 520, stopX + 18, tx, { y, z, hop: 6, scale: 1.18 });
      s.at(1250 + i * 35, 420, (p) => s.put(el, tx + Math.abs(Math.sin(p * 9)) * 11, y, { scale: 1.18, z }));
      s.walk(el, 1680 + i * 30, 320, tx, stopX + 12, { y, z, hop: 4, scale: 1.18 });
      s.fade(el, 1940 + i * 30, 100);
    }
    for (let i = 0; i < 3; i++) s.burst(TARGET - 54, GROUND - 22 - i * 16, 1280 + i * 140, ['#fff', '#ffd54a', '#e03e36'], 10, 34, 380);
    s.shake(1350, 7, 520);
    s.dropGuard(1360);
    s.at(1980, 620, (p) => auto.place(stopX + (HOME - 40 - stopX) * p * p, GROUND - Math.abs(Math.sin(p * 10)) * 2, 0, -1.1, 1.1, 0));
    s.fade(auto, 2440, 180);
    return 1350;
  },

  // En büyük 32'lik saldırı: Belediye Otobüsü gelir, içinden dev asker sürüsü dökülüp dalar!
  bus(s) {
    const stopX = TARGET - 148;
    const coach = s.add('bus', { color: s.tint });
    s.at(0, 780, (p) => {
      const ease = 1 - (1 - p) * (1 - p);
      s.put(coach, HOME - 40 + (stopX - HOME + 40) * ease, GROUND - Math.abs(Math.sin(p * 10)) * 2, { rot: p > 0.84 ? (1 - p) * 20 : 0, scale: 1.12 });
    });
    for (let i = 0; i < 10; i++) {
      const gear = i === 0 ? ['helmet', 'launcher'] : i % 2 ? ['helmet', 'sword'] : ['helmet'];
      const el = s.add('person', { color: s.tint, gear });
      const tx = TARGET - 64 - (i % 5) * 16;
      const [y, z] = i >= 5 ? [GROUND - 8, -16] : [GROUND, 10];
      s.walk(el, 800 + i * 55, 520, stopX + 36, tx, { y, z, hop: 6, scale: 1.24 });
      s.at(1380 + i * 28, 520, (p) => s.put(el, tx + Math.abs(Math.sin(p * 10)) * 13, y, { scale: 1.24, z }));
      s.walk(el, 1920 + i * 22, 340, tx, stopX + 30, { y, z, hop: 5, scale: 1.24 });
      s.fade(el, 2200 + i * 22, 100);
    }
    for (const [t, dx, dy, size] of [[1500, -18, 0, 2.2], [1720, 14, 24, 1.8], [1900, -28, 36, 1.7]]) {
      const ball = s.add('blast');
      s.at(t, 420, (p) => s.put(ball, TARGET + dx, s.foeTop + 36 + dy, { scale: size * (0.25 + p * 0.75), opacity: 1 - p * p }));
      s.burst(TARGET + dx, s.foeTop + 36 + dy, t, ['#ff7a1a', '#ffe05a', '#ffffff', '#c9583a'], 18, 86, 750);
      s.shake(t, 11, 420);
    }
    s.flames(1580, 1050, [[TARGET - 32, s.foeTop + 46, 1.4], [TARGET, s.foeTop + 28, 1.8], [TARGET + 30, s.foeTop + 48, 1.4]]);
    s.dropGuard(1520);
    s.at(2240, 680, (p) => coach.place(stopX + (HOME - 60 - stopX) * p * p, GROUND - Math.abs(Math.sin(p * 10)) * 2, 0, -1.12, 1.12, 0));
    s.fade(coach, 2740, 200);
    return 1500;
  },

  dragon(s) {
    const el = s.add('dragon');
    const y = Math.max(70, s.foeTop - 30);
    s.at(0, 1000, (p) => s.put(el, -80 + (TARGET - 100) * p, y - 40 + 40 * p + Math.sin(p * 12) * 5));
    s.at(1000, 900, (p) => s.put(el, TARGET - 180, y + Math.sin(p * 10) * 4));
    s.at(1900, 700, (p) => s.put(el, TARGET - 180 + 420 * p, y - 190 * p));
    s.flap(el, 0, 2600, 3);
    for (let i = 0; i < 36; i++) {
      const puff = s.add('dot', { r: 6 + Math.random() * 6, color: ['#ff7a1a', '#ffb02e', '#ffe05a'][i % 3] });
      const dy = Math.random() * 70;
      s.at(1000 + i * 22, 380, (p) => s.put(puff, TARGET - 108 + 100 * p, y - 14 + (20 + dy) * p, { scale: 0.5 + p * 1.3, opacity: 1 - p * 0.8 }));
    }
    s.flames(1350, 1250, [[TARGET - 36, s.foeTop + 45, 1.5], [TARGET - 4, s.foeTop + 25, 2], [TARGET + 30, s.foeTop + 50, 1.5]]);
    s.shake(1300, 4, 600);
    s.dropGuard(1350);
    return 1350;
  },

  // Kendi kalende iskele, vinç ve çekiç sallayan ustalar
  build(s) {
    const top = s.meTop;
    const scaffold = s.add('scaffold', { top });
    s.at(0, 300, (p) => s.put(scaffold, 0, 0, { opacity: p }));
    const crane = s.add('crane', { top });
    s.at(0, 300, (p) => s.put(crane, 0, 60 * (1 - p), { opacity: p }));
    const block = s.add('block');
    s.at(300, 1000, (p) => s.put(block, 160 - 58 * Math.max(0, p * 2 - 1), GROUND - 10 + (top - GROUND) * Math.min(1, p * 2)));
    s.fade(block, 1300, 200);
    hammering(s, 172, 200, 1700, true);
    hammering(s, 12, 300, 1600);
    for (let i = 0; i < 6; i++) s.burst(40 + Math.random() * 100, top + 15, 1200 + i * 110, ['#e6dcc4', '#c9b98f'], 5, 22, 400);
    s.fade(scaffold, 2000, 350);
    s.fade(crane, 2000, 350);
    return 1300;
  },

  // Sur kartları: tuğlalar surun üstüne düşer
  wall(s) {
    const x = FENCE_LEFT + FENCE_WIDTH / 2;
    hammering(s, x - 34, 0, 1500);
    hammering(s, x + 36, 100, 1400, true);
    for (let i = 0; i < 7; i++) {
      const el = s.add('brick');
      const y = GROUND - 12 - i * 11;
      s.at(250 + i * 130, 280, (p) => s.put(el, x + (i % 2 ? 2 : -2), y - 90 * (1 - p * p), { opacity: Math.min(1, p * 4) }));
      s.burst(x, y, 530 + i * 130, ['#e6dcc4'], 4, 16, 300);
      s.fade(el, 1500, 200);
    }
    return 1200;
  },

  // Yeni usta / asker / büyücü kaleye katılır
  recruit(s, card) {
    const res = card.cost[0];
    const [color, gear] = { bricks: ['#e08a2e', ['hardHat', 'hammer']], weapons: [s.tint, ['helmet', 'sword']], crystals: ['#5b49b5', ['wizard']] }[res];
    const el = s.add('person', { color, gear });
    s.walk(el, 0, 1100, 300, HOME + 50, { scale: 1.5 });
    s.fade(el, 1100, 200);
    s.burst(HOME, GROUND - 30, 1150, ['#ffd54a', '#fff', RES_COLOR[res]], 22, 65, 700);
    return 1150;
  },

  // Büyücü kendi kalesine kaynak yağdırır
  conjure(s, card) {
    const color = RES_COLOR[card.effects[0].stat];
    wizard(s);
    swirl(s, HOME, GROUND - 30, 400, 1500, [color, '#fff', '#ffe27a'], 80);
    for (let i = 0; i < 10; i++) {
      const el = s.add('gem', { color });
      const x = HOME - 55 + Math.random() * 110;
      s.at(500 + i * 90, 600, (p) => s.put(el, x, s.meTop - 80 + (GROUND - s.meTop + 60) * p * p, { scale: 1.3, opacity: Math.min(1, (1 - p) * 4) }));
    }
    return 1300;
  },

  // Büyücü rakibin kaynağını yok eder
  hex(s, card) {
    const color = RES_COLOR[card.effects[0].stat];
    wizard(s);
    s.shot('orb', 500, 550, 243, GROUND - 56, TARGET, GROUND - 40, 35, false, { color });
    s.burst(TARGET, GROUND - 40, 1050, [color, '#2b2140', '#fff'], 24, 75, 700);
    swirl(s, TARGET, GROUND - 25, 1050, 1000, [color, '#2b2140'], 78);
    return 1100;
  },

  phoenix(s) {
    const el = s.add('phoenix');
    s.at(0, 2200, (p) => {
      const a = Math.PI + p * TAU * 1.5;
      s.put(el, HOME + 20 + Math.cos(a) * 95, s.meTop + 40 + Math.sin(a) * 28 - p * 60, { scale: 1.2, opacity: Math.min(1, p * 6, (1 - p) * 5) });
    });
    s.flap(el, 0, 2200, 4);
    swirl(s, HOME, GROUND - 20, 500, 1500, ['#ffb52e', '#ff6a1f', '#fff3b0'], 82);
    return 1200;
  },

  curse(s) {
    const cloud = s.add('cloud');
    const y = Math.max(45, s.foeTop - 65);
    wizard(s);
    s.at(300, 600, (p) => s.put(cloud, TARGET, y, { scale: p, opacity: p }));
    for (const [i, t] of [1000, 1300, 1600].entries()) {
      const bolt = s.add('bolt');
      s.at(t, 240, (p) => s.put(bolt, TARGET - 35 + i * 32, y + 14, { scale: 1.1, opacity: p < 1 ? 1 - p * 0.5 : 0 }));
      s.burst(TARGET - 35 + i * 32, s.foeTop + 25, t + 60, ['#ffe27a', '#b48cff', '#fff'], 10, 35);
    }
    s.shake(1000, 7, 900);
    s.dropGuard(1350);
    swirl(s, HOME, GROUND - 25, 900, 1200, ['#ffe27a', '#b48cff'], 80);
    s.fade(cloud, 2050, 400);
    return 1300;
  },
};

// Kartta `anim` yoksa etkisine bakıp uygun olanı seçer
export function animationName(card) {
  if (card.anim) return card.anim;
  const [first] = card.effects;
  if (first.attack || first.steal) return 'squad';
  if (card.cost[0] === 'crystals') return first.who === 'enemy' ? 'hex' : 'conjure';
  return first.stat === 'fence' ? 'wall' : 'build';
}

// before: hamleden önceki { me, foe } değerleri (ekran sahibine göre)
export function playEffect(view, card, mine, before) {
  const s = stage(view, mine, mine ? before.foe : before.me, mine ? before.me : before.foe);
  const impact = ANIMATIONS[animationName(card)](s, card);
  return { impact, end: s.end, stop: s.run() };
}
