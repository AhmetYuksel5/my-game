import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSolo } from '../public/solo.js';
import { canPlay } from '../public/game.js';

// Sunucusuz oyunu sonuna kadar oynar; stopAfter verilirse o kadar hamlede bırakır
function playOut(options = {}, stopAfter = Infinity) {
  let saved;
  return new Promise((resolve, reject) => {
    const messages = [];
    const solo = createSolo({
      name: 'Ali', delay: 0, ...options,
      save: (game) => { saved = game && JSON.parse(JSON.stringify(game)); },
      deliver: (msg) => {
        messages.push(msg);
        if (msg.t === 'error') return reject(new Error(msg.message));
        const { game } = msg;
        if (game.result || game.moves >= stopAfter) return resolve({ solo, messages, saved, last: msg });
        if (!game.myTurn) return;
        const card = game.me.hand.find((c) => canPlay(game.me.stats, c.key));
        solo.send({ t: 'move', action: card ? 'play' : 'discard', card: (card ?? game.me.hand[0]).id });
      },
    });
  });
}

test('bilgisayara karşı oyun sunucusuz başlar ve biter', async () => {
  const { messages, last, solo } = await playOut();
  assert.equal(messages[0].foe.name, 'Bilgisayar');
  assert.deepEqual(Object.keys(messages[0].game.foe), ['stats']); // rakibin eli ekrana gitmez
  assert.ok(['win', 'lose'].includes(last.game.result));
  solo.stop();
});

test('saklanan oyun kaldığı yerden sürer', async () => {
  const first = await playOut({}, 6);
  first.solo.stop();
  const { messages } = await playOut({ saved: first.saved });
  assert.equal(messages[0].game.moves, first.last.game.moves);
  assert.deepEqual(messages[0].game.me, first.last.game.me);
});

test('kural dışı hamle reddedilir, durdurulan oyun susar', async () => {
  const got = [];
  const solo = createSolo({ name: 'Ali', save() {}, deliver: (m) => got.push(m), delay: 0 });
  solo.send({ t: 'move', action: 'play', card: 9999 });
  await new Promise((r) => setTimeout(r, 30));
  assert.ok(got.some((m) => m.t === 'error'));
  solo.stop();
  const { length } = got;
  solo.send({ t: 'move', action: 'play', card: 9999 });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(got.length, length);
});
