// Tarayıcı tarafı: ekranı çizer ve hamleleri sunucuya yollar. Kuralları sunucu uygular.
import { CARDS, STATS, describe } from './cards.js';
import { SERVER } from './config.js';
import { playEffect } from './effects.js';
import { iconEl, saveSetting, settings } from './settings.js';
import { initSound, play, playCard, playResult, setMusic, setVolume } from './sound.js';
import { THEMES, applyTheme, themedCard } from './themes.js';
import * as view2d from './view2d.js';
import { configureVoice, initVoice, speakLine, stopVoice } from './voice.js';

const $ = (id) => document.getElementById(id);
let view = null;
// Sekme başına oturum: aynı bilgisayarda iki sekmeyle deneme yapılabilir
const session = {
  get: () => JSON.parse(sessionStorage.getItem('session') ?? 'null'),
  set: (v) => sessionStorage.setItem('session', JSON.stringify(v)),
  clear: () => sessionStorage.removeItem('session'),
};

let ws;
let state = null;
const HOLD_MS = 550; // kartı atmak için basılı tutma süresi
let cancelHold = () => {}; // basılı tutulan kartı bırakır
let sentMove = null; // cevabı beklenen hamle; çift dokunuşta ikinci kez yollanmaz
let retry = 0;
let queued = null; // bağlantı kurulmadan istenen oda işlemi
let lastRooms = []; // sunucudan gelen son bekleyen oda listesi
const TOP_STATS = Object.entries(STATS).filter(([k]) => k !== 'castle' && k !== 'fence');
let shown = {}; // artış/azalış animasyonu için ekrandaki son değerler
let lastMoves = null; // ekranda gösterilen son hamle
let effect = null; // oynayan kart animasyonu; bitene kadar kimse yeni kart oynayamaz
let incoming = []; // animasyon sürerken gelen ve sırasını bekleyen durumlar
let stopSound = () => {}; // son hamlenin sesleri
let turnTimer;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let toastTimer;

function toast(text, ms = 3500) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, ms);
}

function show(screen) {
  for (const id of ['lobby', 'waiting', 'game']) $(id).hidden = id !== screen;
  setMusic(screen === 'game');
  document.body.classList.toggle('playing', screen === 'game');
  // Oda listesi giriş ekranında da, kendi odanda rakip beklerken de görünür
  if (screen === 'lobby') document.querySelector('.join').before($('rooms'));
  if (screen === 'waiting') $('waiting').querySelector('[data-leave]').before($('rooms'));
  $('rooms-title').textContent = screen === 'waiting' ? 'Açık odalar' : 'Bekleyen karşılaşmalar';
  watchRooms(screen === 'waiting');
  if (screen !== 'game') for (const id of ['result', 'menu']) $(id).close();
}

function send(msg) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  else toast('Bağlantı kuruluyor, birazdan tekrar dene.');
}

const socketUrl = () => `${(SERVER || location.origin).replace(/^http/, 'ws')}/ws`;

// Sunucu listeyi yalnızca odası olmayan bağlantılara yollar; beklerken bunun için ikinci bağlantı açılır
let watcher = null;
function watchRooms(on) {
  if (on === !!watcher) return;
  if (!on) {
    const old = watcher;
    watcher = null;
    return old.close();
  }
  const socket = new WebSocket(socketUrl());
  watcher = socket;
  socket.onopen = () => socket.send(JSON.stringify({ t: 'lobby' }));
  socket.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.t === 'rooms' && watcher === socket) renderRooms(msg.rooms);
  };
  socket.onclose = () => setTimeout(() => {
    if (watcher !== socket) return; // bekleme bitti
    watcher = null;
    watchRooms(true);
  }, 3000);
}

function connect() {
  ws = new WebSocket(socketUrl());
  ws.onopen = () => {
    retry = 0;
    sentMove = null;
    const s = session.get();
    send(s ? { t: 'resume', ...s } : { t: 'lobby' });
    if (!queued) return;
    send(queued);
    queued = null;
    $('toast').hidden = true;
  };
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.t === 'state') {
      session.set({ code: msg.code, token: msg.token });
      if (effect && (incoming.length || msg.game?.moves !== lastMoves)) incoming.push(msg);
      else applyState(msg);
    } else if (msg.t === 'rooms') renderRooms(msg.rooms);
    else if (msg.t === 'closed') {
      toLobby();
      toast(msg.message);
    } else if (msg.t === 'error') {
      play('yetersiz');
      toast(msg.message);
    }
  };
  ws.onclose = (e) => {
    if (e.code === 4000) return toast('Oyun başka bir sekmede açıldı.');
    if (state) {
      $('status').className = 'note';
      $('status').textContent = 'Yeniden bağlanıyor…';
    }
    setTimeout(connect, Math.min(8000, 500 * 2 ** retry++));
  };
}

