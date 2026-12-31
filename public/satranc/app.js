// Kare Kare: ekran. Dersler ve tekrar düzeni course.js içindedir.
import { Chessground } from './vendor/chessground.min.js';
import { Chess } from './vendor/chess.js';
import { COURSES, LINES, SPLITS, SQUARES, MAX, dayOf, dueLines, grade, makeAsker, nextNew, passStage, poolOf, zoneOf } from './course.js';
import { courseOf, loadRound, loadRounds, personName, sharedLine, splitGames, tagsOf } from './pgn.js';

const app = document.getElementById('app');
const PIECE = { p: 'Piyon', n: 'At', b: 'Fil', r: 'Kale', q: 'Vezir', k: 'Şah' };
const FIG = { N: '♞', B: '♝', R: '♜', Q: '♛', K: '♚' };
const figure = (san) => san.replace(/[NBRQK]/g, (c) => FIG[c]);
const other = (c) => (c === 'white' ? 'black' : 'white');

// ---- Kayıt: yalnızca bu tarayıcıda durur ----
const KEY = 'kare-kare';
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } })();
const S = { fade: 600, labels: 'edge', voice: false, dark: '#387a4d', light: '#f3f1e4', lines: {}, squares: {}, day: {}, best: {}, ...saved };
S.coord = { mode: 'find', side: 'white', level: 'easy', hint: 4, timed: true, color: 'all', split: 1, zones: [], ...saved.coord };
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
  const call = el('div', { cls: 'call', 'aria-hidden': 'true' }, big, small);
  // Ortadaki yazı çabuk kaybolur; aynısı tahtanın üstündeki şeritte kalır
  const strip = el('p', { cls: 'strip', 'aria-live': 'polite' });
  const inner = el('div', { cls: `boardbox ${labels}` }, wrap, call);
  const box = el('div', { cls: 'frame' }, strip, inner);
  let hide;
  const show = (text, sub = '', { cls = '', keep = true } = {}) => {
    clearTimeout(hide);
    call.className = 'call';
    void call.offsetWidth; // aynı yazı üst üste gelince de canlansın
    big.textContent = text; small.textContent = sub;
    call.className = `call on ${cls}`;
    if (keep) strip.replaceChildren(el('b', {}, text), sub);
    hide = setTimeout(() => call.classList.remove('on'), S.fade);
  };
  // chessground ölçüsünü ekrandaki yerinden alır, o yüzden sayfaya eklendikten sonra kurulur
  const start = () => Chessground(wrap, {
    animation: { duration: 220 }, drawable: { enabled: false }, premovable: { enabled: false },
    coordinates: labels !== 'none', coordinatesOnSquares: labels === 'all', ranksPosition: 'left', ...config,
  });
  return { box, inner, wrap, show, clear: () => { clearTimeout(hide); call.classList.remove('on'); strip.replaceChildren(); }, start };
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
function moveList(sans, now, jump) {
  const list = el('div', { cls: 'moves', 'aria-label': 'Hamleler' });
  sans.forEach((san, i) => list.append(el(jump ? 'button' : 'span', { cls: i === now ? 'now' : '', type: jump && 'button', on: jump && (() => jump(i)) }, `${i % 2 ? '' : `${i / 2 + 1}. `}${figure(san)}`)));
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
    el('section', {}, el('h2', {}, 'Turnuva maçları'), el('p', { cls: 'soft' }, 'Açılışlarını ustalar nasıl oynamış, hamle hamle izle.'), el('div', {}, btn('Maçlara bak', () => { location.hash = '#/turnuva'; }))),
    el('section', {}, el('h2', {}, `Bildiğin kareler: ${known}/64`), el('p', { cls: 'soft' }, 'Koyulaştıkça öğrendin. Açık kalanlar daha sık sorulur.'),
      el('div', { cls: 'heat' }, ...SQUARES.map((q) => { const n = S.squares[q] ?? 0; return el('i', { cls: n > 2 ? 'hi' : '', style: `--n:${n}` }, q); })),
      el('div', { cls: 'row' }, btn('Koordinat çalış', () => { location.hash = '#/koordinat'; }), btn('Serbest tahta', () => { location.hash = '#/serbest'; })))));
}

