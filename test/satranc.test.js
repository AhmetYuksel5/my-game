import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Chess } from '../public/satranc/vendor/chess.js';
import { LINES, SQUARES, dueLines, grade, nextNew, passStage, pickSquare } from '../public/satranc/course.js';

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
