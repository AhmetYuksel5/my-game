// Kare Kare: ekran. Dersler ve tekrar düzeni course.js içindedir.
import { Chessground } from './vendor/chessground.min.js';
import { Chess } from './vendor/chess.js';
import { COURSES, LINES, SQUARES, MAX, dayOf, dueLines, grade, nextNew, passStage, pickSquare } from './course.js';

const app = document.getElementById('app');
const PIECE = { p: 'Piyon', n: 'At', b: 'Fil', r: 'Kale', q: 'Vezir', k: 'Şah' };
const FIG = { N: '♞', B: '♝', R: '♜', Q: '♛', K: '♚' };
const figure = (san) => san.replace(/[NBRQK]/g, (c) => FIG[c]);
const other = (c) => (c === 'white' ? 'black' : 'white');

// ---- Kayıt: yalnızca bu tarayıcıda durur ----
const KEY = 'kare-kare';
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } })();
const S = { hold: 1300, labels: 'edge', voice: false, lines: {}, squares: {}, day: {}, best: {}, ...saved };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* gizli sekme: kayıtsız sürer */ } };
const today = () => {
  const n = dayOf();
  if (S.day.n !== n) S.day = { n };
  return S.day;
};

// ---- Küçük yardımcılar ----
function el(tag, props = {}, ...kids) {
  const { cls, on, ...rest } = props;
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (on) e.addEventListener('click', on);
  for (const [k, v] of Object.entries(rest)) if (v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v);
  e.append(...kids.filter((k) => k != null));
  return e;
}
const btn = (text, on, props = {}) => el('button', { type: 'button', on, ...props }, text);
let timers = [];
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
const stopTimers = () => { timers.forEach(clearTimeout); timers = []; };

function say(text) {
  if (!S.voice || !window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'tr-TR';
  u.voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith('tr')) ?? null;
  speechSynthesis.speak(u);
}
const spoken = (sq) => `${sq[0]} ${sq[1]}`;

// ---- Tahta ve ortadaki büyük yazı ----
function makeBoard(config, labels = S.labels) {
  const wrap = el('div');
  const big = el('b'), small = el('span');
  const call = el('div', { cls: 'call', 'aria-live': 'polite' }, big, small);
  const box = el('div', { cls: `boardbox ${labels}` }, wrap, call);
  let hide;
  const show = (text, sub = '', { ms = S.hold, cls = '' } = {}) => {
    clearTimeout(hide);
    call.className = 'call';
    void call.offsetWidth; // aynı yazı üst üste gelince de canlansın
    big.textContent = text; small.textContent = sub;
    call.className = `call on ${cls}`;
    if (ms) hide = setTimeout(() => call.classList.remove('on', 'wait'), ms);
  };
  // chessground ölçüsünü ekrandaki yerinden alır, o yüzden sayfaya eklendikten sonra kurulur
  const start = () => Chessground(wrap, {
    animation: { duration: 220 }, drawable: { enabled: false }, premovable: { enabled: false },
    coordinates: labels !== 'none', coordinatesOnSquares: labels === 'all', ranksPosition: 'left', ...config,
  });
  return { box, wrap, show, clear: () => { clearTimeout(hide); call.classList.remove('on', 'wait'); }, start };
}
const announce = (board, m, opt) => {
  const castle = m.san.startsWith('O-O');
  board.show(m.to, castle ? `Rok: şah ${m.from} → ${m.to}` : `${PIECE[m.piece]} ${m.from} → ${m.to}`, opt);
  say(castle ? 'rok' : `${m.piece === 'p' ? '' : PIECE[m.piece]} ${spoken(m.to)}`);
};
function dests(chess) {
  const d = new Map();
  for (const m of chess.moves({ verbose: true })) d.set(m.from, [...(d.get(m.from) ?? []), m.to]);
  return d;
}
const turn = (chess) => (chess.turn() === 'w' ? 'white' : 'black');
function sync(ground, chess, color) {
  const last = chess.history({ verbose: true }).at(-1);
  ground.set({
    fen: chess.fen(), turnColor: turn(chess), check: chess.inCheck(), lastMove: last ? [last.from, last.to] : undefined,
    movable: { free: false, color, dests: color ? dests(chess) : new Map() },
  });
}
function moveList(sans, now) {
  const list = el('div', { cls: 'moves', 'aria-label': 'Hamleler' });
  sans.forEach((san, i) => list.append(el('span', { cls: i === now ? 'now' : '' }, `${i % 2 ? '' : `${i / 2 + 1}. `}${figure(san)}`)));
  requestAnimationFrame(() => { const n = list.querySelector('.now'); if (n) list.scrollTop = n.offsetTop - list.offsetTop - 30; });
  return list;
}