// ---- Koordinat ----
const FILES = 'abcdefgh', RANKS = '12345678';
// Dilimin kapladığı harf ve sayılar, ör. "a–d 1–4"
function zoneName(z, split) {
  const [cols, rows] = SPLITS[split], w = 8 / cols, h = 8 / rows, x = (z % cols) * w, y = Math.floor(z / cols) * h;
  return `${FILES[x]}–${FILES[x + w - 1]} ${RANKS[y]}–${RANKS[y + h - 1]}`;
}
// Dilimleri tahtanın baktığı yöne göre dizer
function zoneGrid(split, side, cell) {
  const [cols, rows] = SPLITS[split], flip = side === 'black';
  const g = el('div', { style: `grid-template:repeat(${rows},1fr)/repeat(${cols},1fr)` });
  for (let i = 0; i < cols * rows; i++) {
    const x = i % cols, y = Math.floor(i / cols);
    g.append(cell((flip ? cols - 1 - x : x) + cols * (flip ? y : rows - 1 - y)));
  }
  return g;
}

function coords() {
  const { mode, side, level, timed, color, split, zones } = S.coord;
  const pool = poolOf(S.coord);
  const hint = level === 'easy' ? S.coord.hint : 1; // Kolay'da sorulan karenin dilimi canlı, gerisi silik ve pasif
  const passive = (q) => hint > 1 && zoneOf(q, hint) !== zoneOf(target, hint);
  const board = makeBoard({ fen: '8/8/8/8/8/8/8/8', orientation: side, coordinates: false }, 'none');
  let target, first, nextSquare, running = false, left = 60, ok = 0, bad = 0, file = '';
  const okEl = el('span', {}, '0'), badEl = el('span', {}, '0'), timeEl = el('span', {}, timed ? '60' : '∞');
  const note = el('p', { cls: 'soft' }, mode === 'find' ? 'Adı yazan kareye dokun.' : 'Yanan karenin önce harfini, sonra sayısını seç.');
  const startBtn = btn('Başla', begin, { cls: 'go' });
  const change = (o) => { S.coord = { ...S.coord, ...o }; save(); route(); };
  const group = (title, key, opts) => el('fieldset', {}, el('legend', {}, title),
    ...opts.map(([val, label]) => btn(label, () => change(key === 'split' ? { split: val, zones: [] } : { [key]: val }), { 'aria-pressed': String(S.coord[key] === val) })));
  const active = (z) => !zones.length || zones.includes(z);
  const picker = split > 1 && zoneGrid(split, side, (z) => btn(zoneName(z, split), () => {
    const next = zones.includes(z) ? zones.filter((o) => o !== z) : [...zones, z];
    change({ zones: next.length === SPLITS[split][0] * SPLITS[split][1] ? [] : next });
  }, { 'aria-pressed': String(zones.includes(z)) }));
  if (picker) picker.className = 'zonepick';

  // Yüzen seçim penceresi: önce harfler, seçince aynı yerde sayılar
  const pad = el('div', { cls: 'pad', hidden: true, role: 'group', 'aria-label': 'Kare adı' });
  board.inner.append(pad);
  // Silik dilimdeki harf ve sayılar seçilemez
  const idle = (k) => hint > 1 && !SQUARES.some((q) => q[k >= 'a' ? 0 : 1] === k && !passive(q));
  function drawPad(msg) {
    const focus = pad.contains(document.activeElement);
    const row = side === 'white' ? 8 - target[1] : target[1] - 1;
    pad.className = `pad ${row < 4 ? 'low' : 'high'}`; // yanan kareyi örtmesin
    pad.replaceChildren(
      el('p', {}, el('span', { 'aria-live': 'polite' }, msg ?? (file ? `${file}… hangi sayı?` : 'Hangi harf?')), file ? btn('Harfe dön', () => { file = ''; drawPad(); }) : null),
      el('div', {}, ...[...(file ? RANKS : FILES)].map((k) => btn(k, () => press(k), { disabled: idle(k) }))));
    pad.hidden = false;
    if (focus) pad.querySelector('div button').focus();
  }

  app.replaceChildren(el('div', { cls: 'play' }, board.box, el('div', { cls: 'side' }, el('h1', {}, 'Koordinat'),
    el('div', { cls: 'score' }, el('div', {}, timeEl, el('small', {}, 'saniye')), el('div', {}, okEl, el('small', {}, 'doğru')), el('div', {}, badEl, el('small', {}, 'yanlış')), startBtn),
    note,
    group('Çalışma', 'mode', [['find', 'Kareyi bul'], ['name', 'Kareyi söyle']]),
    group('Zorluk', 'level', [['easy', 'Kolay'], ['medium', 'Orta'], ['hard', 'Zor']]),
    el('p', { cls: 'soft' }, { easy: 'Birkaç soru aynı harfte kalır, sonra birkaç soru aynı sayıda.', medium: 'Her soruda ya harf ya sayı değişir, ikisi birden değişmez.', hard: 'Tahtanın her yerinden karışık sorar.' }[level]),
    level === 'easy' ? group('Aranacak yer', 'hint', [[4, 'Çeyrek tahta'], [2, 'Yarım tahta'], [1, 'Bütün tahta']]) : null,
    group('Kareler', 'color', [['all', 'Hepsi'], ['dark', 'Siyah'], ['light', 'Beyaz']]),
    group('Tahtayı böl', 'split', [[1, 'Bütün'], [2, 'İkiye'], [4, 'Dörde'], [8, 'Sekize']]),
    picker ? el('div', {}, el('p', { cls: 'soft' }, zones.length ? 'Yalnızca seçtiğin dilimler soruluyor.' : 'Bir dilime dokunursan yalnızca orası sorulur.'), picker) : null,
    group('Bakış', 'side', [['white', 'Beyazdan'], ['black', 'Siyahtan']]),
    group('Süre', 'timed', [[true, '1 dakika'], [false, 'Süresiz']]))));
  const ground = board.start();
  if (split > 1) {
    const lines = zoneGrid(split, side, (z) => el('i', { cls: active(z) ? '' : 'off' }));
    lines.className = 'zones';
    board.wrap.querySelector('cg-container').append(lines); // tahtanın yuvarlanmış ölçüsüyle aynı kalsın
  }
  const shade = zoneGrid(hint, side, (z) => el('i', { 'data-z': z }));
  shade.className = 'zones shade';
  board.wrap.querySelector('cg-container').append(shade);
  const light = (on) => { for (const c of shade.children) c.classList.toggle('off', on && hint > 1 && Number(c.dataset.z) !== zoneOf(target, hint)); };
  const mark = (m) => ground.set({ highlight: { custom: new Map(Object.entries(m)) } });

  function begin() {
    if (running) return finish();
    running = true; ok = bad = 0; left = 60; nextSquare = makeAsker(pool, level);
    okEl.textContent = badEl.textContent = '0';
    startBtn.textContent = 'Bitir'; startBtn.className = '';
    ask();
    board.box.scrollIntoView({ block: 'nearest' });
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
    target = nextSquare(S.squares); first = true; file = '';
    light(true);
    if (mode === 'find') { mark({}); board.show(target); say(spoken(target)); } else { board.clear(); mark({ [target]: 'ask' }); drawPad(); }
  }
  function answer(sq) {
    if (running !== true) return;
    const right = sq === target;
    if (first) { S.squares[target] = grade(S.squares[target], right); first = false; if (right) ok++; else bad++; }
    okEl.textContent = ok; badEl.textContent = bad;
    if (right) {
      if (!timed && ok >= 20) today().coord = true;
      save();
      if (mode === 'find') return ask();
      pad.hidden = true;
      mark({ [target]: 'good' });
      board.show(target, '', { cls: 'yes' }); say(spoken(target));
      running = 'wait'; later(() => { running = true; ask(); }, 350);
    } else if (mode === 'find') {
      mark({ [sq]: 'bad' });
      board.show(target, `Dokunduğun: ${sq}`, { cls: 'no' });
    } else { file = ''; drawPad(`${sq} değil. Hangi harf?`); }
  }
  function press(k) {
    if (running !== true || mode !== 'name' || idle(k)) return;
    if (k >= 'a') { file = k; drawPad(); } else if (file) answer(file + k);
  }
  function finish() {
    stopTimers(); running = false; pad.hidden = true; mark({}); light(false);
    if (timed && left === 0) {
      today().coord = true;
      const key = [mode, side, ...(level === 'hard' ? [] : [level]), ...(hint > 1 ? [`h${hint}`] : []), ...(color === 'all' ? [] : [color]), ...(zones.length ? [`${split}:${[...zones].sort()}`] : [])].join('-');
      const rec = ok > (S.best[key] ?? 0);
      if (rec) S.best[key] = ok;
      note.textContent = rec ? `${ok} doğru: bu ayarda en iyi sonucun.` : `${ok} doğru. Bu ayarda en iyi sonucun ${S.best[key] ?? 0}.`;
    } else note.textContent = `${ok} doğru, ${bad} yanlış.`;
    save();
    board.show(String(ok), 'doğru', { cls: 'yes' });
    startBtn.textContent = 'Yeniden'; startBtn.className = 'go';
  }
  board.wrap.addEventListener('pointerdown', (e) => {
    if (mode !== 'find') return;
    const sq = ground.getKeyAtDomPos([e.clientX, e.clientY]);
    if (sq && running === true && !passive(sq)) answer(sq);
  });
  return { key: (e) => { if (/^[a-h1-8]$/.test(e.key)) press(e.key); if (e.key === 'Backspace' && file && running === true) { file = ''; drawPad(); } } };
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
      board.show(`${m.from} ${m.to}`, m.san.startsWith('O-O') ? 'Rok' : PIECE[m.piece], { cls: 'two' });
      say(`${spoken(m.from)}, ${spoken(m.to)}`);
    }
  }
  function advance(m) {
    announce(board, m, { cls: 'yes' });
    explain(ply() - 1); sync(ground, chess); lists();
    if (ply() === sans.length) return later(finish, S.fade + 400);
    later(mine() ? prompt : () => advance(chess.move(sans[ply()])), stage === 2 ? S.fade + 100 : mine() ? 0 : S.fade + 400);
  }
  function played(from, to) {
    const m = all[ply()];
    if (from === m.from && to === m.to) return advance(chess.move(sans[ply()]));
    errors++; tries++;
    sync(ground, chess, turn(chess));
    if (stage === 2) { board.show(`${m.from} ${m.to}`, `Oynadığın: ${from} → ${to}`, { cls: 'two no' }); return; }
    board.show(to, 'bu değil', { cls: 'no', keep: false });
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

// ---- Turnuva maçları ----
const roundCache = new Map();
let builtIn;
const loadBuiltIn = () => (builtIn ??= fetch('maclar.pgn').then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(splitGames).catch((e) => { builtIn = null; throw e; }));
const lichessError = (e) => (e.status === 429 ? 'Lichess çok sık istek aldı. Bir dakika sonra yeniden dene.' : [401, 403].includes(e.status) ? 'Lichess bu turu üye girişi olmadan vermiyor. Başka bir tur seç.' : 'Lichess\'e ulaşılamadı. İnternetini denetleyip yeniden dene.');

// Lichess'te Event maçın kendi adıdır, turnuva adı BroadcastName'de durur
const eventName = (t) => t.BroadcastName ?? t.Event ?? 'Turnuva';

function gameRow(pgn, href) {
  const t = tagsOf(pgn), course = courseOf(t);
  const score = t.Result === '*' ? 'Sürüyor' : (t.Result ?? '').replaceAll('1/2', '½').replace('-', '–');
  return el('a', { cls: 'line', href },
    el('span', {}, el('strong', {}, `${personName(t.White)} – ${personName(t.Black)}`),
      el('small', {}, [t.Event && !href.includes('/r/') ? `${t.Event} ${t.Date?.slice(0, 4) ?? ''}` : t.Opening, course].filter(Boolean).join('. '))),
    el('b', { cls: 'num' }, score));
}
// Çalışılan açılışın oynandığı maçlar üste gelir; adres maçın dosyadaki sırasını taşır
const gameRows = (games, base) => games.map((g, i) => [g, i]).sort((a, b) => !!courseOf(tagsOf(b[0])) - !!courseOf(tagsOf(a[0]))).map(([g, i]) => gameRow(g, `${base}/${i}`));

function tournaments() {
  const mine = seq, live = el('div', { cls: 'lines' }), old = el('div', { cls: 'lines' });
  const fill = async () => {
    live.replaceChildren(el('p', { cls: 'soft' }, 'Yükleniyor…'));
    try {
      const rounds = await loadRounds();
      if (mine !== seq) return;
      live.replaceChildren(...rounds.map((r) => el('a', { cls: 'line', href: `#/turnuva/r/${encodeURIComponent(r.id)}` },
        el('span', {}, el('strong', {}, r.tour), el('small', {}, r.round)), r.live ? el('b', { cls: 'num live' }, 'Canlı') : '')));
      if (!rounds.length) live.replaceChildren(el('p', { cls: 'soft' }, 'Şu an listelenen turnuva yok.'));
    } catch (e) { if (mine === seq) live.replaceChildren(el('p', {}, lichessError(e)), btn('Yeniden dene', fill)); }
  };
  app.replaceChildren(el('div', { cls: 'home' },
    el('section', {}, el('h1', {}, 'Turnuva maçları'), el('p', { cls: 'soft' }, 'Senin açılışlarınla kazanılmış maçlar. Hamleler ortada büyük yazılır.'), old),
    el('section', {}, el('h2', {}, 'Lichess turnuvaları'), el('p', { cls: 'soft' }, 'Süren ve yeni biten turnuvalar.'), live)));
  loadBuiltIn().then((g) => { if (mine === seq) old.replaceChildren(...gameRows(g, '#/turnuva/hazir')); }, () => old.replaceChildren('Maçlar açılamadı. Sayfayı yenile.'));
  fill();
}
function round(id) {
  const mine = seq, list = el('div', { cls: 'lines' }), title = el('h1', {}, 'Tur');
  const fill = async () => {
    list.replaceChildren(el('p', { cls: 'soft' }, 'Yükleniyor…'));
    try {
      const games = await loadRound(id);
      roundCache.set(id, games);
      if (mine !== seq) return;
      if (games[0]) title.textContent = eventName(tagsOf(games[0]));
      list.replaceChildren(...(games.length ? gameRows(games, `#/turnuva/r/${encodeURIComponent(id)}`) : ['Bu turda henüz maç yok.']));
    } catch (e) { if (mine === seq) list.replaceChildren(el('p', {}, lichessError(e)), btn('Yeniden dene', fill)); }
  };
  app.replaceChildren(el('section', { cls: 'stack' }, el('a', { href: '#/turnuva' }, 'Bütün turnuvalar'), title, list));
  fill();
}
async function openGame(source, id, i) {
  const mine = seq;
  app.replaceChildren(el('p', { cls: 'soft' }, 'Yükleniyor…'));
  try {
    const games = source === 'hazir' ? await loadBuiltIn() : roundCache.get(id) ?? await loadRound(id);
    if (source === 'r') roundCache.set(id, games);
    if (mine !== seq) return;
    const game = parseGame(games[i]);
    if (!game) return app.replaceChildren(el('p', {}, 'Bu maç açılamadı.'), el('a', { href: '#/turnuva' }, 'Bütün turnuvalar'));
    current = replay(game, source === 'r' ? { id, i } : null);
  } catch (e) {
    if (mine === seq) app.replaceChildren(el('p', {}, source === 'r' ? lichessError(e) : 'Maçlar açılamadı.'), btn('Yeniden dene', route), el('a', { href: '#/turnuva' }, 'Bütün turnuvalar'));
  }
}
function parseGame(pgn) {
  try {
    const c = new Chess();
    c.loadPgn(pgn);
    const moves = c.history({ verbose: true });
    return { tags: tagsOf(pgn), moves, start: moves[0]?.before ?? c.fen() };
  } catch { return null; } // Fischer rastgele gibi desteklenmeyen dizilişler
}
function replay(game, src) {
  let { tags, moves } = game, playing = false, clock;
  const mine = seq, sans = () => moves.map((m) => m.san);
  const chess = new Chess(game.start);
  const board = makeBoard({ orientation: 'white', viewOnly: true });
  const why = el('div', { cls: 'why', 'aria-live': 'polite' }), list = el('div');
  const { line, plies } = sharedLine(sans());
  const back = btn('Geri', () => { stop(); go(-1); }), fwd = btn('İleri', () => { stop(); go(1); }, { cls: 'go' });
  const auto = btn('Oynat', () => { if (playing) return stop(); playing = true; auto.textContent = 'Durdur'; if (n() === moves.length) { chess.load(game.start); } step(); });
  const n = () => chess.history().length;
  let side = 'white';
  app.replaceChildren(el('div', { cls: 'play' }, board.box, el('div', { cls: 'side' },
    el('a', { href: src ? `#/turnuva/r/${encodeURIComponent(src.id)}` : '#/turnuva' }, 'Maç listesi'),
    el('div', {}, el('h1', {}, `${personName(tags.White)} – ${personName(tags.Black)}`), el('p', { cls: 'soft' }, [eventName(tags), tags.Date?.slice(0, 4), tags.Opening ?? tags.ECO].filter(Boolean).join(', '))),
    why, el('div', { cls: 'row' }, back, fwd, auto, btn('Çevir', () => { side = other(side); ground.set({ orientation: side }); })), list,
    line && plies >= 5 ? btn(`Bu açılışı çalış: ${line.name}`, () => { location.hash = `#/acilis/${line.id}`; }) : null)));
  const ground = board.start();
  function tell(i) {
    const end = i === moves.length - 1;
    const no = i < 0 ? '' : `${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'} ${figure(moves[i].san)}`;
    const result = { '1-0': 'Beyaz kazandı.', '0-1': 'Siyah kazandı.', '1/2-1/2': 'Berabere.' }[tags.Result] ?? 'Maç sürüyor, yeni hamleler kendiliğinden gelir.';
    const text = i < 0 ? 'İleri ile hamle hamle ya da Oynat ile izle.' : plies >= 5 && i < plies ? line.moves[i][1]
      : plies >= 5 && i === plies && i < line.moves.length ? `Maç burada çalıştığın hattan ayrılıyor. Senin hattında ${figure(line.moves[i][0])} vardı.` : end ? result : '';
    why.replaceChildren(el('b', {}, no || `${moves.length} hamle`.replace(/^\d+/, String(Math.ceil(moves.length / 2)))), text);
  }
  function draw() {
    sync(ground, chess);
    back.disabled = !n(); fwd.disabled = n() === moves.length;
    list.replaceChildren(moveList(sans(), n() - 1, (i) => { stop(); chess.load(game.start); for (const m of moves.slice(0, i + 1)) chess.move(m.san); announce(board, moves[i]); draw(); }));
    tell(n() - 1);
  }
  function go(d) {
    if (d < 0) { if (!chess.undo()) return; board.clear(); } else { if (n() === moves.length) return; announce(board, chess.move(moves[n()].san)); }
    draw();
  }
  function step() {
    if (!playing || mine !== seq) return;
    go(1);
    if (n() === moves.length) stop(); else { clock = setTimeout(step, S.fade + 1100); timers.push(clock); }
  }
  function stop() { playing = false; clearTimeout(clock); auto.textContent = 'Oynat'; }
  // Süren maç: yarım dakikada bir yeni hamle var mı diye bakar
  async function refresh() {
    try {
      const games = await loadRound(src.id);
      roundCache.set(src.id, games);
      const fresh = parseGame(games[src.i]);
      if (mine !== seq) return;
      if (fresh && fresh.tags.White === tags.White && fresh.tags.Black === tags.Black) {
        const atEnd = n() === moves.length, same = chess.history().every((s, i) => fresh.moves[i]?.san === s);
        const more = fresh.moves.length > moves.length;
        ({ tags, moves } = fresh);
        if (!same) { chess.load(game.start); for (const m of moves) chess.move(m.san); draw(); }
        else if (atEnd && more) { for (const m of moves.slice(n(), -1)) chess.move(m.san); go(1); } else draw();
      }
    } catch { /* bağlantı koptuysa sonraki turda yeniden denenir */ }
    if (mine === seq && tags.Result === '*') later(refresh, 30_000);
  }
  if (src && tags.Result === '*') { for (const m of moves) chess.move(m.san); later(refresh, 30_000); }
  draw();
  return { key: (e) => { if (e.key === 'ArrowRight') { stop(); go(1); } if (e.key === 'ArrowLeft') { stop(); go(-1); } } };
}

// ---- Gezinme ve ayarlar ----
let current, seq = 0; // seq: geç gelen ağ yanıtı kapanmış ekrana yazmasın
function view(fn) {
  stopTimers();
  seq++;
  window.speechSynthesis?.cancel();
  current = fn();
}
function route() {
  const [, page, id, x, y] = location.hash.split('/').map(decodeURIComponent);
  view(page === 'koordinat' ? coords : page === 'acilis' ? () => opening(id) : page === 'serbest' ? free
    : page !== 'turnuva' ? home : id === 'hazir' ? () => { openGame('hazir', null, x); } : id !== 'r' ? tournaments : y ? () => { openGame('r', x, y); } : () => round(x));
}
addEventListener('hashchange', () => { route(); scrollTo(0, 0); });
addEventListener('keydown', (e) => { if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('select,input')) current?.key?.(e); });