function applyState(msg) {
  if (state && !state.game && msg.game) play('katildi');
  state = msg;
  render();
}

// Animasyon bitti: sıradaki hamle gösterilir, yoksa kartlar açılır
function afterEffect() {
  effect = null;
  while (!effect && incoming.length) applyState(incoming.shift());
  if (effect) return;
  renderTurn();
  renderHand();
  renderResult();
}

const canAct = () => state.game.myTurn && !effect;

function stopEffect() {
  stopSound();
  stopSound = () => {};
  clearTimeout(turnTimer);
  hush();
  if (!effect) return;
  effect.timers.forEach(clearTimeout);
  effect.stop();
  effect = null;
}

function toLobby() {
  session.clear();
  state = null;
  sentMove = null;
  cancelHold();
  shown = {};
  lastMoves = null;
  incoming = [];
  stopEffect();
  show('lobby');
  renderRooms(lastRooms);
  if (ws.readyState === WebSocket.OPEN) send({ t: 'lobby' });
}

function renderRooms(all = lastRooms) {
  lastRooms = all;
  const others = all.filter((r) => r.code !== state?.code);
  const items = [];
  if (state && !state.game) {
    const li = document.createElement('li');
    li.className = 'own-room';
    const who = document.createElement('span');
    who.textContent = `${state.name} (${state.code})`;
    const badge = document.createElement('em');
    badge.className = 'waiting-badge';
    badge.textContent = 'Rakip bekleniyor…';
    li.append(who, badge);
    items.push(li);
  }
  for (const { code, name } of others) {
    const li = document.createElement('li');
    const who = document.createElement('span');
    who.textContent = name;
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Katıl';
    b.setAttribute('aria-label', `${name} ile oyna`);
    b.onclick = () => enter({ t: 'join', code });
    li.append(who, b);
    items.push(li);
  }
  $('rooms').hidden = false;
  $('no-rooms').hidden = items.length > 0;
  $('no-rooms').textContent = 'Şu an bekleyen karşılaşma yok.';
  $('room-list').replaceChildren(...items);
}

function cardEl(key, tag = 'div') {
  const card = CARDS[key];
  const words = THEMES[settings.theme].words ?? {};
  const [res, amount] = card.cost;
  const el = document.createElement(tag);
  el.className = `card ${res}`;
  for (const [cls, content] of [['title', words.cards?.[key] ?? card.name], ['art', iconEl('card', key)], ['text', describe(card, words.stats)]]) {
    const part = document.createElement('span');
    part.className = cls;
    part.append(content);
    el.append(part);
  }
  const cost = document.createElement('span');
  cost.className = 'cost';
  cost.append(iconEl('stat', res), String(amount));
  el.prepend(cost);
  return el;
}

function renderStats(id, stats) {
  const old = shown[id];
  const names = THEMES[settings.theme].words?.stats ?? {};
  $(id).replaceChildren(...TOP_STATS.map(([key, s]) => {
    const name = names[key] ?? s.name;
    const diff = old ? stats[key] - old[key] : 0;
    const row = document.createElement('div');
    row.className = `${key} ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}`;
    row.title = name;
    row.innerHTML = `<dt aria-label="${name}"><span>${name}</span></dt><dd>${stats[key]}</dd>`;
    row.firstChild.prepend(iconEl('stat', key));
    return row;
  }));
  shown[id] = stats;
}

const affordable = (key) => {
  const [res, amount] = CARDS[key].cost;
  return state.game.me.stats[res] >= amount;
};

// Yalnızca değişen kart yeniden kurulur. Her hamlede bütün eli baştan çizmek
// bazı telefonlarda kartların bir bölümünün ekrana gelmemesine yol açıyordu.
function renderHand() {
  const { me } = state.game;
  const ready = canAct();
  const hand = $('hand');
  cancelHold();
  hand.classList.toggle('waiting', !ready);
  me.hand.forEach((c, i) => {
    const id = `${c.id}-${c.key}-${settings.theme}`;
    let slot = hand.children[i];
    if (slot?.dataset.card !== id) {
      const fresh = document.createElement('div');
      fresh.className = 'slot';
      fresh.dataset.card = id;
      const el = cardEl(c.key, 'button');
      listenCard(el, c);
      fresh.append(el);
      if (slot) slot.replaceWith(fresh);
      else hand.append(fresh);
      slot = fresh;
    }
  });
  markPoor();
}

