import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import WebSocket from 'ws';

process.env.PORT = '0';
process.env.BOT_DELAY_MS = '5';
const { server } = await import('../server/index.js');
let port;
before(async () => {
  if (!server.listening) await once(server, 'listening');
  port = server.address().port;
});
after(() => { server.closeAllConnections(); server.close(); setImmediate(() => process.exit()); });

async function client() {
  const ws = new WebSocket(`ws://localhost:${port}/ws`);
  const queue = [];
  const waiters = [];
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw);
    waiters.length ? waiters.shift()(msg) : queue.push(msg);
  });
  await once(ws, 'open');
  return {
    ws,
    send: (msg) => ws.send(JSON.stringify(msg)),
    next: () => (queue.length ? queue.shift() : new Promise((r) => waiters.push(r))),
  };
}

test('iki oyuncu buluşur, oynar, kopan geri döner, üçüncü giremez', { timeout: 10_000 }, async () => {
  const a = await client();
  a.send({ t: 'create', name: 'Ali' });
  const room = await a.next();
  assert.equal(room.game, null);

  const b = await client();
  b.send({ t: 'join', code: room.code.toLowerCase(), name: 'Ayşe' });
  let sa = await a.next();
  let sb = await b.next();
  assert.equal(sa.foe.name, 'Ayşe');
  assert.notEqual(sa.game.myTurn, sb.game.myTurn);

  const c = await client();
  c.send({ t: 'join', code: room.code, name: 'Can' });
  assert.match((await c.next()).message, /dolu/);

  const [active, view, idle, idleView] = sa.game.myTurn ? [a, sa, b, sb] : [b, sb, a, sa];
  idle.send({ t: 'move', action: 'discard', card: idleView.game.me.hand[0].id });
  assert.match((await idle.next()).message, /Sıra/);
  active.send({ t: 'move', action: 'discard', card: view.game.me.hand[0].id });
  sa = await a.next();
  sb = await b.next();
  assert.equal(sa.game.moves, 1);

  b.ws.terminate();
  assert.equal((await a.next()).foe.online, false);
  const b2 = await client();
  b2.send({ t: 'resume', code: sb.code, token: sb.token });
  assert.deepEqual((await b2.next()).game, sb.game);
  assert.equal((await a.next()).foe.online, true);

  b2.send({ t: 'leave' });
  assert.equal((await a.next()).t, 'closed');
});

test('bilgisayara karşı oyun biter ve tekrar başlar', { timeout: 20_000 }, async () => {
  const a = await client();
  a.send({ t: 'solo', name: 'Ali' });
  let s = await a.next();
  assert.deepEqual(s.foe, { name: 'Bilgisayar', online: true, rematch: false });
  while (!s.game.result) {
    if (s.game.myTurn) a.send({ t: 'move', action: 'discard', card: s.game.me.hand[0].id });
    const { moves } = s.game;
    s = await a.next();
    assert.equal(s.game.moves, moves + 1);
  }
  assert.equal(s.game.result, 'lose');
  a.send({ t: 'rematch' });
  s = await a.next();
  assert.equal(s.game.moves, 0);
  assert.equal(s.game.result, null);

  const b = await client(); // dolu odaya üçüncü kişi giremez
  b.send({ t: 'join', code: s.code, name: 'Can' });
  assert.match((await b.next()).message, /dolu/);
  a.send({ t: 'leave' });
});

test('bekleyen odalar listelenir; gizli, dolu ve sahibi kopan oda görünmez', { timeout: 10_000 }, async () => {
  const seen = await client();
  seen.send({ t: 'lobby' });
  assert.deepEqual((await seen.next()).rooms, []);

  const hidden = await client();
  hidden.send({ t: 'create', name: 'Gizli', listed: false });
  assert.equal((await hidden.next()).listed, false);

  const a = await client();
  a.send({ t: 'create', name: 'Ali' });
  const room = await a.next();
  assert.equal(room.listed, true);
  assert.deepEqual((await seen.next()).rooms, [{ code: room.code, name: 'Ali' }]);

  a.ws.terminate();
  assert.deepEqual((await seen.next()).rooms, []);
  const a2 = await client();
  a2.send({ t: 'resume', code: room.code, token: room.token });
  await a2.next();
  const { rooms } = await seen.next();
  assert.equal(rooms.length, 1);

  const b = await client();
  b.send({ t: 'lobby' });
  assert.equal((await b.next()).rooms.length, 1);
  b.send({ t: 'join', code: rooms[0].code, name: 'Can' });
  assert.ok((await b.next()).game);
  assert.deepEqual((await seen.next()).rooms, []);
  b.send({ t: 'leave' });
  hidden.send({ t: 'leave' });
});

test('bozuk mesajlar sunucuyu düşürmez, klasör dışı dosya okunmaz', async () => {
  const a = await client();
  a.ws.send('{bozuk');
  a.ws.send('null');
  a.send({ t: 'constructor' });
  a.send({ t: 'join', code: 'YOKYO' });
  assert.match((await a.next()).message, /bulunamadı/);
  assert.equal((await fetch(`http://localhost:${port}/`)).status, 200);
  assert.equal((await fetch(`http://localhost:${port}/..%2fpackage.json`)).status, 404);
});
