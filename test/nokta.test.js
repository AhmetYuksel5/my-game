import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanBackup, noktaRooms, onNoktaClose, onNoktaMessage } from '../server/nokta.js';
import { PAGES, build, contour, matchOf, replay, score, step } from '../public/nokta/rules.js';

const at = (w, x, y) => y * w + x;
const player = (pid) => {
  const ws = { readyState: 1, got: [], send(s) { this.got.push(JSON.parse(s)); }, close() {} };
  ws.do = (m) => { onNoktaMessage(ws, JSON.stringify(m)); return ws.got.at(-1); };
  ws.last = (t) => ws.got.filter((m) => m.t === t).at(-1);
  ws.do({ t: 'hello', pid: pid.repeat(20) });
  return ws;
};
function table() {
  const a = player('a'), b = player('b');
  a.do({ t: 'make', name: 'Ali' });
  const { id } = a.last('room').doc;
  b.do({ t: 'join', id, name: 'Veli' });
  a.do({ t: 'start', lv: 0 });
  return { a, b, id };
}
const play = (ws, x, y) => { const { match } = ws.last('room').doc; ws.do({ t: 'move', m: match.id, n: match.mv.length, i: at(8, x, y) }); };

test('dört nokta ortadaki rakibi kuşatır', () => {
  const g = build(0, 2, true);
  for (const [x, y] of [[3, 3], [3, 2], [0, 0], [2, 3], [1, 0], [4, 3], [2, 0], [3, 4]]) assert.ok(step(g, at(8, x, y)));
  assert.equal(score(g, 1), 1);
  assert.deepEqual(new Set(g.polys[0].loop), new Set([at(8, 3, 2), at(8, 2, 3), at(8, 4, 3), at(8, 3, 4)]));
  assert.equal(step(g, at(8, 3, 3)), false);
});
test('kuşatılmış boşluğa giren nokta kaybedilir', () => {
  const g = build(0, 1, true);
  for (const [x, y] of [[3, 2], [0, 0], [2, 3], [1, 0], [4, 3], [2, 0], [3, 4], [3, 3]]) step(g, at(8, x, y));
  assert.equal(score(g, 1), 1);
});
test('kenara dayanan çizgi kuşatma sayılmaz', () => {
  const g = build(0, 2, true);
  for (const [x, y] of [[0, 3], [0, 2], [7, 7], [1, 3], [7, 6], [0, 4]]) step(g, at(8, x, y));
  assert.equal(score(g, 1), 0);
});
test('her sayfa kurulur, yedekten aynı tahta çıkar', () => {
  PAGES.forEach((_, lv) => {
    const g = build(lv, 1), m = matchOf(g, 'x', 1, [0, 0, 0]);
    assert.deepEqual(replay(m).blot, g.blot);
    assert.equal(m.gold.length, PAGES[lv][5]);
  });
  assert.equal(typeof contour, 'function');
});
test('sunucu sırası olmayanın ve dolu yerin hamlesini reddeder', () => {
  const { a, b } = table();
  play(b, 1, 1); assert.equal(b.last('room').bad, true);
  play(a, 1, 1); assert.equal(b.last('room').doc.match.mv.length, 1);
  play(b, 1, 1); assert.equal(b.last('room').bad, true);
  b.do({ t: 'move', m: b.last('room').doc.match.id, n: 1, i: -1 }); assert.equal(b.last('room').bad, true); // süresiz sayfada pas yok
});
test('üçüncü kişi giremez, gizli kimlik kimseye gitmez', () => {
  const { a, id } = table(), c = player('c');
  c.do({ t: 'join', id, name: 'Can' });
  assert.match(c.last('err').m, /dolu/);
  assert.ok(!JSON.stringify(a.got).includes('b'.repeat(20)));
});
test('pes eden kaybeder, sonraki sayfa gelir, kilitli sayfa başlamaz', () => {
  const { a, b } = table();
  a.do({ t: 'quit' });
  const { doc } = b.last('room');
  assert.deepEqual([doc.wins[2], doc.won[0], doc.xp[2], doc.first], [1, 2, 5, 1]);
  a.do({ t: 'start', lv: 5 }); assert.equal(a.last('room').doc.match.lv, 0);
  a.do({ t: 'start', lv: 1 }); assert.equal(a.last('room').doc.match.lv, 1);
});
test('sunucu sıfırlansa da oda telefondaki yedekten döner', () => {
  const { a, b, id } = table();
  const old = structuredClone(a.last('room').doc);
  play(a, 2, 2); const fresh = structuredClone(a.last('room').doc);
  onNoktaClose(a); onNoktaClose(b); noktaRooms.clear();
  const a2 = player('a'), b2 = player('b'), c = player('c');
  c.do({ t: 'hello', pid: 'c'.repeat(20), room: id, backup: fresh }); assert.ok(c.last('gone'));
  b2.do({ t: 'hello', pid: 'b'.repeat(20), room: id, backup: old });
  a2.do({ t: 'hello', pid: 'a'.repeat(20), room: id, backup: fresh });
  assert.equal(b2.last('room').doc.match.mv.length, 1);
  assert.equal(cleanBackup({ id: 'ABCDE', p1: { id: 'x' } }), null);
});
