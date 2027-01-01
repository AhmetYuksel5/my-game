// Tarayıcı tarafı: ekranı çizer ve hamleleri sunucuya yollar. Kuralları sunucu uygular.
import { CARDS, PRODUCTION, STATS, describe } from './cards.js';
import { SERVER } from './config.js';
import { playEffect } from './effects.js';
import { iconEl, saveSetting, settings } from './settings.js';
import { initSound, play, playCard, playResult, setMusic, setVolume } from './sound.js';
import { THEMES, applyTheme, resolveTheme, themedCard } from './themes.js';
import * as view2d from './view2d.js';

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
// Önce harcanan kaynak, altında onu üreten
const TOP_STATS = Object.entries(PRODUCTION).flatMap(([who, what]) => [what, who]).map((k) => [k, STATS[k]]);
let shown = {}; // artış/azalış animasyonu için ekrandaki son değerler
let lastMoves = null; // ekranda gösterilen son hamle
let effect = null; // oynayan kart animasyonu
let busy = false; // kart gidişi + sahne etkisi + yeni kart çekimi sırayla biter
let seqTimers = []; // sıralı hamle zamanlayıcıları
let playedFrom = null; // elden oynanan kartın başlangıç konumu
let incoming = []; // sıra sürerken gelen ve bekleyen durumlar
let handCards = []; // eldeki kartların kimlikleri; yalnızca yeni gelen kart çekilir
let stopSound = () => {}; // son hamlenin sesleri
let turnTimer;
let resultTimer;
let resultShown = false;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let toastTimer;

function schedule(fn, ms) {
  const id = setTimeout(() => {
    seqTimers = seqTimers.filter((t) => t !== id);
    fn();
  }, ms);
  seqTimers.push(id);
  return id;
}