// ---- Ana sayfa ----
const STAGES = ['İzle', 'Koordinatla', 'Ezberden'];
function status(l) {
  const p = S.lines[l.id];
  if (!p) return 'Başlanmadı';
  if (!p.box) return `Sıradaki: ${STAGES[p.stage]}`;
  const d = p.due - today().n;
  return d <= 0 ? 'Bugün tekrar et' : d === 1 ? 'Tekrar yarın' : `Tekrar ${d} gün sonra`;
}
const dots = (n) => el('span', { cls: 'dots', role: 'img', 'aria-label': `3 aşamadan ${n} tamam` }, ...[1, 2, 3].map((i) => el('i', { cls: i <= n ? 'on' : '' })));

function home() {
  const day = today(), due = dueLines(S.lines, day.n), fresh = nextNew(S.lines);
  const steps = [
    { t: 'Koordinat, 1 dakika', s: 'Adı yazan kareye dokun', done: day.coord, go: '#/koordinat' },
    { t: 'Eski hatları tekrarla', s: due.length ? due.map((l) => l.name).join(', ') : 'Bugün tekrar yok', done: !due.length, go: due[0] && `#/acilis/${due[0].id}` },
    { t: 'Yeni hattı ilerlet', s: fresh ? `${fresh.course}: ${fresh.name}` : 'Bütün hatları öğrendin', done: day.fresh || !fresh, go: fresh && `#/acilis/${fresh.id}` },
  ];
  const next = steps.find((s) => !s.done);
  const list = el('ol', {}, ...steps.map((s, i) => el('li', { cls: s.done ? 'done' : '' },
    el('b', { 'aria-hidden': 'true' }, s.done ? '✓' : String(i + 1)),
    el('div', {}, el('strong', {}, s.t), el('small', {}, s.s)),
    s.go ? btn(s === next ? 'Başla' : 'Aç', () => { location.hash = s.go; }, { cls: s === next ? 'go' : '', 'aria-label': `${s.t}: ${s === next ? 'başla' : 'aç'}` }) : null)));
  const known = SQUARES.filter((q) => S.squares[q] === MAX).length;
  app.replaceChildren(el('div', { cls: 'home' },
    el('section', { cls: 'today' }, el('h1', {}, next ? 'Bugünkü çalışma' : 'Bugünlük tamam'),
      el('p', { cls: 'soft' }, next ? 'Yaklaşık on dakika, yukarıdan aşağı.' : 'Yarın yine gel, ya da aşağıdan serbest çalış.'), list),
    ...COURSES.map((c) => el('section', {}, el('h2', {}, c.name), el('p', { cls: 'soft' }, c.idea),
      el('div', { cls: 'lines' }, ...c.lines.map((l) => btn('', () => { location.hash = `#/acilis/${l.id}`; }, { cls: 'line' })).map((b, i) => {
        const l = c.lines[i];
        b.append(el('span', {}, el('strong', {}, l.name), el('small', {}, status(l))), dots(S.lines[l.id]?.stage ?? 0));
        return b;
      })))),
    el('section', {}, el('h2', {}, `Bildiğin kareler: ${known}/64`), el('p', { cls: 'soft' }, 'Koyulaştıkça öğrendin. Açık kalanlar daha sık sorulur.'),
      el('div', { cls: 'heat' }, ...SQUARES.map((q) => { const n = S.squares[q] ?? 0; return el('i', { cls: n > 2 ? 'hi' : '', style: `--n:${n}` }, q); })),
      el('div', { cls: 'row' }, btn('Koordinat çalış', () => { location.hash = '#/koordinat'; }), btn('Serbest tahta', () => { location.hash = '#/serbest'; })))));
}

