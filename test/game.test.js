import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARDS, STATS, describe } from '../public/cards.js';
import { ANIMATIONS, animationName } from '../public/effects.js';
import { chooseMove } from '../server/bot.js';
import { act, canPlay, createGame, HAND_SIZE, pickCard, RuleError, viewFor } from '../server/game.js';

// Oyuncunun ilk kartını istenen kart yapar ve bol kaynak verir
function setup(key, me = {}, foe = {}) {
  const game = createGame({ starter: 0 });
  Object.assign(game.players[0].stats, { bricks: 50, weapons: 50, crystals: 50 }, me);
  Object.assign(game.players[1].stats, foe);
  game.players[0].hand[0].key = key;
  return { game, me: game.players[0].stats, foe: game.players[1].stats, play: () => act(game, 0, 'play', game.players[0].hand[0].id) };
}

test('kart tanımları geçerli', () => {
  for (const [key, card] of Object.entries(CARDS)) {
    assert.ok(['bricks', 'weapons', 'crystals'].includes(card.cost[0]), key);
    assert.ok(card.weight > 0 && card.effects.length > 0, key);
    for (const e of card.effects) assert.ok(e.attack || e.steal || (e.stat in STATS && e.delta), key);
    assert.ok(describe(card), key);
    assert.ok(animationName(card) in ANIMATIONS, key);
  }
});

test('saldırı önce suru, sonra kaleyi vurur', () => {
  const { me, foe, play } = setup('hucum', {}, { fence: 5, castle: 30 });
  play();
  assert.equal(foe.fence, 0);
  assert.equal(foe.castle, 23);
  assert.equal(me.weapons, 40);
});

test('hırsızlık rakipte olandan fazlasını alamaz', () => {
  const { me, foe, play } = setup('yagmaci', {}, { bricks: 3, weapons: 9, crystals: 0 });
  play();
  assert.deepEqual([me.bricks, me.weapons, me.crystals], [53, 40, 50]);
  assert.deepEqual([foe.bricks, foe.weapons, foe.crystals], [2, 6, 2]); // kalan + sıra başı üretim 2
});

test('üreticiler 1in altına inmez', () => {
  const { foe, play } = setup('lanet', {}, { builders: 1 });
  play();
  assert.equal(foe.builders, 1);
});

test('kale 100 olunca veya rakip kale yıkılınca oyun biter', () => {
  const build = setup('ickale', { castle: 85 });
  build.play();
  assert.equal(viewFor(build.game, 0).result, 'win');
  const raze = setup('lagimci', {}, { castle: 10 });
  raze.play();
  assert.equal(viewFor(raze.game, 1).result, 'lose');
  assert.throws(() => act(raze.game, 1, 'discard', raze.game.players[1].hand[0].id), /bitti/);
});

test('kural dışı hamleler reddedilir ve durumu değiştirmez', () => {
  const { game, me } = setup('saray', { bricks: 5 });
  const before = { ...me };
  assert.throws(() => act(game, 0, 'play', game.players[0].hand[0].id), /yetmiyor/);
  assert.throws(() => act(game, 1, 'discard', game.players[1].hand[0].id), /Sıra/);
  assert.throws(() => act(game, 0, 'play', game.players[1].hand[0].id), /elinde yok/);
  assert.throws(() => act(game, 0, 'hile', game.players[0].hand[0].id), /Geçersiz/);
  assert.deepEqual(me, before);
  assert.equal(game.turn, 0);
});

test('rakibin eli görünümde yer almaz', () => {
  assert.deepEqual(Object.keys(viewFor(createGame(), 0).foe), ['stats']);
});

test('kartlar ağırlıklarına göre rastgele çekilir', () => {
  const keys = Object.keys(CARDS);
  assert.equal(pickCard(() => 0), keys[0]);
  assert.equal(pickCard(() => 0.999999), keys[keys.length - 1]);
  const totalWeight = Object.values(CARDS).reduce((n, c) => n + c.weight, 0);
  const counts = Object.fromEntries(keys.map((k) => [k, 0]));
  // Eşit aralıklı örneklemeyle her kartın tam ağırlığı kadar seçildiği doğrulanır
  for (let i = 0; i < totalWeight; i++) {
    counts[pickCard(() => (i + 0.5) / totalWeight)]++;
  }
  for (const [key, card] of Object.entries(CARDS)) {
    assert.equal(counts[key], card.weight, key);
  }
});

test('elden çıkan kart hemen geri gelmez', () => {
  for (let i = 0; i < 50; i++) {
    const game = createGame();
    const gone = [[], []];
    for (let n = 0; n < 40; n++) {
      const seat = game.turn;
      const { key, id } = game.players[seat].hand[n % HAND_SIZE];
      act(game, seat, 'discard', id);
      gone[seat].push(key);
      const fresh = game.players[seat].hand[n % HAND_SIZE].key;
      assert.ok(!gone[seat].slice(-6).includes(fresh), fresh);
    }
  }
});

test('rastgele oynanan oyunlar biter ve ellerde her zaman geçerli benzersiz kartlar olur', () => {
  for (let i = 0; i < 200; i++) {
    const game = createGame({ starter: i % 2 });
    while (game.winner === null) {
      const p = game.players[game.turn];
      const card = p.hand.find((c) => canPlay(p.stats, c.key));
      act(game, game.turn, card ? 'play' : 'discard', (card ?? p.hand[0]).id);
      const hands = game.players.flatMap((q) => q.hand);
      assert.equal(new Set(hands.map((c) => c.id)).size, HAND_SIZE * 2);
      assert.ok(hands.every((c) => c.key in CARDS));
      assert.ok(game.players.every((q) => q.hand.length === HAND_SIZE));
      assert.ok(game.players.every((q) => new Set(q.hand.map((c) => c.key)).size === HAND_SIZE), 'elde aynı karttan iki tane var');
      assert.ok(game.moves < 5000, 'oyun bitmiyor');
    }
  }
});

test('bilgisayar kazandıran kartı oynar, kural dışına çıkmaz', () => {
  const { game } = setup('lagimci', {}, { castle: 10 });
  const [me, foe] = game.players;
  assert.deepEqual(chooseMove(me.hand, me.stats, foe.stats), { action: 'play', card: me.hand[0].id });
  Object.assign(me.stats, { bricks: 0, weapons: 0, crystals: 0 });
  assert.equal(chooseMove(me.hand, me.stats, foe.stats).action, 'discard');
});

test('bilgisayar, eline geleni oynayan rakibi çoğunlukla yener', () => {
  let wins = 0;
  for (let i = 0; i < 300; i++) {
    const game = createGame({ starter: i % 2 });
    while (game.winner === null) {
      const p = game.players[game.turn];
      let move;
      if (game.turn === 0) move = chooseMove(p.hand, p.stats, game.players[1].stats);
      else {
        const card = p.hand.find((c) => canPlay(p.stats, c.key));
        move = { action: card ? 'play' : 'discard', card: (card ?? p.hand[0]).id };
      }
      act(game, game.turn, move.action, move.card);
      assert.ok(game.moves < 5000, 'oyun bitmiyor');
    }
    wins += game.winner === 0;
  }
  assert.ok(wins > 195, `${wins}/300`);
});

test('Büyük Lanet 45 kristalle oynanır, 44 ile reddedilir', () => {
  const low = setup('lanet', { crystals: 44 });
  assert.throws(() => low.play(), RuleError);
  const { game, me, play } = setup('lanet', { crystals: 45 });
  play();
  assert.equal(me.crystals, 1); // 45 öder, kartın etkisiyle 1 alır
  assert.equal(game.turn, 1);
});
