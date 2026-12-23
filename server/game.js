// Oyun kuralları. Ağ veya ekran bilgisi içermez; bu yüzden kolayca test edilir.
import { CARDS, PRODUCTION } from '../public/cards.js';

export const HAND_SIZE = 8;
export const WIN_CASTLE = 100;
const START = {
  builders: 2, bricks: 5, soldiers: 2, weapons: 5, mages: 2, crystals: 5, castle: 30, fence: 10,
};

export class RuleError extends Error {}

function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function createGame({ starter = 0, rng = Math.random } = {}) {
  let id = 0;
  const deck = Object.entries(CARDS).flatMap(([key, card]) =>
    Array.from({ length: card.copies }, () => ({ id: ++id, key })));
  const game = {
    rng,
    deck: shuffle(deck, rng),
    pile: [],
    players: [0, 1].map(() => ({ stats: { ...START }, hand: [] })),
    turn: starter,
    winner: null,
    last: null,
    moves: 0,
  };
  for (const p of game.players) {
    while (p.hand.length < HAND_SIZE) p.hand.push(draw(game));
  }
  return game;
}

function draw(game) {
  if (!game.deck.length) {
    game.deck = shuffle(game.pile, game.rng);
    game.pile = [];
  }
  return game.deck.pop();
}

function change(stats, stat, delta) {
  const min = stat in PRODUCTION ? 1 : 0; // üreticiler 1'in altına inmez
  stats[stat] = Math.max(min, stats[stat] + delta);
}

function applyEffect(effect, me, foe) {
  if (effect.attack) {
    const blocked = Math.min(foe.fence, effect.attack);
    change(foe, 'fence', -blocked);
    change(foe, 'castle', blocked - effect.attack);
  } else if (effect.steal) {
    for (const res of Object.values(PRODUCTION)) {
      const taken = Math.min(foe[res], effect.steal);
      change(foe, res, -taken);
      change(me, res, taken);
    }
  } else {
    change(effect.who === 'self' ? me : foe, effect.stat, effect.delta);
  }
}

export function canPlay(stats, key) {
  const [res, amount] = CARDS[key].cost;
  return stats[res] >= amount;
}

// Kartın bedelini öder ve etkilerini iki tarafın değerlerine uygular
export function playCard(key, me, foe) {
  const [res, amount] = CARDS[key].cost;
  change(me, res, -amount);
  for (const effect of CARDS[key].effects) applyEffect(effect, me, foe);
}

// action: 'play' kartı oynar, 'discard' kartı atar. İkisi de sırayı bitirir.
export function act(game, seat, action, cardId) {
  if (game.winner !== null) throw new RuleError('Oyun bitti.');
  if (game.turn !== seat) throw new RuleError('Sıra sende değil.');
  const player = game.players[seat];
  const slot = player.hand.findIndex((c) => c.id === cardId);
  if (slot < 0) throw new RuleError('Bu kart elinde yok.');
  const card = player.hand[slot];
  const foeSeat = 1 - seat;
  const foe = game.players[foeSeat];

  if (action === 'play') {
    if (!canPlay(player.stats, card.key)) throw new RuleError('Kaynağın yetmiyor.');
    playCard(card.key, player.stats, foe.stats);
  } else if (action !== 'discard') {
    throw new RuleError('Geçersiz hamle.');
  }

  game.pile.push(card);
  player.hand[slot] = draw(game);
  game.last = { key: card.key, seat, action };
  game.moves++;

  if (foe.stats.castle <= 0 || player.stats.castle >= WIN_CASTLE) {
    game.winner = seat;
    return;
  }
  game.turn = foeSeat;
  for (const [producer, res] of Object.entries(PRODUCTION)) {
    change(foe.stats, res, foe.stats[producer]);
  }
}

// Bir oyuncunun görmesine izin verilen bilgiler: rakibin eli ve deste gizli kalır.
export function viewFor(game, seat) {
  return {
    me: { stats: game.players[seat].stats, hand: game.players[seat].hand },
    foe: { stats: game.players[1 - seat].stats },
    myTurn: game.winner === null && game.turn === seat,
    result: game.winner === null ? null : game.winner === seat ? 'win' : 'lose',
    last: game.last && { key: game.last.key, action: game.last.action, mine: game.last.seat === seat },
    moves: game.moves,
  };
}