const form = document.getElementById('settings'), gear = document.getElementById('gear');
gear.addEventListener('click', () => { form.hidden = !form.hidden; gear.setAttribute('aria-expanded', String(!form.hidden)); });
form.fade.value = S.fade; form.labels.value = S.labels; form.voice.checked = S.voice;

// Tahta rengi: hazır çiftler ya da iki renk seçici
const PALETTE = [['Yeşil', '#387a4d', '#f3f1e4'], ['Ahşap', '#b58863', '#f0d9b5'], ['Mavi', '#5b7fa6', '#e6edf3'], ['Mor', '#7d68a8', '#ece6f4'],
  ['Kiraz', '#a5483f', '#f3ddd0'], ['Turkuaz', '#2f8486', '#dff0ea'], ['Gri', '#7d8790', '#e6e8ea'], ['Gece', '#3d4756', '#a9b4c2']];
const inkOn = (hex) => { // zemine göre koyu veya beyaz yazı
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  return 0.21 * r + 0.72 * g + 0.07 * b > 0.2 ? '#16241b' : '#fff';
};
const swatches = document.getElementById('swatches');
function paint() {
  const st = document.documentElement.style;
  for (const k of ['dark', 'light']) { st.setProperty(`--${k}`, S[k]); st.setProperty(`--on-${k}`, inkOn(S[k])); form[k].value = S[k]; }
  for (const b of swatches.children) b.setAttribute('aria-pressed', String(b.dataset.c === S.dark + S.light));
}
swatches.append(...PALETTE.map(([name, dark, light]) => btn('', () => { S.dark = dark; S.light = light; save(); paint(); }, { 'aria-label': name, title: name, 'data-c': dark + light, style: `--a:${dark};--b:${light}` })));
for (const k of ['dark', 'light']) form[k].addEventListener('input', () => { S[k] = form[k].value; save(); paint(); });
paint();
form.addEventListener('change', (e) => {
  if (e.target.type === 'color') return;
  S.fade = Number(form.fade.value); S.labels = form.labels.value; S.voice = form.voice.checked;
  save();
  if (e.target === form.labels) route(); else if (e.target === form.voice && S.voice) say('e 4');
});
route();