// ---- Koordinat ----
let coordOpt = { mode: 'find', side: 'white', timed: true };
function coords() {
  const { mode, side, timed } = coordOpt;
  const board = makeBoard({ fen: '8/8/8/8/8/8/8/8', orientation: side, coordinates: false }, 'none');
  let target, first, running = false, left = 60, ok = 0, bad = 0, file = '';
  const okEl = el('span', {}, '0'), badEl = el('span', {}, '0'), timeEl = el('span', {}, timed ? '60' : '∞');
  const note = el('p', { cls: 'soft' }, mode === 'find' ? 'Ortada yazan kareye dokun.' : 'Yanan karenin adını yaz: önce harf, sonra sayı.');
  const startBtn = btn('Başla', begin, { cls: 'go' });
  const opt = (label, key, val) => btn(label, () => { coordOpt = { ...coordOpt, [key]: val }; route(); }, { 'aria-pressed': String(coordOpt[key] === val) });
  const keys = el('div', { cls: 'keys', hidden: mode === 'find' },
    ...[...'abcdefgh', ...'12345678'].map((k) => btn(k, () => press(k), { 'data-k': k })));
  const side_ = el('div', { cls: 'side' }, el('h1', {}, 'Koordinat'),
    el('div', { cls: 'score' }, el('div', {}, timeEl, el('small', {}, 'saniye')), el('div', {}, okEl, el('small', {}, 'doğru')), el('div', {}, badEl, el('small', {}, 'yanlış'))),
    note, keys, el('div', { cls: 'row' }, startBtn),
    el('div', { cls: 'row' }, opt('Kareyi bul', 'mode', 'find'), opt('Kareyi söyle', 'mode', 'name')),
    el('div', { cls: 'row' }, opt('Beyazdan bak', 'side', 'white'), opt('Siyahtan bak', 'side', 'black')),
    el('div', { cls: 'row' }, opt('1 dakika', 'timed', true), opt('Süresiz', 'timed', false)));
  app.replaceChildren(el('div', { cls: 'play' }, board.box, side_));
  const ground = board.start();
  const mark = (m) => ground.set({ highlight: { custom: new Map(Object.entries(m)) } });

  function begin() {
    if (running) return finish();
    running = true; ok = bad = 0; left = 60; target = undefined;
    okEl.textContent = badEl.textContent = '0';
    startBtn.textContent = 'Bitir'; startBtn.className = '';
    ask();
    if (timed) {
      const end = Date.now() + 60_000;
      const tick = () => {
        left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
        timeEl.textContent = left;
        if (left) later(tick, 200); else finish();
      };
      tick();
    }
  }
  function ask() {
    target = pickSquare(S.squares, target); first = true; file = '';
    if (mode === 'find') { mark({}); board.show(target, '', { ms: 0, cls: 'wait' }); say(spoken(target)); } else { board.clear(); mark({ [target]: 'ask' }); }
  }
  function answer(sq) {
    if (!running) return;
    const right = sq === target;
    if (first) { S.squares[target] = grade(S.squares[target], right); first = false; if (right) ok++; else bad++; }
    okEl.textContent = ok; badEl.textContent = bad;
    if (right) {
      if (!timed && ok >= 20) today().coord = true;
      save();
      if (mode === 'name') { board.show(target, '', { ms: 350, cls: 'yes' }); say(spoken(target)); running = 'wait'; later(() => { running = true; ask(); }, 350); } else ask();
    } else if (mode === 'find') {
      mark({ [sq]: 'bad' });
      board.show(target, `Dokunduğun: ${sq}`, { ms: 0, cls: 'wait no' });
    } else { board.show(sq, 'değil', { ms: 700, cls: 'no' }); }
  }
  function press(k) {
    if (running !== true || mode !== 'name') return;
    if (k >= 'a') file = k; else if (file) { answer(file + k); file = ''; }
    for (const b of keys.children) b.toggleAttribute('aria-current', b.dataset.k === file);
  }
  function finish() {
    stopTimers(); running = false; mark({});
    if (timed && left === 0) {
      today().coord = true;
      const key = `${mode}-${side}`, rec = ok > (S.best[key] ?? 0);
      if (rec) S.best[key] = ok;
      note.textContent = rec ? `${ok} doğru: bu modda en iyi sonucun.` : `${ok} doğru. En iyi sonucun ${S.best[key] ?? 0}.`;
    } else note.textContent = `${ok} doğru, ${bad} yanlış.`;
    save();
    board.show(String(ok), 'doğru', { ms: 0, cls: 'yes' });
    startBtn.textContent = 'Yeniden'; startBtn.className = 'go';
  }
  board.wrap.addEventListener('pointerdown', (e) => {
    if (mode !== 'find') return;
    const sq = ground.getKeyAtDomPos([e.clientX, e.clientY]);
    if (sq) answer(sq);
  });
  return { key: (e) => { if (/^[a-h1-8]$/.test(e.key)) press(e.key); } };
}

