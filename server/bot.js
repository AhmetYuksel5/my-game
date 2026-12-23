// Bilgisayar oyuncusu. Yalnızca kendi elini ve ekranda herkesin gördüğü değerleri kullanır;
// rakibin eline ve desteye bakmaz.
import { CARDS, PRODUCTION } from '../public/cards.js';
import { canPlay, playCard, WIN_CASTLE } from './game.js';

// Bir tarafın durumu kaç puan eder
function strength(s) {
  let score = s.castle + Math.min(s.fence, 30) * 0.6;
  if (s.castle < 20) score -= (20 - s.castle) * 1.2; // yıkılmaya yakınken savunma öne geçer
  for (const [producer, res] of Object.entries(PRODUCTION)) {
    score += Math.sqrt(s[producer]) * 16 + Math.min(s[res], 40) * 0.35;
  }
  return score;
}

function gain(stats, foeStats, key) {
  const me = { ...stats };
  const foe = { ...foeStats };
  playCard(key, me, foe);
  if (foe.castle <= 0 || me.castle >= WIN_CASTLE) return Infinity;
  return strength(me) - strength(foe) - strength(stats) + strength(foeStats);
}

// Elde tutmaya değer mi: getirisi yüksek ve kaynağı yakında yetecek kart değerlidir
function keepValue(stats, foeStats, key) {
  const [res, amount] = CARDS[key].cost;
  const producer = Object.keys(PRODUCTION).find((p) => PRODUCTION[p] === res);
  const wait = Math.max(0, amount - stats[res]) / stats[producer];
  return gain({ ...stats, [res]: Math.max(stats[res], amount) }, foeStats, key) / (1 + wait);
}

const best = (list, score) => list.reduce((a, b) => (score(b) > score(a) ? b : a));

export function chooseMove(hand, stats, foeStats) {
  const playable = hand.filter((c) => canPlay(stats, c.key));
  if (playable.length) {
    const card = best(playable, (c) => gain(stats, foeStats, c.key));
    if (gain(stats, foeStats, card.key) > 0) return { action: 'play', card: card.id };
  }
  return { action: 'discard', card: best(hand, (c) => -keepValue(stats, foeStats, c.key)).id };
}
