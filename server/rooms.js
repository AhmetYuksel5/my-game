// Odalar: iki oyuncuyu bir oyunda buluşturur ve bağlantı kopmalarını yönetir.
// Odalar bellekte tutulur; sunucu yeniden başlarsa süren oyunlar silinir.
import { randomInt, randomUUID } from 'node:crypto';
import { chooseMove } from '../public/bot.js';
import { act, createGame, RuleError, viewFor } from '../public/game.js';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // karışan 0/O ve 1/I yok
const MAX_ROOMS = 200;
const EMPTY_ROOM_MS = 10 * 60_000;
// Bilgisayar, oyuncunun kart animasyonu bitsin diye biraz bekler
const BOT_DELAY_MS = Number(process.env.BOT_DELAY_MS ?? 2600);

const MAX_LISTED = 20;

const rooms = new Map();
const lobby = new Set(); // giriş ekranındaki bağlantılar; oda listesi bunlara yollanır
let lastList = '[]';

const send = (ws, msg) => { if (ws?.readyState === 1) ws.send(JSON.stringify(msg)); };
const cleanName = (name) => String(name ?? '').trim().slice(0, 16) || 'Oyuncu';

function newCode() {
  let code;
  do code = Array.from({ length: 5 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
  while (rooms.has(code));
  return code;
}

// Rakip bekleyen, sahibi bağlı ve gizli olmayan odalar
function waitingRooms() {
  return [...rooms.values()]
    .filter((r) => r.listed && !r.game && r.players[0]?.ws)
    .slice(-MAX_LISTED).reverse()
    .map((r) => ({ code: r.code, name: r.players[0].name }));
}

function updateLobby() {
  const list = waitingRooms();
  const text = JSON.stringify(list);
  if (text === lastList) return;
  lastList = text;
  for (const ws of lobby) send(ws, { t: 'rooms', rooms: list });
}

function broadcast(room) {
  room.players.forEach((p, seat) => {
    const foe = room.players[1 - seat];
    send(p.ws, {
      t: 'state',
      code: room.code,
      listed: room.listed,
      token: p.token,
      name: p.name,
      foe: foe && { name: foe.name, online: foe.bot || !!foe.ws, rematch: foe.rematch },
      rematch: p.rematch,
      game: room.game && viewFor(room.game, seat),
    });
  });
}

function openRoom() {
  if (rooms.size >= MAX_ROOMS) throw new RuleError('Sunucu dolu, biraz sonra tekrar dene.');
  const room = { code: newCode(), players: [], game: null, listed: false, starter: randomInt(2), emptySince: null };
  rooms.set(room.code, room);
  return room;
}

// Sıra bilgisayardaysa kısa süre sonra onun yerine oynar
function scheduleBot(room) {
  const { game } = room;
  if (game.winner !== null || !room.players[game.turn].bot) return;
  setTimeout(() => {
    if (rooms.get(room.code) !== room || room.game !== game) return; // oda kapandı
    const { stats, hand } = game.players[game.turn];
    const move = chooseMove(hand, stats, game.players[1 - game.turn].stats);
    act(game, game.turn, move.action, move.card);
    broadcast(room);
  }, BOT_DELAY_MS);
}

function seatPlayer(room, ws, name) {
  const player = { token: randomUUID(), name: cleanName(name), ws, rematch: false, bot: false };
  room.players.push(player);
  lobby.delete(ws);
  ws.session = { room, player };
}

function leave(ws) {
  if (!ws.session) return;
  const { room, player } = ws.session;
  ws.session = null;
  rooms.delete(room.code);
  for (const p of room.players) {
    if (p === player || !p.ws) continue;
    p.ws.session = null;
    send(p.ws, { t: 'closed', message: `${player.name} oyundan ayrıldı.` });
  }
}

const handlers = {
  // Giriş ekranı: oda listesini yollar, değiştikçe yenisi gelir
  lobby(ws) {
    if (ws.session) return;
    lobby.add(ws);
    send(ws, { t: 'rooms', rooms: waitingRooms() });
  },
  create(ws, msg) {
    const room = openRoom();
    room.listed = msg.listed !== false;
    leave(ws);
    seatPlayer(room, ws, msg.name);
    broadcast(room);
  },
  // Tek kişilik oyun: ikinci koltuğa bilgisayar oturur
  solo(ws, msg) {
    const room = openRoom();
    leave(ws);
    seatPlayer(room, ws, msg.name);
    room.players.push({ token: randomUUID(), name: 'Bilgisayar', ws: null, rematch: false, bot: true });
    room.game = createGame({ starter: room.starter });
    broadcast(room);
    scheduleBot(room);
  },
  join(ws, msg) {
    const room = rooms.get(String(msg.code ?? '').trim().toUpperCase());
    if (!room) throw new RuleError('Bu kodla bir oda bulunamadı.');
    if (ws.session?.room === room) throw new RuleError('Zaten bu odadasın.');
    if (room.players.length > 1) throw new RuleError('Bu oda dolu.');
    leave(ws);
    seatPlayer(room, ws, msg.name);
    room.game = createGame({ starter: room.starter });
    broadcast(room);
  },
  // Sayfa yenilenince veya internet kopunca aynı koltuğa geri dönmek için
  resume(ws, msg) {
    const room = rooms.get(msg.code);
    const player = room?.players.find((p) => p.token === msg.token);
    if (!player) return send(ws, { t: 'closed', message: 'Önceki oyun artık açık değil.' });
    if (player.ws && player.ws !== ws) {
      player.ws.session = null;
      player.ws.close(4000, 'replaced');
    }
    player.ws = ws;
    ws.session = { room, player };
    lobby.delete(ws);
    room.emptySince = null;
    broadcast(room);
  },
  move(ws, msg) {
    const { room, player } = ws.session ?? {};
    if (!room?.game) throw new RuleError('Oyun henüz başlamadı.');
    act(room.game, room.players.indexOf(player), msg.action, msg.card);
    broadcast(room);
    scheduleBot(room);
  },
  rematch(ws) {
    const { room, player } = ws.session ?? {};
    if (!room?.game || room.game.winner === null) throw new RuleError('Oyun henüz bitmedi.');
    player.rematch = true;
    if (room.players.every((p) => p.bot || p.rematch)) {
      room.starter = 1 - room.starter;
      room.game = createGame({ starter: room.starter });
      for (const p of room.players) p.rematch = false;
      scheduleBot(room);
    }
    broadcast(room);
  },
  leave,
};

export function onMessage(ws, raw) {
  let msg;
  try { msg = JSON.parse(raw); } catch { return; }
  if (!msg || !Object.hasOwn(handlers, msg.t)) return;
  try {
    handlers[msg.t](ws, msg);
    updateLobby();
  } catch (err) {
    if (!(err instanceof RuleError)) console.error(err);
    send(ws, { t: 'error', message: err instanceof RuleError ? err.message : 'Bir hata oluştu.' });
  }
}

export function onClose(ws) {
  lobby.delete(ws);
  if (!ws.session) return;
  const { room, player } = ws.session;
  player.ws = null;
  if (room.players.every((p) => !p.ws)) room.emptySince = Date.now();
  broadcast(room);
  updateLobby();
}

export function sweepRooms(now = Date.now()) {
  for (const room of rooms.values()) {
    if (room.emptySince && now - room.emptySince > EMPTY_ROOM_MS) rooms.delete(room.code);
  }
}
