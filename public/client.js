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
let effect = null; // oynayan kart animasyonu; bitene kadar kimse yeni kart oynayamaz
let incoming = []; // animasyon sürerken gelen ve sırasını bekleyen durumlar
let handCards = []; // eldeki kartların kimlikleri; yalnızca yeni gelen kart dağıtılır
let stopSound = () => {}; // son hamlenin sesleri
let turnTimer;
let resultTimer;
let resultShown = false;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let toastTimer;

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
      if (effect && (incoming.length || msg.game?.moves !== lastMoves)) incoming.push(msg);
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

// Animasyon bitti: sıradaki hamle gösterilir, yoksa kartlar açılır
function afterEffect() {
  effect = null;
  payIncome(true);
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
  handCards = [];
  due = null;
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
    const producer = key in PRODUCTION; // her tur altındaki kaynağa bu kadar ekler
    row.className = `${key} ${producer ? 'producer' : ''} ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}`;
    row.title = name;
    row.innerHTML = `<dt aria-label="${name}"><span>${name}</span></dt><dd>${stats[key]}</dd>`;
    if (producer) row.lastChild.append(iconEl('stat', PRODUCTION[key])); // "2 tuğla": her tur yukarıdaki sayıya eklenir
    row.firstChild.prepend(iconEl('stat', key));
    return row;
  }));
  shown[id] = stats;
}

// ---- Kartın etkisi +5 / −4 diye değerin yanından ve yapıların üstünden yükselir ----
// Kartın kendi bedeli ve sıra başındaki gelir kartın etkisi değildir, hesaptan çıkarılır.
function cardGains({ last, me, foe, result }, before) {
  const [res, cost] = CARDS[last.key].cost;
  const income = Object.fromEntries(Object.entries(PRODUCTION).map(([who, what]) => [what, who]));
  return [['me', before.me, me.stats, last.mine], ['foe', before.foe, foe.stats, !last.mine]].flatMap(([side, was, is, owner]) =>
    Object.keys(STATS).map((key) => {
      let delta = is[key] - was[key];
      if (owner && key === res) delta += cost;
      if (!owner && !result && income[key]) delta -= is[income[key]];
      return { side, key, delta };
    }).filter((g) => g.delta));
}

// Kartın bedeli, kart atılır atılmaz kaynağın yanında −8 diye görünür
function payCost({ last }, before) {
  const side = last.mine ? 'me' : 'foe';
  const [res, amount] = CARDS[last.key].cost;
  renderStats(last.mine ? 'my-stats' : 'foe-stats', { ...before[side], [res]: before[side][res] - amount });
  markPoor();
  showGains([{ side, key: res, delta: -amount, spend: true }]);
}

function showGains(gains) {
  $('floats').replaceChildren();
  const count = {};
  for (const { side, key, delta, spend } of gains) {
    const el = document.createElement('b');
    el.textContent = `${delta > 0 ? '+' : '−'}${Math.abs(delta)}`;
    el.className = spend ? 'spend' : delta > 0 ? 'plus' : 'minus';
    if (spend) el.style.background = `var(--${key})`; // kaynağın kendi rengi
    const tall = key === 'castle' || key === 'fence';
    let spot;
    if (tall) {
      spot = key === 'castle' ? view.castlePoint(side) : view.fencePoint(side);
      el.classList.add('big');
    } else {
      const box = $(`${side === 'me' ? 'my' : 'foe'}-stats`).querySelector(`.${key}`).getBoundingClientRect();
      spot = { x: side === 'me' ? box.right + 20 : box.left - 20, y: box.top + box.height / 2 };
    }
    el.style.left = `${Math.max(24, Math.min(innerWidth - 24, spot.x))}px`;
    el.style.top = `${Math.max(70, spot.y)}px`;
    $('floats').append(el);
    const wait = (count[side] = (count[side] ?? -1) + 1) * 40;
    const rise = calm.matches ? 0 : tall ? -46 : -14;
    el.animate([
      { opacity: 0, transform: 'translate(-50%, -50%) scale(.4)' },
      { opacity: 1, transform: 'translate(-50%, -50%) scale(1.25)', offset: 0.12 },
      { opacity: 1, transform: `translate(-50%, calc(-50% + ${rise * 0.4}px)) scale(1)`, offset: 0.7 },
      { opacity: 0, transform: `translate(-50%, calc(-50% + ${rise}px)) scale(1)` },
    ], { duration: 1900, delay: wait, fill: 'both', easing: 'ease-out' }).onfinish = () => el.remove();
  }
}