function hideResult() {
  clearTimeout(resultTimer);
  resultShown = false;
  $('result').hidden = true;
}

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
  // Oda listesi online oyun kutusunda da, kendi odanda rakip beklerken de görünür
  if (screen === 'lobby') $('create').before($('rooms'));
  if (screen === 'waiting') $('waiting').querySelector('[data-leave]').before($('rooms'));
  $('rooms-title').hidden = screen !== 'waiting';
  watchRooms(screen === 'waiting');
  if (screen !== 'game') { $('menu').close(); hideResult(); }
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
      if (busy && (incoming.length || msg.game?.moves !== lastMoves)) incoming.push(msg);
      else applyState(msg);
    } else if (msg.t === 'rooms') renderRooms(msg.rooms);
    else if (msg.t === 'closed') {
      toLobby();
      toast(msg.message);
    } else if (msg.t === 'error') {
      play('yetersiz');
      sentMove = null; // reddedilen hamlenin yerine başkası oynanabilsin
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

// Sıralı hamle tamamlandı: bekleyen hamle varsa sıradakine geçilir, yoksa sıra açılır
function afterEffect() {
  busy = false;
  effect = null;
  if (incoming.length) {
    applyState(incoming.shift());
    return;
  }
  renderTurn();
  renderHand(false);
  renderResult();
  if (state?.game?.myTurn && !state.game.result) {
    turnTimer = setTimeout(() => play('sira'), 180);
  }
}

const canAct = () => state.game.myTurn && !busy;

function stopEffect() {
  stopSound();
  stopSound = () => {};
  clearTimeout(turnTimer);
  seqTimers.forEach(clearTimeout);
  seqTimers = [];
  busy = false;
  if (!effect) return;
  effect.timers?.forEach(clearTimeout);
  effect.stop();
  effect = null;
}

function toLobby() {
  session.clear();
  state = null;
  sentMove = null;
  playedFrom = null;
  cancelHold();
  shown = {};
  lastMoves = null;
  handCards = [];
  incoming = [];
  stopEffect();
  hideResult();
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
    who.textContent = state.name;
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
  $('no-rooms').hidden = items.length > 0;
  $('room-count').hidden = !others.length;
  $('room-count').textContent = others.length;
  if (!state && others.length) openOnline(true); // bekleyen varsa liste kendiliğinden açılır
  $('room-list').replaceChildren(...items);
}

function openOnline(open) {
  $('online-box').hidden = !open;
  $('online').setAttribute('aria-expanded', open);
}

// Yazı tek satırda kalsın: genişliği ölçülür, kutuya sığana kadar küçülür (style.css: .fit)
const ruler = document.createElement('canvas').getContext('2d');
function fit(el, weight = 700) {
  ruler.font = `${weight} 100px ${getComputedStyle(document.body).fontFamily}`;
  const width = Math.max(...el.textContent.split('\n').map((line) => ruler.measureText(line).width)) / 100;
  el.classList.add('fit');
  el.style.setProperty('--w', Math.max(1, width).toFixed(2));
}

function cardEl(key, tag = 'div') {
  const card = CARDS[key];
  const words = currentTheme().words ?? {};
  const [res, amount] = card.cost;
  const text = words.texts?.[key] ?? describe(card, words.stats);
  const el = document.createElement(tag);
  el.className = `card ${res}`;
  for (const [cls, content] of [['title', words.cards?.[key] ?? card.name], ['art', iconEl('card', key)], ['text', text]]) {
    const part = document.createElement('span');
    part.className = cls;
    part.append(content);
    if (cls === 'text' && text.includes('\n')) part.classList.add('lines');
    if (cls !== 'art') fit(part, cls === 'title' ? 800 : 600);
    el.append(part);
  }
  const cost = document.createElement('span');
  cost.className = 'cost';
  const need = document.createElement('span');
  need.textContent = `−${amount}`; // oynayınca gidecek miktar; yetmiyorsa markPoor 5/8 yazar
  cost.append(iconEl('stat', res), need);
  el.prepend(cost);
  if (tag === 'button') el.setAttribute('aria-label', `${words.cards?.[key] ?? card.name}: ${text}. Bedeli ${amount}`);
  return el;
}

function renderStats(id, stats) {
  const old = shown[id];
  const names = currentTheme().words?.stats ?? {};
  $(id).replaceChildren(...TOP_STATS.map(([key, s]) => {
    const name = names[key] ?? s.name;
    const diff = old ? stats[key] - old[key] : 0;
    const row = document.createElement('div');
    const producer = key in PRODUCTION;
    row.className = `${key} ${producer ? 'producer' : ''} ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}`;
    row.title = name;
    row.innerHTML = `<dt aria-label="${name}"></dt><dd>${stats[key]}</dd>`;
    if (producer) row.lastChild.append(iconEl('stat', PRODUCTION[key]));
    row.firstChild.prepend(iconEl('stat', key));
    return row;
  }));
  shown[id] = stats;
}

// ---- ASMR kart çekme: yeni kart kapalı desteden (#deck) nizami bir şekilde eldeki yerine kayar ----
function dealCard(slot, order, total) {
  if (calm.matches) return;
  const deck = $('deck');
  const from = deck.getBoundingClientRect();
  const to = slot.getBoundingClientRect();
  if (!from.width || !to.width) return;
  const x = from.left + from.width / 2 - (to.left + to.width / 2);
  const y = from.top + from.height / 2 - (to.top + to.height / 2);
  const sx = from.width / to.width;
  const sy = from.height / to.height;
  const delay = total > 1 ? order * 45 : 0;
  const card = slot.firstChild;
  card.animate([
    { transform: `translate(${x}px, ${y}px) scale(${sx}, ${sy})`, opacity: 0.72 },
    { transform: 'none', opacity: 1 },
  ], { duration: 320, delay, fill: 'backwards', easing: 'cubic-bezier(.22, 1, .36, 1)' });
  if (total === 1) {
    card.classList.add('fresh-draw');
    setTimeout(() => card.classList.remove('fresh-draw'), 950);
  }
  play('kart-koy', { at: delay + 140, gain: total > 1 ? 0.32 : 0.45, pan: (order % 4) / 4 - 0.35 });
}

const affordable = (key) => {
  const [res, amount] = CARDS[key].cost;
  return state.game.me.stats[res] >= amount;
};

// Yalnızca değişen kart yeniden kurulur; animateNew true ise yalnızca yeni eklenen kart desteden kayar.
function renderHand(animateNew = true) {
  const { me } = state.game;
  const ready = canAct();
  const hand = $('hand');
  cancelHold();
  hand.classList.toggle('waiting', !ready);
  const dealt = [];
  me.hand.forEach((c, i) => {
    const id = `${c.id}-${c.key}-${settings.theme}-${settings.hamamcan}`;
    let slot = hand.children[i];
    if (slot?.dataset.card !== id) {
      const fresh = document.createElement('div');
      fresh.className = 'slot';
      fresh.dataset.card = id;
      const el = cardEl(c.key, 'button');
      listenCard(el, c, i);
      fresh.append(el);
      if (slot) slot.replaceWith(fresh);
      else hand.append(fresh);
      if (animateNew && handCards[i] !== c.id) dealt.push(fresh);
    } else if (slot.style.visibility === 'hidden') {
      slot.style.visibility = '';
    }
  });
  handCards = me.hand.map((c) => c.id);
  markPoor();
  dealt.forEach((slot, order) => dealCard(slot, order, dealt.length));
}

// Kaynağın yetmediği kart, sıra kimde olursa olsun gri durur.
function markPoor() {
  const { hand, stats } = state.game.me;
  hand.forEach((c, i) => {
    const [res, amount] = CARDS[c.key].cost;
    const have = Math.min(stats[res], shown['my-stats']?.[res] ?? Infinity);
    const el = $('hand').children[i]?.firstChild;
    if (!el) return;
    el.classList.toggle('poor', have < amount);
    el.style.setProperty('--fill', `${Math.min(100, have / amount * 100)}%`);
    el.querySelector('.cost span').textContent = have < amount ? `${have}/${amount}` : `−${amount}`;
  });
}

function move(action, card, el, index) {
  const { game } = state;
  if (!canAct() || sentMove === game.moves) return;
  if (action === 'play' && !affordable(card.key)) return void play('yetersiz');
  if (ws.readyState === WebSocket.OPEN) sentMove = game.moves;
  if (el) {
    const r = el.getBoundingClientRect();
    playedFrom = { left: r.left, top: r.top, width: r.width, height: r.height, index };
  }
  play('kart-sec');
  send({ t: 'move', action, card: card.id });
}

// Dokununca oynanır, basılı tutunca atılır. Klavyede Enter oynar, Delete atar.
function listenCard(el, card, index) {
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
      move('discard', card, el, index);
    }, HOLD_MS);
    el.classList.add('holding');
    cancelHold = () => {
      clearTimeout(timer);
      el.classList.remove('holding');
      cancelHold = () => {};
    };
    el.onpointermove = (m) => { if (Math.hypot(m.clientX - clientX, m.clientY - clientY) > 14) cancelHold(); };
  };
  el.onpointerup = el.onpointerleave = el.onpointercancel = () => cancelHold();
  el.oncontextmenu = (e) => e.preventDefault();
  el.onclick = () => { if (!held) move('play', card, el, index); };
  el.onkeydown = (e) => { if (e.key === 'Delete' && !e.repeat) move('discard', card, el, index); };
}