// Kaynağın yetmediği kart, sıra kimde olursa olsun gri durur. Animasyon sürerken ekrandaki
// sayılar geriden gelir; kart ancak hem ekrandaki hem gerçek kaynak yetiyorsa açık görünür.
function markPoor() {
  const { hand, stats } = state.game.me;
  hand.forEach((c, i) => {
    const [res, amount] = CARDS[c.key].cost;
    const have = Math.min(stats[res], shown['my-stats']?.[res] ?? Infinity);
    $('hand').children[i]?.firstChild.classList.toggle('poor', have < amount);
  });
}

function move(action, card) {
  const { game } = state;
  if (!canAct() || sentMove === game.moves) return; // sıra rakipteyken ve animasyon sürerken kartlar sessizce pasiftir
  if (action === 'play' && !affordable(card.key)) return void play('yetersiz');
  if (ws.readyState === WebSocket.OPEN) sentMove = game.moves;
  play('kart-sec');
  send({ t: 'move', action, card: card.id });
}

// Dokununca oynanır, basılı tutunca atılır. Klavyede Enter oynar, Delete atar.
function listenCard(el, card) {
  let held = false;
  el.onpointerdown = (e) => {
    held = false;
    cancelHold();
    if (e.button !== 0 || !canAct()) return;
    const { clientX, clientY } = e;
    const timer = setTimeout(() => {
      held = true;
      cancelHold();
      navigator.vibrate?.(30);
      move('discard', card);
    }, HOLD_MS);
    el.classList.add('holding');
    cancelHold = () => {
      clearTimeout(timer);
      el.classList.remove('holding');
      cancelHold = () => {};
    };
    // Parmak kayarsa atmaktan vazgeçilir
    el.onpointermove = (m) => { if (Math.hypot(m.clientX - clientX, m.clientY - clientY) > 14) cancelHold(); };
  };
  el.onpointerup = el.onpointerleave = el.onpointercancel = () => cancelHold();
  el.oncontextmenu = (e) => e.preventDefault(); // telefonda uzun basma menüsü açılmasın
  el.onclick = () => { if (!held) move('play', card); };
  el.onkeydown = (e) => { if (e.key === 'Delete' && !e.repeat) move('discard', card); };
}

function renderTurn() {
  const { game, foe } = state;
  const ended = !!(game.result && !effect);
  const mine = effect ? game.last.mine : game.myTurn; // animasyonu süren oyuncu öne çıkar
  $('my-name').classList.toggle('active', mine && !ended);
  $('foe-name').classList.toggle('active', !mine && !ended);
  const status = $('status');
  if (!foe.online) {
    status.className = 'note';
    status.textContent = 'Bağlantı koptu';
    status.setAttribute('aria-label', 'Rakibin bağlantısı koptu');
  } else if (ended) {
    status.className = 'note';
    status.textContent = 'Oyun bitti';
    status.setAttribute('aria-label', 'Oyun bitti');
  } else {
    status.className = mine ? 'me' : 'foe';
    status.textContent = '';
    status.setAttribute('aria-label', mine ? 'Sıra sende' : `Sıra ${foe.name} oyuncusunda`);
  }
}