// ---- Sıra başı geliri: üreticinin yanındaki 2 tuğla, tek tek üstteki sayıya uçar ----
let due = null; // henüz gösterilmeyen gelir: { side, stats }
let dueTimer;
const beforeIncome = ({ stats }) => ({ ...stats, ...Object.fromEntries(Object.entries(PRODUCTION).map(([who, what]) => [what, stats[what] - stats[who]])) });
function payIncome(fly) {
  clearTimeout(dueTimer);
  if (!due) return;
  const { side, stats } = due;
  due = null;
  const id = side === 'me' ? 'my-stats' : 'foe-stats';
  shown[id] = stats; // satırlar kart etkisi gibi yanıp sönmesin
  renderStats(id, stats);
  markPoor();
  if (!fly || calm.matches) return;
  Object.entries(PRODUCTION).forEach(([who, what], i) => {
    const [from, to] = [who, what].map((key) => $(id).querySelector(`.${key} dd`));
    const [a, b] = [from, to].map((el) => el.getBoundingClientRect());
    const dx = b.left + b.width / 2 - a.right + 8;
    const dy = b.top + b.height / 2 - a.top - a.height / 2;
    const out = side === 'me' ? 30 : -30; // panelin dışına doğru bir yay çizer
    const count = Math.min(stats[who], 5);
    const timing = { duration: 800, fill: 'both', easing: 'ease-in-out' };
    let shownValue = stats[what] - stats[who];
    to.textContent = shownValue;
    from.previousSibling.firstChild.animate([{ transform: 'none' }, { transform: 'translateY(-4px) scale(1.5)', offset: 0.3 }, { transform: 'none' }], { ...timing, delay: i * 160 });
    for (let n = 0; n < count; n++) {
      const coin = iconEl('stat', what);
      coin.classList.add('income');
      coin.style.left = `${a.right - 8}px`;
      coin.style.top = `${a.top + a.height / 2}px`;
      $('floats').append(coin);
      const delay = i * 160 + n * 130;
      coin.animate([
        { transform: 'translate(-50%, -50%) scale(.8)' },
        { transform: `translate(calc(-50% + ${out}px), calc(-50% + ${dy * 0.3}px)) scale(1.8)`, offset: 0.45 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.7)` },
      ], { ...timing, delay });
      setTimeout(() => {
        coin.remove();
        shownValue = n === count - 1 ? stats[what] : shownValue + 1;
        to.textContent = shownValue;
        to.parentElement.classList.add('up');
      }, timing.duration + delay);
    }
  });
}

// ---- Kart dağıtma: kartlar ortadaki desteden döne döne ele gelir ----
function dealCard(slot, order, total) {
  if (calm.matches) return;
  const from = $('field').getBoundingClientRect();
  const to = slot.getBoundingClientRect();
  const x = from.left + from.width / 2 - (to.left + to.width / 2);
  const y = from.top + from.height * 0.45 - (to.top + to.height / 2);
  const delay = order * 90;
  slot.firstChild.animate([
    { transform: `translate(${x}px, ${y}px) rotate(${order % 2 ? 250 : -250}deg) scale(.3)`, opacity: 0 },
    { transform: `translate(${x * 0.9}px, ${y * 0.9}px) rotate(${order % 2 ? 200 : -200}deg) scale(.4)`, opacity: 1, offset: 0.12 },
    { transform: 'none', opacity: 1 },
  ], { duration: 480, delay, fill: 'backwards', easing: 'cubic-bezier(.2,.7,.3,1)' });
  if (total > 1) play('kart-koy', { at: delay + 260, gain: 0.5, pan: (order % 4) / 4 - 0.4 });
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
  const dealt = []; // ele yeni gelen kartlar
  me.hand.forEach((c, i) => {
    const id = `${c.id}-${c.key}-${settings.theme}-${settings.hamamcan}`;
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
      if (handCards[i] !== c.id) dealt.push(fresh);
    }
  });
  handCards = me.hand.map((c) => c.id);
  markPoor();
  dealt.forEach((slot, order) => dealCard(slot, order, dealt.length));
}

// Kaynağın yetmediği kart, sıra kimde olursa olsun gri durur. Animasyon sürerken ekrandaki
// sayılar geriden gelir; kart ancak hem ekrandaki hem gerçek kaynak yetiyorsa açık görünür.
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
  payIncome(false);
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
  }
  for (const [id, text] of [['my-name', name], ['foe-name', foe.name]]) {
    const inner = document.createElement('span');
    inner.textContent = text;
    fit(inner);
    $(id).replaceChildren(inner);
  }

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
  if (newMove && !game.result) due = game.myTurn ? { side: 'me', stats: game.me.stats } : { side: 'foe', stats: game.foe.stats };
  const gains = newMove && game.last.action === 'play' ? cardGains(game, before) : [];
  if (newMove) soundMove(game, before, !animateChars);
  if (newMove && game.last.action === 'play' && animateChars) {
    effect = playEffect(view, themedCard(CARDS[game.last.key], game.last.key, currentTheme()), game.last.mine, before);
    payCost(game, before);
    // Sayılar darbe indiğinde, sonuç penceresi animasyon bitince görünür
    effect.timers = [
      setTimeout(() => { renderBoard(); showGains(gains); }, effect.impact),
      setTimeout(afterEffect, effect.end + 300),
    ];
  } else if (game.moves !== lastMoves) {
    renderBoard();
    showGains(gains);
    dueTimer = setTimeout(() => payIncome(true), 400);
  }
  if (game.moves !== lastMoves && game.myTurn) {
    turnTimer = setTimeout(() => play('sira'), effect ? effect.end + 300 : game.last ? 700 : 1500);
  }
  lastMoves = game.moves;
  renderTurn();
  renderHand();
  if (!localStorage.getItem('hint')) {
    localStorage.setItem('hint', '1');
    toast('Karta dokun: oyna. Basılı tut: at.', 6000);
  }
  if (!effect) renderResult();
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
  renderStats('my-stats', due?.side === 'me' ? beforeIncome(due) : me.stats);
  renderStats('foe-stats', due?.side === 'foe' ? beforeIncome(due) : foe.stats);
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
    if (navigator.share) await navigator.share({ title: 'Hamamcan Tower', text: 'Gel kapışalım!', url });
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
      ? `${THEMES[settings.theme].name} teması Hamamcan sürümünde`
      : 'Seçili temayı Hamamcan dünyasına çevirir';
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