function renderTurn() {
  const { game, foe } = state;
  const ended = !!(game.result && !busy);
  const mine = busy ? game.last.mine : game.myTurn;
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

function updatePileDepth(moves) {
  const depth = Math.min(3, Math.max(0, (moves ?? 0) - 1));
  if (depth) $('last').dataset.depth = String(depth);
  else delete $('last').dataset.depth;
}

function renderLastCard(last, moves, animate, fromRect) {
  if (!last) {
    $('last').replaceChildren();
    delete $('last').dataset.depth;
    return;
  }
  updatePileDepth(moves);
  const el = cardEl(last.key);
  el.classList.toggle('discarded', last.action === 'discard');
  const box = document.createElement('div');
  box.className = last.mine ? 'mine' : '';
  box.append(el);
  if (last.action === 'discard') {
    const label = document.createElement('div');
    label.textContent = 'Atıldı';
    label.className = 'who';
    box.append(label);
  }
  $('last').replaceChildren(box);
  if (animate) glideToLast(el, last.mine, fromRect);
}

function render() {
  const { game, foe, name } = state;
  if (!game) {
    show('waiting');
    renderRooms(lastRooms);
    return;
  }
  show('game');
  if (game.moves < lastMoves) { // yeni oyun başladı
    stopEffect();
    shown = {};
    lastMoves = null;
    handCards = [];
    playedFrom = null;
  }
  for (const [id, text] of [['my-name', name], ['foe-name', foe.name]]) {
    const inner = document.createElement('span');
    inner.textContent = text;
    fit(inner);
    $(id).replaceChildren(inner);
  }

  const newMove = lastMoves !== null && game.moves === lastMoves + 1;
  const before = { me: shown['my-stats'], foe: shown['foe-stats'] };
  const animateChars = settings.anim && !calm.matches;

  if (game.moves !== lastMoves) stopEffect();
  lastMoves = game.moves;

  if (newMove) {
    // 1. Aşama (ASMR): Kart elden (veya rakipten) sağdaki desteye nizami bir şekilde kayar
    busy = true;
    const fromRect = game.last.mine ? playedFrom : null;
    playedFrom = null;
    if (game.last.mine && fromRect != null) {
      const slot = $('hand').children[fromRect.index];
      if (slot) slot.style.visibility = 'hidden';
    }
    $('hand').classList.add('waiting');
    renderTurn();
    renderLastCard(game.last, game.moves, true, fromRect);

    // 2. Aşama: Kart yerine oturunca sahne / kule tepkisi sakin ve tek odaklı çalışır
    const settleMs = calm.matches ? 0 : 360;
    const finishBeat = () => {
      effect = null;
      // 3. Aşama: Hamle bitince yalnızca yeni gelen 1 kart soldaki kapalı desteden ele kayar
      if (game.last.mine) {
        renderHand(true);
        schedule(afterEffect, calm.matches ? 0 : 380);
      } else {
        renderHand(false);
        schedule(afterEffect, calm.matches ? 0 : 180);
      }
    };
    schedule(() => {
      soundMove(game, before, !animateChars);
      if (game.last.action === 'play' && animateChars) {
        effect = playEffect(view, themedCard(CARDS[game.last.key], game.last.key, currentTheme()), game.last.mine, before);
        schedule(renderBoard, effect.impact);
        schedule(finishBeat, effect.end + 180);
      } else {
        renderBoard();
        schedule(finishBeat, calm.matches ? 0 : 300);
      }
    }, settleMs);
  } else {
    renderLastCard(game.last, game.moves, false, null);
    renderBoard();
    renderTurn();
    renderHand(true);
    if (!localStorage.getItem('hint')) {
      localStorage.setItem('hint', '1');
      toast('Karta dokun: oyna. Basılı tut: at.', 6000);
    }
    renderResult();
  }
}

// ASMR kart bırakma: seçilen kart dönmeden, düz ve yumuşak bir hatla sağdaki desteye oturur
function glideToLast(el, mine, fromRect) {
  if (calm.matches) return;
  const to = el.getBoundingClientRect();
  if (!to.width) return;
  let x;
  let y;
  let sx = 0.86;
  let sy = 0.86;
  if (fromRect && fromRect.width) {
    x = fromRect.left + fromRect.width / 2 - (to.left + to.width / 2);
    y = fromRect.top + fromRect.height / 2 - (to.top + to.height / 2);
    sx = fromRect.width / to.width;
    sy = fromRect.height / to.height;
  } else {
    const anchor = $(mine ? 'my-name' : 'foe-name').getBoundingClientRect();
    x = anchor.left + anchor.width / 2 - (to.left + to.width / 2);
    y = anchor.bottom - (to.top + to.height / 2);
  }
  el.animate([
    { transform: `translate(${x}px, ${y}px) scale(${sx}, ${sy})`, opacity: 0.85 },
    { transform: 'scale(1.03)', opacity: 1, offset: 0.82 },
    { transform: 'none', opacity: 1 },
  ], { duration: 340, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  play('kart-koy', { at: 240, gain: 0.45, pan: 0.1 });
}

function soundMove({ last, me, foe }, before, still = calm.matches) {
  if (last.action === 'discard') stopSound = play('kart-at', { pan: last.mine ? -0.3 : 0.3 });
  else {
    const [was, is] = last.mine ? [before.foe, foe.stats] : [before.me, me.stats];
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
  const bar = $('result');
  if (!game.result) return hideResult();
  const active = currentTheme();
  const castleWord = active.words?.stats?.castle ?? STATS.castle.name;
  bar.className = `result-bar ${game.result}`;
  bar.querySelector('h2').textContent = game.result === 'win' ? 'Kazandın!' : 'Kaybettin';
  $('score').textContent = state.rematch ? 'Rakibin cevabı bekleniyor…' : foe.rematch ? `${foe.name} tekrar oynamak istiyor.` : `${castleWord}: sen ${game.me.stats.castle}, ${foe.name} ${game.foe.stats.castle}`;
  $('rematch').disabled = state.rematch;
  if (!resultShown) {
    resultShown = true;
    const delay = !settings.anim || calm.matches ? 1100 : 800;
    if (game.result === 'lose' && active.sounds?.lose) play(active.sounds.lose, { at: 150 });
    const stops = [stopSound, playResult(game.result === 'win', !settings.anim || calm.matches ? 900 : 0)];
    stopSound = () => stops.forEach((stop) => stop());
    clearTimeout(resultTimer);
    resultTimer = setTimeout(() => {
      if (!state?.game?.result) return;
      $('menu').close();
      bar.hidden = false;
    }, delay);
  }
}

const currentTheme = () => resolveTheme(settings.theme, settings.hamamcan);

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

const nickname = `Böcek ${1 + Math.floor(Math.random() * 99)}`; // ad yazmayan oyuncunun adı
function enter(msg) {
  const request = { ...msg, name: $('name').value.trim() || nickname };
  if (ws.readyState === WebSocket.OPEN) return send(request);
  // Uyuyan sunucunun açılması birkaç saniye sürebilir; son istek bağlanınca gönderilir
  queued = request;
  toast('Sunucuya bağlanıyor, hazır olunca başlayacak…', 60_000);
}

$('solo').onclick = () => enter({ t: 'solo' });
$('create').onclick = () => enter({ t: 'create', listed: true });
$('online').onclick = () => openOnline($('online-box').hidden);
$('name').placeholder = nickname;
$('name').oninput = () => localStorage.setItem('name', $('name').value.trim());
$('name').onkeydown = (e) => { if (e.key === 'Enter') $('menu').close(); };
$('share').onclick = async () => {
  const url = `${location.origin}${location.pathname}?oda=${state.code}`;
  try {
    if (navigator.share) await navigator.share({ title: 'Kule Yarışı', text: 'Gel kapışalım!', url });
    else { await navigator.clipboard.writeText(url); toast('Davet linki kopyalandı.'); }
  } catch (err) {
    if (err.name !== 'AbortError') toast(url);
  }
};
// Aynı pencere girişte ad ve ses, oyunda tema ve çıkış da gösterir
for (const id of ['settings', 'pause']) {
  $(id).onclick = () => {
    $('menu').className = id === 'pause' ? 'playing-menu' : 'lobby-menu';
    $('continue').textContent = id === 'pause' ? 'Devam et' : 'Tamam';
    $('menu').showModal();
  };
}
$('continue').onclick = () => $('menu').close();
$('menu').onclick = (e) => { if (e.target === $('menu')) $('menu').close(); };
$('rematch').onclick = () => send({ t: 'rematch' });
for (const el of document.querySelectorAll('[data-leave]')) {
  el.onclick = () => {
    if (state?.game && !state.game.result && !confirm('Oyundan ayrılırsan oyun biter. Ayrılıyor musun?')) return;
    send({ t: 'leave' });
    toLobby();
    history.replaceState(null, '', location.pathname);
  };
}

for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => setView(b.dataset.view);

// ---- Tema seçici ve Hamamcan versiyonu: giriş ekranında ve menüde aynı ----
function markTheme() {
  for (const b of document.querySelectorAll('[data-theme-id]')) {
    const on = b.dataset.themeId === settings.theme;
    b.setAttribute('aria-pressed', on);
    fit(b.lastChild); // yazı tipi temayla değişir
  }
}
function syncHamamcanUI() {
  const active = currentTheme();
  $('hamamcan-lobby').checked = active.isHamamcan;
  $('hamamcan-menu').checked = active.isHamamcan;
  $('hamamcan-hint').textContent = settings.theme === 'hamamcan3d'
    ? 'Hamamcan+ aktif — kapatınca klasik temaya geçer'
    : active.isHamamcan
      ? `${THEMES[settings.theme].name} teması özgün Hamamcan sürümünde`
      : 'Diğer temaları özgün Hamamcan çizimlerine çevirir';
  for (const b of document.querySelectorAll('[data-theme-id]')) {
    const id = b.dataset.themeId;
    const key = id !== 'hamamcan3d' && active.isHamamcan ? 'soldiers' : 'castle';
    const next = iconEl('stat', key, id, id === 'hamamcan3d' || active.isHamamcan);
    if (b.firstChild.src !== next.src) b.firstChild.replaceWith(next);
  }
}
for (const list of document.querySelectorAll('.themes')) {
  list.append(...Object.entries(THEMES).map(([id, theme]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.themeId = id;
    if (theme.css.mine) b.style.setProperty('--tile-accent', theme.css.mine);
    const label = document.createElement('span');
    label.textContent = theme.name;
    b.append(iconEl('stat', 'castle', id, id === 'hamamcan3d'), label);
    b.onclick = () => setTheme(id);
    return b;
  }));
}
async function applyVisuals() {
  applyTheme(settings.theme, settings.hamamcan);
  markTheme();
  syncHamamcanUI();
  await setView(settings.view, false);
  if (!state?.game) return;
  $('last').replaceChildren(); // render() yeni simgelerle tekrar çizer
  render();
}
async function setTheme(id) {
  saveSetting('theme', id);
  if (id === 'hamamcan3d') saveSetting('hamamcan', true);
  else saveSetting('classicTheme', id);
  await applyVisuals();
}
async function setHamamcan(on) {
  saveSetting('hamamcan', on);
  if (!on && settings.theme === 'hamamcan3d') saveSetting('theme', settings.classicTheme || 'sovalye');
  await applyVisuals();
}
$('hamamcan-lobby').onchange = (e) => setHamamcan(e.target.checked);
$('hamamcan-menu').onchange = (e) => setHamamcan(e.target.checked);

// ---- Ses ----
function applyVolume() {
  setVolume({ effects: settings.effectsVolume / 100, music: settings.musicVolume / 100, muted: settings.muted });
  $('mute').setAttribute('aria-pressed', settings.muted);
  $('anim-toggle').checked = settings.anim;
  for (const kind of ['effects', 'music']) {
    const slider = $(`${kind}-volume`);
    const value = settings[`${kind}Volume`];
    slider.value = value;
    slider.nextElementSibling.value = settings.muted || !value ? 'kapalı' : value;
    slider.setAttribute('aria-valuetext', slider.nextElementSibling.value);
  }
}
$('mute').onclick = () => { saveSetting('muted', !settings.muted); applyVolume(); };
function applyTitles() {
  $('titles-toggle').checked = settings.titles;
  document.body.classList.toggle('no-titles', !settings.titles);
}
$('titles-toggle').onchange = () => { saveSetting('titles', $('titles-toggle').checked); applyTitles(); };
applyTitles();
$('anim-toggle').onchange = () => {
  saveSetting('anim', $('anim-toggle').checked);
  if (!settings.anim && effect) {
    stopEffect();
    if (state?.game) { renderBoard(); afterEffect(); }
  }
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
applyVolume();
// Yakalama aşamasında dinlenir: tıklanan düğme o anda ekrandan silinebilir
document.addEventListener('click', (e) => { if (e.target.closest('button') && !e.target.closest('#hand')) play('tik'); }, true);

// 3B sahne kartların arkasına taşmasın
new ResizeObserver(() => document.body.style.setProperty('--hand', `${Math.max(0, $('hand').offsetHeight - 24)}px`)).observe($('hand'));

$('name').value = localStorage.getItem('name') ?? '';
if (!session.get()) show('lobby');
const wanted = settings.view;
applyTheme(settings.theme, settings.hamamcan);
markTheme();
syncHamamcanUI();
await setView('2d', false);
if (!SERVER && location.hostname.endsWith('.github.io')) {
  $('solo').disabled = true;
  $('online').disabled = true;
  $('no-server').hidden = false;
} else {
  connect();
  // Davet linkiyle gelen, doğrudan arkadaşının karşısına oturur
  const invite = new URLSearchParams(location.search).get('oda');
  if (invite) history.replaceState(null, '', location.pathname);
  if (invite && !session.get()) enter({ t: 'join', code: invite });
}
if (wanted === '3d') setView('3d'); // yüklenirken oyun 2B olarak başlar
