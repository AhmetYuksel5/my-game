// Tarayıcı tarafı: ekranı çizer ve hamleleri sunucuya yollar. Kuralları sunucu uygular.
import { CARDS, STATS, describe } from './cards.js';
import { createScene } from './scene.js';

const $ = (id) => document.getElementById(id);
const drawScene = createScene($('scene'));
// Sekme başına oturum: aynı bilgisayarda iki sekmeyle deneme yapılabilir
const session = {
  get: () => JSON.parse(sessionStorage.getItem('session') ?? 'null'),
  set: (v) => sessionStorage.setItem('session', JSON.stringify(v)),
  clear: () => sessionStorage.removeItem('session'),
};

let ws;
let state = null;
let selected = null;
let retry = 0;
let shown = {}; // artış/azalış animasyonu için ekrandaki son değerler
let lastMoves = 0;
let toastTimer;

function toast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3500);
}

function show(screen) {
  for (const id of ['lobby', 'waiting', 'game']) $(id).hidden = id !== screen;
  if (screen !== 'game') $('result').close();
}

function send(msg) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  else toast('Bağlantı kuruluyor, birazdan tekrar dene.');
}

function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onopen = () => {
    retry = 0;
    const s = session.get();
    if (s) send({ t: 'resume', ...s });
  };
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.t === 'state') {
      state = msg;
      session.set({ code: msg.code, token: msg.token });
      render();
    } else if (msg.t === 'closed') {
      toLobby();
      toast(msg.message);
    } else if (msg.t === 'error') toast(msg.message);
  };
  ws.onclose = (e) => {
    if (e.code === 4000) return toast('Oyun başka bir sekmede açıldı.');
    if (state) $('status').textContent = 'Yeniden bağlanıyor…';
    setTimeout(connect, Math.min(8000, 500 * 2 ** retry++));
  };
}

function toLobby() {
  session.clear();
  state = null;
  selected = null;
  shown = {};
  lastMoves = 0;
  show('lobby');
}

function cardEl(key, tag = 'div') {
  const card = CARDS[key];
  const [res, amount] = card.cost;
  const el = document.createElement(tag);
  el.className = `card ${res}`;
  for (const [cls, text] of [['title', card.name], ['art', card.icon], ['text', describe(card)]]) {
    const part = document.createElement('span');
    part.className = cls;
    part.textContent = text;
    el.append(part);
  }
  const cost = document.createElement('span');
  cost.className = 'cost';
  cost.innerHTML = `<span>${STATS[res].icon}</span><span>${amount}</span>`;
  el.prepend(cost);
  return el;
}

function renderStats(id, stats) {
  const old = shown[id];
  $(id).innerHTML = Object.entries(STATS).map(([key, s]) => {
    const diff = old ? stats[key] - old[key] : 0;
    return `<div class="${key} ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}" title="${s.name}"><dt aria-label="${s.name}">${s.icon}<span>${s.name}</span></dt><dd>${stats[key]}</dd></div>`;
  }).join('');
  shown[id] = stats;
}

const affordable = (key) => {
  const [res, amount] = CARDS[key].cost;
  return state.game.me.stats[res] >= amount;
};

function renderHand() {
  const { me, myTurn } = state.game;
  if (!me.hand.some((c) => c.id === selected)) selected = null;
  $('hand').classList.toggle('waiting', !myTurn);
  $('hand').replaceChildren(...me.hand.map((c) => {
    const el = cardEl(c.key, 'button');
    el.classList.toggle('poor', !affordable(c.key));
    el.classList.toggle('selected', c.id === selected);
    el.setAttribute('aria-pressed', c.id === selected);
    el.onclick = () => { selected = c.id === selected ? null : c.id; renderHand(); };
    return el;
  }));
  const card = me.hand.find((c) => c.id === selected);
  $('play').disabled = !myTurn || !card || !affordable(card.key);
  $('discard').disabled = !myTurn || !card;
}

function render() {
  const { game, foe, name } = state;
  if (!game) {
    $('room-code').textContent = state.code;
    return show('waiting');
  }
  show('game');
  if (game.moves < lastMoves) shown = {}; // yeni oyun başladı
  $('my-name').textContent = name;
  $('foe-name').textContent = foe.name;
  $('my-name').classList.toggle('active', game.myTurn);
  $('foe-name').classList.toggle('active', !game.myTurn && !game.result);
  $('status').textContent = !foe.online ? 'Rakibin bağlantısı koptu' : game.result ? 'Oyun bitti' : game.myTurn ? 'Sıra sende' : 'Rakip düşünüyor';
  renderStats('my-stats', game.me.stats);
  renderStats('foe-stats', game.foe.stats);
  drawScene(game.me.stats, game.foe.stats);
  renderHand();

  if (!game.last) $('last').replaceChildren();
  else if (game.moves !== lastMoves || !$('last').children.length) {
    const el = cardEl(game.last.key);
    el.classList.toggle('discarded', game.last.action === 'discard');
    const label = document.createElement('div');
    const verb = game.last.action === 'discard' ? 'attı' : 'oynadı';
    label.textContent = game.last.mine ? `Sen ${verb}n` : `${foe.name} ${verb}`;
    $('last').replaceChildren(el, label);
  }
  lastMoves = game.moves;

  const dialog = $('result');
  if (!game.result) return dialog.close();
  dialog.querySelector('h2').textContent = game.result === 'win' ? 'Kazandın!' : 'Kaybettin';
  dialog.querySelector('p').textContent = state.rematch ? 'Rakibin cevabı bekleniyor…' : foe.rematch ? `${foe.name} tekrar oynamak istiyor.` : `Kale: sen ${game.me.stats.castle}, ${foe.name} ${game.foe.stats.castle}`;
  $('rematch').disabled = state.rematch;
  if (!dialog.open) dialog.showModal();
}

function enter(msg) {
  if (!$('name').reportValidity()) return;
  localStorage.setItem('name', $('name').value);
  send({ ...msg, name: $('name').value });
}

$('create').onclick = () => enter({ t: 'create' });
$('lobby-form').onsubmit = (e) => {
  e.preventDefault();
  if ($('code').value.trim().length !== 5) return toast('5 haneli oda kodunu yaz.');
  enter({ t: 'join', code: $('code').value });
};
$('share').onclick = async () => {
  const url = `${location.origin}/?oda=${state.code}`;
  try {
    if (navigator.share) await navigator.share({ title: 'Kale Kapışması', text: 'Gel kapışalım!', url });
    else { await navigator.clipboard.writeText(url); toast('Davet linki kopyalandı.'); }
  } catch (err) {
    if (err.name !== 'AbortError') toast(url);
  }
};
for (const action of ['play', 'discard']) {
  $(action).onclick = () => send({ t: 'move', action, card: selected });
}
$('rematch').onclick = () => send({ t: 'rematch' });
$('result').oncancel = (e) => e.preventDefault();
for (const el of document.querySelectorAll('[data-leave]')) {
  el.onclick = () => {
    if (state?.game && !state.game.result && !confirm('Oyundan ayrılırsan oyun biter. Ayrılıyor musun?')) return;
    send({ t: 'leave' });
    toLobby();
    history.replaceState(null, '', '/');
  };
}

$('name').value = localStorage.getItem('name') ?? '';
$('code').value = new URLSearchParams(location.search).get('oda') ?? '';
if (!session.get()) show('lobby');
connect();