// ---- Açılış ----
function opening(id, forced) {
  const line = LINES.find((l) => l.id === id);
  if (!line) return home();
  const done = S.lines[id]?.stage ?? 0;
  const stage = forced ?? Math.min(done + 1, 3);
  const sans = line.moves.map(([s]) => s);
  const ref = new Chess(); sans.forEach((s) => ref.move(s));
  const all = ref.history({ verbose: true });
  const chess = new Chess();
  const board = makeBoard({ orientation: 'white', movable: { free: false, events: { after: played } } });
  const why = el('div', { cls: 'why', 'aria-live': 'polite' }), list = el('div'), controls = el('div', { cls: 'row' });
  let errors = 0, tries = 0;
  const tabs = el('div', { cls: 'tabs' }, ...STAGES.map((t, i) => btn(t, () => view(() => opening(id, i + 1)), { 'aria-pressed': String(stage === i + 1) })));
  app.replaceChildren(el('div', { cls: 'play' }, board.box, el('div', { cls: 'side' },
    el('div', {}, el('h1', {}, line.name), el('p', { cls: 'soft' }, `${line.course}, ${line.eco}`)), tabs, why, controls, list)));
  const ground = board.start();
  const ply = () => chess.history().length;
  const mine = () => stage === 2 || chess.turn() === 'w';
  const tell = (title, text) => why.replaceChildren(el('b', {}, title), el('span', {}, text));
  const explain = (i) => tell(`${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'} ${figure(sans[i])}`, line.moves[i][1]);
  const lists = () => list.replaceChildren(moveList(stage === 1 ? sans : sans.slice(0, ply()), ply() - 1));

  const back = btn('Geri', () => go(-1)), fwd = btn('İleri', () => go(1), { cls: 'go' });
  function go(d) {
    if (stage !== 1) return;
    if (d < 0) { if (!ply()) return; chess.undo(); board.clear(); } else {
      if (ply() === sans.length) return finish();
      announce(board, chess.move(sans[ply()]));
    }
    sync(ground, chess); lists();
    if (ply()) explain(ply() - 1); else intro();
    back.disabled = !ply();
    fwd.textContent = ply() === sans.length ? 'Bitir' : 'İleri';
  }
  function intro() {
    tell(['Hamleleri izle', 'Koordinatı oku, hamleyi yap', 'Beyazı ezberden oyna'][stage - 1],
      [line.idea, 'Ortada yazan hamleyi iki taraf için de sen oyna.', 'Siyah kendiliğinden oynar. Hatasız bitirirsen tekrar günü ileri atılır.'][stage - 1]);
  }
  function prompt() {
    sync(ground, chess, mine() ? turn(chess) : undefined);
    tries = 0;
    if (stage === 2) {
      const m = all[ply()];
      board.show(`${m.from} ${m.to}`, m.san.startsWith('O-O') ? 'Rok' : PIECE[m.piece], { ms: 0, cls: 'wait two' });
      say(`${spoken(m.from)}, ${spoken(m.to)}`);
    }
  }
  function advance(m) {
    announce(board, m, { cls: 'yes' });
    explain(ply() - 1); sync(ground, chess); lists();
    if (ply() === sans.length) return later(finish, S.hold + 300);
    later(mine() ? prompt : () => advance(chess.move(sans[ply()])), stage === 2 ? Math.min(S.hold, 900) : mine() ? 0 : S.hold);
  }
  function played(from, to) {
    const m = all[ply()];
    if (from === m.from && to === m.to) return advance(chess.move(sans[ply()]));
    errors++; tries++;
    sync(ground, chess, turn(chess));
    if (stage === 2) { board.show(`${m.from} ${m.to}`, `Oynadığın: ${from} → ${to}`, { ms: 0, cls: 'wait two no' }); return; }
    board.show(to, 'bu değil', { ms: 900, cls: 'no' });
    if (tries === 1) tell('Bu hatta başka hamle var', `İpucu: ${m.san.startsWith('O-O') ? 'şahını güvene al' : `${PIECE[m.piece].toLocaleLowerCase('tr')} oynar`}.`);
    else tell(`${m.from} → ${m.to}`, line.moves[ply()][1]);
  }
  function finish() {
    const before = S.lines[id], day = today();
    const after = passStage(before, stage, errors, day.n);
    if (after) S.lines[id] = after;
    if (!before?.box && (after?.stage ?? 0) > (before?.stage ?? 0)) day.fresh = true;
    save();
    sync(ground, chess); board.clear();
    const again = btn('Baştan', () => view(() => opening(id, stage)));
    const nextStage = stage < 3 ? btn(`Devam: ${STAGES[stage]}`, () => view(() => opening(id, stage + 1)), { cls: 'go' }) : btn('Ana sayfa', () => { location.hash = '#/'; }, { cls: 'go' });
    if (stage === 3 && errors) {
      tell(`${errors} hata`, before?.box ? 'Bu hattı yarın yeniden soracağım.' : 'Hatasız bir tur atınca öğrenilmiş sayılır. Hemen bir daha dene.');
      again.className = 'go'; nextStage.className = '';
    } else tell(stage === 3 ? `Hatasız. ${status(line)}` : 'Tamam', `Buradan sonra: ${line.plan}`);
    controls.replaceChildren(nextStage, again);
  }

  intro(); lists();
  if (stage === 1) { back.disabled = true; controls.append(back, fwd); sync(ground, chess); } else {
    controls.append(btn('Baştan', () => view(() => opening(id, stage))));
    prompt();
  }
  return { key: (e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); } };
}