function render() {
  const { game, foe, name } = state;
  if (!game) {
    $('waiting-text').textContent = 'Odan açık, herkesin listesinde görünüyor. İstersen kodu da paylaşabilirsin:';
    $('room-code').textContent = state.code;
    show('waiting');
    renderRooms(lastRooms);
    return;
  }
  show('game');
  if (game.moves < lastMoves) { // yeni oyun başladı
    stopEffect();
    shown = {};
    lastMoves = null;
  }
  $('my-name').textContent = name;
  $('foe-name').textContent = foe.name;

  const newMove = lastMoves !== null && game.moves === lastMoves + 1;
  if (!game.last) $('last').replaceChildren();
  else if (game.moves !== lastMoves || !$('last').children.length) {
    const el = cardEl(game.last.key);
    el.classList.toggle('discarded', game.last.action === 'discard');
    const box = document.createElement('div');
    box.className = game.last.mine ? 'mine' : '';
    box.append(el);
    if (game.last.action === 'discard') {
      const label = document.createElement('div');
      label.textContent = 'Atıldı';
      label.className = 'who';
      box.append(label);
    }
    $('last').replaceChildren(box);
    if (newMove) throwCard(el, game.last.mine);
  }

  const before = { me: shown['my-stats'], foe: shown['foe-stats'] };
  const animateChars = settings.anim && !calm.matches;
  if (game.moves !== lastMoves) stopEffect();
  if (newMove) soundMove(game, before, !animateChars);
  if (newMove && game.last.action === 'play' && animateChars) {
    effect = playEffect(view, themedCard(CARDS[game.last.key], game.last.key, currentTheme()), game.last.mine, before);
    // Sayılar darbe indiğinde, sonuç penceresi animasyon bitince görünür
    effect.timers = [
      setTimeout(renderBoard, effect.impact),
      setTimeout(afterEffect, effect.end + 300),
    ];
  } else if (game.moves !== lastMoves) {
    renderBoard();
  }
  if (game.moves !== lastMoves && game.myTurn) {
    turnTimer = setTimeout(() => play('sira'), effect ? effect.end + 300 : game.last ? 700 : 1500);
  }
  if (newMove) speak(game);
  lastMoves = game.moves;
  renderTurn();
  renderHand();
  if (!localStorage.getItem('hint')) {
    localStorage.setItem('hint', '1');
    toast('Karta dokun: oyna. Basılı tut: at.', 6000);
  }
  if (!effect) renderResult();
}

// ---- Konuşma balonları: önce kartı oynayan, darbeden sonra rakip konuşur ----
let speech = [];
function hush() {
  speech.forEach(clearTimeout);
  speech = [];
  stopVoice();
  $('bubbles').replaceChildren();
}
function speak({ last, moves }) {
  if (!settings.quips) return;
  const lines = THEMES[settings.theme].words?.quips?.[last.action === 'discard' ? 'at' : last.key];
  if (!lines) return;
  const pick = (list) => list?.[moves % list.length]; // iki oyuncu da aynı lafı görür
  const say = (text, side, at, meta = {}) => {
    if (!text) return;
    speech.push(
      setTimeout(() => {
        bubble(text, side, meta.avatar);
        speakLine(text, { persona: meta.persona, side, cue: meta.cue });
      }, at),
      setTimeout(() => $('bubbles').querySelector(`.${side}`)?.remove(), at + 2600),
    );
  };
  say(pick(lines.say), last.mine ? 'me' : 'foe', 150, { persona: lines.voice, cue: lines.cue, avatar: lines.avatar });
  say(pick(lines.reply), last.mine ? 'foe' : 'me', (effect?.impact ?? 700) + 250, { persona: lines.replyVoice, cue: lines.replyCue, avatar: lines.replyAvatar });
}
function bubble(text, side, avatar = '') {
  const el = document.createElement('div');
  el.className = `bubble ${side}`;
  if (avatar) {
    const [kind, key] = avatar.split('-');
    if (kind && key) {
      el.classList.add('has-avatar');
      el.append(iconEl(kind, key));
    }
  }
  const span = document.createElement('span');
  span.textContent = text;
  el.append(span);
  $('bubbles').querySelector(`.${side}`)?.remove();
  $('bubbles').append(el);
  const { x, y } = view.castlePoint(side);
  let left = x - el.offsetWidth / 2;
  if (innerWidth > innerHeight) { // yatayda ortadaki kartın üstüne binmesin
    const card = $('last').getBoundingClientRect();
    left = side === 'me' ? Math.min(left, card.left - el.offsetWidth - 8) : Math.max(left, card.right + 8);
  }
  left = Math.max(6, Math.min(innerWidth - el.offsetWidth - 6, left));
  el.style.left = `${left}px`;
  el.style.top = `${Math.max(46, y - el.offsetHeight - 52)}px`;
  el.style.setProperty('--tail', `${Math.max(16, Math.min(el.offsetWidth - 16, x - left))}px`);
}

// Kart, oynayanın kalesinden fırlayıp ortaya gelir
function throwCard(el, mine) {
  if (calm.matches) return;
  const from = view.castlePoint(mine ? 'me' : 'foe');
  const to = el.getBoundingClientRect();
  const x = from.x - (to.left + to.width / 2);
  const y = from.y - (to.top + to.height / 2);
  const spin = mine ? -200 : 200;
  el.animate([
    { transform: `translate(${x}px, ${y}px) rotate(${spin}deg) scale(.12)` },
    { transform: `translate(${x * 0.45}px, ${y * 0.45 - 50}px) rotate(${spin * 0.3}deg) scale(.8)`, offset: 0.55 },
    { transform: 'none' },
  ], { duration: 650, easing: 'ease-out' });
}

