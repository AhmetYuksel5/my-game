import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Chess } from '../public/satranc/vendor/chess.js';
import { LINES, SQUARES, dueLines, grade, makeAsker, nextNew, passStage, pickSquare, poolOf } from '../public/satranc/course.js';
import { courseOf, personName, roundsOf, sharedLine, splitGames, tagsOf } from '../public/satranc/pgn.js';

test('bütün açılış hatları kurallı, beyazla biter ve her hamle açıklanır', () => {
  assert.equal(new Set(LINES.map((l) => l.id)).size, LINES.length);
  for (const l of LINES) {
    const g = new Chess();
    for (const [san, why] of l.moves) {
      assert.equal(g.move(san).san, san, `${l.id} ${san}`);
      assert.ok(why.length > 3);
    }
    assert.equal(l.moves.length % 2, 1, l.id);
    assert.ok(l.plan);
  }
});

test('hatasız tekrar aralığı uzatır, hata başa alır, erken tekrar saymaz', () => {
  let p = passStage(undefined, 1, 0, 100);
  p = passStage(p, 2, 3, 100);
  assert.deepEqual(p, { stage: 2, box: 0, due: 0 });
  assert.equal(passStage(p, 3, 1, 100).box, 0);
  p = passStage(p, 3, 0, 100);
  assert.deepEqual(p, { stage: 3, box: 1, due: 101 });
  assert.equal(passStage(p, 3, 0, 100), p);
  p = passStage(p, 3, 0, 101);
  assert.deepEqual([p.box, p.due], [2, 104]);
  p = passStage(p, 3, 2, 104);
  assert.deepEqual([p.box, p.due], [1, 105]);
  const all = { [LINES[0].id]: p };
  assert.equal(dueLines(all, 104).length, 0);
  assert.equal(dueLines(all, 105)[0].id, LINES[0].id);
  assert.equal(nextNew(all).id, LINES[1].id);
});

test('zayıf kare daha sık sorulur, aynı kare üst üste gelmez', () => {
  const levels = Object.fromEntries(SQUARES.map((s) => [s, 4]));
  levels.f5 = 0;
  let n = 0, i = 0;
  for (i = 0; i < 680; i++) if (pickSquare(levels, 'a1', () => (i + .5) / 680) === 'f5') n++;
  assert.ok(n > 40, String(n));
  for (i = 0; i < 100; i++) assert.notEqual(pickSquare({}, 'e4', () => i / 100), 'e4');
  assert.deepEqual([grade(4, true), grade(3, false), grade(0, false)], [4, 1, 0]);
});

test('renk ve dilim süzgeci doğru kareleri verir', () => {
  assert.equal(poolOf({}).length, 64);
  const dark = poolOf({ color: 'dark' });
  assert.equal(dark.length, 32);
  assert.ok(dark.includes('a1') && dark.includes('h8') && !dark.includes('h1'));
  assert.deepEqual(poolOf({ split: 8, zones: [0] }).sort(), ['a1', 'a2', 'a3', 'a4', 'b1', 'b2', 'b3', 'b4']);
  assert.ok(poolOf({ split: 4, zones: [3] }).every((q) => q[0] >= 'e' && q[1] >= '5'));
  for (let z = 0; z < 8; z++) assert.equal(poolOf({ split: 8, zones: [z], color: 'light' }).length, 4);
  const pool = poolOf({ split: 8, zones: [7], color: 'dark' });
  for (let i = 0; i < 50; i++) assert.ok(pool.includes(pickSquare({}, pool[0], () => i / 50, pool)));
});

test('hazır turnuva maçları açılır ve çalışılan açılışlardandır', () => {
  const games = splitGames(readFileSync(new URL('../public/satranc/maclar.pgn', import.meta.url), 'utf8'));
  assert.equal(games.length, 15);
  for (const g of games) {
    const c = new Chess();
    c.loadPgn(g);
    assert.ok(c.history().length > 40);
    assert.ok(courseOf(tagsOf(g)), tagsOf(g).White);
  }
});

test('Lichess turları ve maç başlıkları okunur', () => {
  const row = (id, round) => ({ tour: { id: 't', name: 'Kupa' }, round: { id, name: 'Tur 1', ...round } });
  const rounds = roundsOf({ active: [row('bekleyen', { startsAt: 9 }), row('canli', { ongoing: true })], past: { currentPageResults: [row('biten', { finishedAt: 5 }), row('canli', { ongoing: true })] } });
  assert.deepEqual(rounds.map((r) => [r.id, r.live]), [['canli', true], ['biten', false]]);
  const text = '[Event "A"]\n[White "Carlsen, Magnus"]\n[ECO "D37"]\n\n1. d4 d5 *\n\n\n[Event "B"]\n[White "X"]\n\n*\n';
  const games = splitGames(text);
  assert.equal(games.length, 2);
  assert.equal(personName(tagsOf(games[0]).White), 'Magnus Carlsen');
  assert.equal(courseOf(tagsOf(games[0])), 'Vezir Gambiti');
  assert.equal(courseOf(tagsOf(games[1])), null);
  assert.deepEqual(sharedLine(['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'cxd5', 'Nxd5']).plies, 7);
});

test('zorluk: kolay aynı sırada kalır, orta tek yön değiştirir', () => {
  let x = 7;
  const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647;
  for (const pool of [SQUARES, poolOf({ split: 8, zones: [2], color: 'dark' })]) {
    const mid = makeAsker(pool, 'medium');
    for (let i = 0, a = mid({}, rnd); i < 200; i++) {
      const b = mid({}, rnd);
      assert.ok(a !== b && (a[0] === b[0] || a[1] === b[1]), `${a} ${b}`);
      a = b;
    }
    const hard = makeAsker(pool, 'hard');
    for (let i = 0; i < 50; i++) assert.ok(pool.includes(hard({}, rnd)));
  }
  const easy = makeAsker(SQUARES, 'easy');
  for (let run = 0; run < 20; run++) {
    const five = Array.from({ length: 5 }, () => easy({}, rnd));
    assert.equal(new Set(five).size, 5);
    assert.equal(new Set(five.map((q) => q[run % 2])).size, 1, five.join());
  }
});