// ---- Serbest tahta: iki tarafı da oyna, her hamle ortada görünsün ----
function free() {
  const chess = new Chess();
  let side = 'white';
  const board = makeBoard({ movable: { free: false, events: { after: (from, to) => { announce(board, chess.move({ from, to, promotion: 'q' })); draw(); } } } });
  const state = el('p', { cls: 'soft' }), list = el('div');
  const undo = btn('Geri al', () => { chess.undo(); board.clear(); draw(); });
  app.replaceChildren(el('div', { cls: 'play' }, board.box, el('div', { cls: 'side' }, el('h1', {}, 'Serbest tahta'), state,
    el('div', { cls: 'row' }, undo, btn('Tahtayı çevir', () => { side = other(side); ground.set({ orientation: side }); }), btn('Baştan', () => { chess.reset(); board.clear(); draw(); })), list)));
  const ground = board.start();
  function draw() {
    sync(ground, chess, turn(chess));
    const who = chess.turn() === 'w' ? 'Beyaz' : 'Siyah';
    state.textContent = chess.isCheckmate() ? `Mat. ${chess.turn() === 'w' ? 'Siyah' : 'Beyaz'} kazandı.` : chess.isGameOver() ? 'Berabere.' : `${who} oynar${chess.inCheck() ? ', şah çekildi' : ''}.`;
    undo.disabled = !chess.history().length;
    list.replaceChildren(moveList(chess.history(), chess.history().length - 1));
  }
  draw();
}

// ---- Gezinme ve ayarlar ----
let current;
function view(fn) {
  stopTimers();
  window.speechSynthesis?.cancel();
  current = fn();
}
function route() {
  const [, page, id] = location.hash.split('/');
  view(page === 'koordinat' ? coords : page === 'acilis' ? () => opening(id) : page === 'serbest' ? free : home);
}
addEventListener('hashchange', () => { route(); scrollTo(0, 0); });
addEventListener('keydown', (e) => { if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('select,input')) current?.key?.(e); });

const form = document.getElementById('settings'), gear = document.getElementById('gear');
gear.addEventListener('click', () => { form.hidden = !form.hidden; gear.setAttribute('aria-expanded', String(!form.hidden)); });
form.hold.value = S.hold; form.labels.value = S.labels; form.voice.checked = S.voice;
form.addEventListener('change', (e) => {
  S.hold = Number(form.hold.value); S.labels = form.labels.value; S.voice = form.voice.checked;
  save();
  if (e.target === form.labels) route(); else if (S.voice) say('e 4');
});
route();