function soundMove({ last, me, foe }, before, still = calm.matches) {
  if (last.action === 'discard') stopSound = play('kart-at', { pan: last.mine ? -0.3 : 0.3 });
  else {
    const [was, is] = last.mine ? [before.foe, foe.stats] : [before.me, me.stats]; // kartın hedefi
    const damage = { fence: is.fence < was.fence, castle: is.castle < was.castle };
    stopSound = playCard(themedCard(CARDS[last.key], last.key, currentTheme()), { key: last.key, sounds: currentTheme().sounds, mine: last.mine, damage, still });
  }
}

function renderBoard() {
  const { me, foe } = state.game;
  renderStats('my-stats', me.stats);
  renderStats('foe-stats', foe.stats);
  view.update(me.stats, foe.stats);
  markPoor();
}

function renderResult() {
  const { game, foe } = state;
  const dialog = $('result');
  if (!game.result) return dialog.close();
  dialog.querySelector('h2').textContent = game.result === 'win' ? 'Kazandın!' : 'Kaybettin';
  const quip = settings.quips ? (THEMES[settings.theme].words?.[game.result] ?? '') : '';
  $('quip').textContent = quip;
  $('score').textContent = state.rematch ? 'Rakibin cevabı bekleniyor…' : foe.rematch ? `${foe.name} tekrar oynamak istiyor.` : `Kale: sen ${game.me.stats.castle}, ${foe.name} ${game.foe.stats.castle}`;
  $('rematch').disabled = state.rematch;
  if (!dialog.open) {
    $('menu').close();
    if (game.result === 'lose' && THEMES[settings.theme].sounds?.lose) play(THEMES[settings.theme].sounds.lose, { at: 150 });
    const stops = [stopSound, playResult(game.result === 'win', !settings.anim || calm.matches ? 900 : 0)];
    stopSound = () => stops.forEach((stop) => stop());
    if (quip) speakLine(quip, { persona: game.result === 'win' ? 'komutan' : 'panik', cue: game.result === 'win' ? 'komutan' : THEMES[settings.theme].sounds?.lose ? '' : 'duktur' });
    dialog.showModal();
  }
}

const currentTheme = () => ({ id: settings.theme, ...THEMES[settings.theme] });

// 2B hemen açılır; 3B kütüphanesi yalnızca seçilince indirilir
async function setView(name, remember = true) {
  try {
    const module = name === '3d' ? await import('./view3d.js') : view2d;
    stopEffect();
    view?.destroy();
    view = module.createView($('scene'), currentTheme());
    if (remember) saveSetting('view', name);
  } catch (err) {
    console.error(err);
    toast('Bu cihazda 3B görünüm açılamadı.');
    view = view2d.createView($('scene'), currentTheme());
    name = '2d';
  }
  document.body.classList.toggle('view-3d', name === '3d');
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', b.dataset.view === name);
  if (state?.game) { renderBoard(); afterEffect(); }
}

function enter(msg) {
  if (!$('name').reportValidity()) return;
  localStorage.setItem('name', $('name').value);
  const request = { ...msg, name: $('name').value };
  if (ws.readyState === WebSocket.OPEN) return send(request);
  // Uyuyan sunucunun açılması birkaç saniye sürebilir; son istek bağlanınca gönderilir
  queued = request;
  toast('Sunucuya bağlanıyor, hazır olunca başlayacak…', 60_000);
}

$('solo').onclick = () => enter({ t: 'solo' });
$('create').onclick = () => enter({ t: 'create', listed: true });
$('lobby-form').onsubmit = (e) => {
  e.preventDefault();
  if ($('code').value.trim().length !== 5) return toast('5 haneli oda kodunu yaz.');
  enter({ t: 'join', code: $('code').value });
};
$('share').onclick = async () => {
  const url = `${location.origin}${location.pathname}?oda=${state.code}`;
  try {
    if (navigator.share) await navigator.share({ title: 'Hamamcan Tower', text: 'Gel kapışalım!', url });
    else { await navigator.clipboard.writeText(url); toast('Davet linki kopyalandı.'); }
  } catch (err) {
    if (err.name !== 'AbortError') toast(url);
  }
};
$('pause').onclick = () => { $('menu').showModal(); markTheme(); };
$('continue').onclick = () => $('menu').close();
$('menu').onclick = (e) => { if (e.target === $('menu')) $('menu').close(); };
$('rematch').onclick = () => send({ t: 'rematch' });
$('result').oncancel = (e) => e.preventDefault();
for (const el of document.querySelectorAll('[data-leave]')) {
  el.onclick = () => {
    if (state?.game && !state.game.result && !confirm('Oyundan ayrılırsan oyun biter. Ayrılıyor musun?')) return;
    send({ t: 'leave' });
    toLobby();
    history.replaceState(null, '', location.pathname);
  };
}

