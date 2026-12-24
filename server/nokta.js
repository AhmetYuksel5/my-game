// Nokta Kuşatma odaları: katılma, hamle denetimi, puan ve yeniden bağlanma.
// Odalar bellekte durur. Sunucu uyuyup sıfırlanırsa oda, oyuncunun telefonundaki yedekten geri kurulur.
import { createHash, randomInt } from 'node:crypto';
import { NIBS, OPS, PAGES, SAY, build, ended, matchOf, replay, score, step, unlocked } from '../public/nokta/rules.js';

const LETTERS = 'ABCDEFGHJKLMNPRSTUVYZ23456789';
const DAY = 24 * 3600_000;
const MAX_ROOMS = 2000;
const rooms = new Map(); // kod -> { doc, g, socks, seen, restored }
const lobby = new Set();

const hash = (pid) => createHash('sha256').update(pid).digest('hex').slice(0, 24);
const cleanName = (v) => String(v ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 12);
const int = (v, lo, hi, d = lo) => (Number.isInteger(v) && v >= lo && v <= hi ? v : d);
const send = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };
const seatOf = (doc, h) => (doc.p1.id === h ? 1 : doc.p2?.id === h ? 2 : 0);

function newCode() {
  let code;
  do code = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(code));
  return code;
}

const online = (room, seat) => [...room.socks].some((s) => s.seat === seat);
const waiting = () => [...rooms.values()].filter((r) => !r.doc.p2 && online(r, 1)).slice(-30)
  .map((r) => ({ id: r.doc.id, name: r.doc.p1.name }));
function tellLobby() { const list = waiting(); for (const ws of lobby) send(ws, { t: 'rooms', list }); }
function sendRoom(ws, extra) {
  const on = [0, online(ws.room, 1), online(ws.room, 2)];
  send(ws, { t: 'room', doc: ws.room.doc, me: ws.seat, on, ...extra });
}
function tellRoom(room) { for (const ws of room.socks) sendRoom(ws); }
function changed(room) { room.doc.rev++; room.seen = Date.now(); tellRoom(room); }

function detach(ws) {
  lobby.delete(ws);
  const room = ws.room;
  if (!room) return;
  room.socks.delete(ws); room.seen = Date.now(); ws.room = null; ws.seat = 0;
  tellRoom(room); tellLobby();
}
function attach(ws, room, seat) {
  detach(ws);
  ws.room = room; ws.seat = seat; room.socks.add(ws); room.seen = Date.now();
  tellRoom(room); tellLobby();
}

// Telefondan gelen yedeğe güvenilmez: yalnızca bilinen alanlar, sınırları içinde alınır
export function cleanBackup(b) {
  if (!b || typeof b !== 'object' || !/^[A-Z0-9]{5}$/.test(b.id)) return null;
  const xp = [1, 2].map((p) => int(b.xp?.[p], 0, 99999, 0));
  const seat = (p, i) => (p && /^[0-9a-f]{24}$/.test(p.id)
    ? { id: p.id, name: cleanName(p.name), nib: xp[i] >= (NIBS[p.nib]?.[1] ?? Infinity) ? p.nib : i } : null);
  const p1 = seat(b.p1, 0);
  if (!p1) return null;
  const doc = {
    id: b.id, rev: int(b.rev, 0, 1e9, 0), p1, p2: seat(b.p2, 1), xp: [0, ...xp],
    wins: [0, int(b.wins?.[1], 0, 9999, 0), int(b.wins?.[2], 0, 9999, 0)],
    streak: [int(b.streak?.[0], 0, 2, 0), int(b.streak?.[1], 0, 9999, 0)],
    first: int(b.first, 1, 2, 1), won: {}, match: null,
  };
  for (let i = 0; i < PAGES.length; i++) if ([0, 1, 2].includes(b.won?.[i])) doc.won[i] = b.won[i];
  const m = b.match;
  if (doc.p2 && m && PAGES[m.lv] && Array.isArray(m.mv) && m.mv.length <= 600) {
    const n = PAGES[m.lv][1] * PAGES[m.lv][2];
    const cells = (a) => (Array.isArray(a) ? a.filter((i) => Number.isInteger(i) && i >= 0 && i < n).slice(0, 20) : []);
    const nums = (a, hi, max) => (Array.isArray(a) ? a.filter((v) => Number.isInteger(v) && v > 0 && v <= hi).slice(0, max) : []);
    const seq = nums(m.seq, 9, 60), slots = (Array.isArray(m.slots) ? m.slots : []).slice(0, 4).map((a) => nums(a, 99, 20));
    const op = (Array.isArray(m.op) ? m.op : []).filter((o) => Array.isArray(o) && cells([o[0]]).length && OPS[o[1]]).slice(0, 20).map((o) => [o[0], o[1]]);
    doc.match = {
      id: String(m.id).slice(0, 20), lv: m.lv, first: int(m.first, 1, 2, 1), blot: cells(m.blot), gold: cells(m.gold),
      mv: m.mv.map((i) => int(i, -1, n - 1, -1)), old: [0, int(m.old?.[1], 0, 99999, 0), int(m.old?.[2], 0, 99999, 0)], quit: int(m.quit, 0, 2, 0),
      ...(op.length && { op }), ...(seq.length && slots.length && slots.every((a) => a.length) && { seq, slots }),
    };
  }
  return doc;
}

function findRoom(id, backup, h) {
  const have = rooms.get(id);
  if (have && !have.restored) return have;
  const doc = cleanBackup(backup);
  if (!doc || doc.id !== id || !seatOf(doc, h)) return have;
  if (have && (doc.rev <= have.doc.rev || !seatOf(have.doc, h))) return have;
  if (!have && rooms.size >= MAX_ROOMS) return undefined;
  const room = have ?? { socks: new Set() };
  Object.assign(room, { doc, g: doc.match && replay(doc.match), seen: Date.now(), restored: true });
  rooms.set(id, room);
  return room;
}