for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => setView(b.dataset.view);

// ---- Tema seçici: giriş ekranında ve menüde aynı liste ----
function markTheme() {
  for (const b of document.querySelectorAll('[data-theme-id]')) {
    const on = b.dataset.themeId === settings.theme;
    b.setAttribute('aria-pressed', on);
    if (on) b.parentElement.scrollLeft = b.offsetLeft - (b.parentElement.clientWidth - b.clientWidth) / 2;
  }
}
for (const list of document.querySelectorAll('.themes')) {
  list.append(...Object.entries(THEMES).map(([id, theme]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.themeId = id;
    b.append(iconEl('stat', 'castle', id), theme.name);
    b.onclick = () => setTheme(id);
    return b;
  }));
}
async function setTheme(id) {
  saveSetting('theme', id);
  applyTheme(id);
  markTheme();
  await setView(settings.view);
  if (!state?.game) return;
  $('last').replaceChildren(); // render() yeni simgelerle tekrar çizer
  render();
}

// ---- Ses ----
function applyVolume() {
  setVolume({ effects: settings.effectsVolume / 100, music: settings.musicVolume / 100, muted: settings.muted });
  configureVoice({ on: settings.voice, effects: settings.effectsVolume / 100, isMuted: settings.muted });
  $('mute').setAttribute('aria-pressed', settings.muted);
  $('anim-toggle').checked = settings.anim;
  $('quips-toggle').checked = settings.quips;
  $('voice-toggle').checked = settings.voice;
  for (const kind of ['effects', 'music']) {
    const slider = $(`${kind}-volume`);
    const value = settings[`${kind}Volume`];
    slider.value = value;
    slider.nextElementSibling.value = settings.muted || !value ? 'kapalı' : value;
    slider.setAttribute('aria-valuetext', slider.nextElementSibling.value);
  }
}
$('mute').onclick = () => { saveSetting('muted', !settings.muted); applyVolume(); };
$('anim-toggle').onchange = () => {
  saveSetting('anim', $('anim-toggle').checked);
  if (!settings.anim && effect) {
    stopEffect();
    if (state?.game) { renderBoard(); afterEffect(); }
  }
};
$('quips-toggle').onchange = () => {
  saveSetting('quips', $('quips-toggle').checked);
  if (!settings.quips) hush();
};
$('voice-toggle').onchange = () => {
  saveSetting('voice', $('voice-toggle').checked);
  applyVolume();
  if (settings.voice && !settings.muted && settings.quips) speakLine('Duktur yok mu duktur!', { persona: 'panik', cue: 'duktur' });
};
for (const kind of ['effects', 'music']) {
  const slider = $(`${kind}-volume`);
  slider.oninput = () => {
    saveSetting(`${kind}Volume`, Number(slider.value));
    if (settings.muted) saveSetting('muted', false);
    applyVolume();
  };
  if (kind === 'effects') slider.onchange = () => play('kilic'); // ayarlanan yüksekliği duyurur
}
initSound();
initVoice();
applyVolume();
// Yakalama aşamasında dinlenir: tıklanan düğme o anda ekrandan silinebilir
document.addEventListener('click', (e) => { if (e.target.closest('button') && !e.target.closest('#hand')) play('tik'); }, true);

// 3B sahne kartların arkasına taşmasın
new ResizeObserver(() => document.body.style.setProperty('--hand', `${Math.max(0, $('hand').offsetHeight - 24)}px`)).observe($('hand'));

$('name').value = localStorage.getItem('name') ?? '';
$('code').value = new URLSearchParams(location.search).get('oda') ?? '';
if (!session.get()) show('lobby');
const wanted = settings.view;
applyTheme(settings.theme);
markTheme();
await setView('2d', false);
if (!SERVER && location.hostname.endsWith('.github.io')) {
  $('solo').disabled = true;
  $('create').disabled = true;
  $('lobby-form').querySelector('[type=submit]').disabled = true;
  $('no-server').hidden = false;
} else connect();
if (wanted === '3d') setView('3d'); // yüklenirken oyun 2B olarak başlar