const active = (room) => room.doc.match && !room.doc.match.quit && !ended(room.g);
function finish(room) {
  const { doc, g } = room;
  const a = score(g, 1), b = score(g, 2);
  const w = doc.match.quit ? 3 - doc.match.quit : a > b ? 1 : b > a ? 2 : 0;
  doc.xp[1] += Math.max(0, a) + (w === 1 ? 5 : 0);
  doc.xp[2] += Math.max(0, b) + (w === 2 ? 5 : 0);
  if (w) { doc.wins[w]++; doc.streak = doc.streak[0] === w ? [w, doc.streak[1] + 1] : [w, 1]; }
  doc.first = w ? 3 - w : 3 - doc.first;
  doc.won[doc.match.lv] = w;
}

const handlers = {
  hello(ws, m) {
    if (typeof m.pid !== 'string' || m.pid.length < 16 || m.pid.length > 64) return;
    ws.h = hash(m.pid);
    const id = String(m.room ?? '');
    const room = id && findRoom(id, m.backup, ws.h);
    const seat = room ? seatOf(room.doc, ws.h) : 0;
    if (seat) return attach(ws, room, seat);
    detach(ws); lobby.add(ws);
    if (id) send(ws, { t: 'gone', id });
    send(ws, { t: 'rooms', list: waiting() });
  },
  peek(ws, m) {
    const room = rooms.get(String(m.id));
    send(ws, { t: 'invite', id: String(m.id).slice(0, 5), name: room?.doc.p1.name ?? null, full: !!room?.doc.p2, mine: !!room && !!seatOf(room.doc, ws.h) });
  },
  make(ws, m) {
    const name = cleanName(m.name);
    if (!name || rooms.size >= MAX_ROOMS) return send(ws, { t: 'err', m: name ? 'Şu an yeni oda kurulamıyor.' : 'Önce adını yaz.' });
    const doc = { id: newCode(), rev: 1, p1: { id: ws.h, name, nib: 0 }, p2: null, xp: [0, 0, 0], wins: [0, 0, 0], streak: [0, 0], first: 1, won: {}, match: null };
    const room = { doc, g: null, socks: new Set(), seen: Date.now() };
    rooms.set(doc.id, room);
    attach(ws, room, 1);
  },
  join(ws, m) {
    const room = rooms.get(String(m.id)), name = cleanName(m.name);
    if (!room) return send(ws, { t: 'err', m: 'Oda bulunamadı. Arkadaşın oyun sayfasını yeniden açsın, sonra tekrar dene.' });
    const seat = seatOf(room.doc, ws.h);
    if (seat) return attach(ws, room, seat);
    if (!name) return send(ws, { t: 'err', m: 'Önce adını yaz.' });
    if (room.doc.p2) return send(ws, { t: 'err', m: 'Bu oda dolu. Yeni oda kurabilirsin.' });
    room.doc.p2 = { id: ws.h, name, nib: 1 }; room.doc.rev++;
    attach(ws, room, 2);
  },
  leave(ws) { detach(ws); lobby.add(ws); send(ws, { t: 'rooms', list: waiting() }); },
  start(ws, m) {
    const room = ws.room; if (!room?.doc.p2) return;
    const { doc } = room;
    if (active(room) || !PAGES[m.lv] || !unlocked(doc.won, m.lv)) return sendRoom(ws);
    const id = `${Date.now().toString(36)}${randomInt(1e6).toString(36)}`;
    doc.match = matchOf(build(m.lv, doc.first), id, doc.first, doc.xp.slice());
    room.g = replay(doc.match);
    changed(room);
  },
  move(ws, m) {
    const room = ws.room; if (!room?.doc.match) return;
    const { match } = room.doc, { g } = room;
    if (m.m !== match.id) return sendRoom(ws);
    if (m.n < match.mv.length && match.mv[m.n] === m.i) return sendRoom(ws); // yeniden gönderilmiş hamle
    const ok = active(room) && g.turn === ws.seat && m.n === match.mv.length && Number.isInteger(m.i)
      && (m.i === -1 ? g.time > 0 : m.i >= 0 && m.i < g.dot.length) && step(g, m.i);
    if (!ok) return sendRoom(ws, { bad: true });
    match.mv.push(m.i);
    if (ended(g)) finish(room);
    changed(room);
  },
  quit(ws) { const room = ws.room; if (!room || !active(room)) return; room.doc.match.quit = ws.seat; finish(room); changed(room); },
  nib(ws, m) {
    const room = ws.room; if (!room || !(room.doc.xp[ws.seat] >= NIBS[m.k]?.[1])) return;
    room.doc[`p${ws.seat}`].nib = m.k; changed(room);
  },
  say(ws, m) { if (SAY[m.k] && ws.room) for (const s of ws.room.socks) if (s.seat !== ws.seat) send(s, { t: 'say', k: m.k }); },
};

export function onNoktaMessage(ws, raw) {
  const now = Date.now();
  if (now - (ws.windowAt ?? 0) > 5000) { ws.windowAt = now; ws.count = 0; }
  if (++ws.count > 60) return ws.close();
  let m;
  try { m = JSON.parse(raw); } catch { return; }
  if (!m || typeof m !== 'object' || !Object.hasOwn(handlers, m.t) || (!ws.h && m.t !== 'hello')) return;
  handlers[m.t](ws, m);
}
export const onNoktaClose = detach;
export function sweepNokta(now = Date.now()) {
  for (const [id, r] of rooms) if (!r.socks.size && now - r.seen > DAY) rooms.delete(id);
}
export const noktaRooms = rooms;
