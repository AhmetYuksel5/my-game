// Kart listesi. Hem sunucu hem tarayıcı bu dosyayı kullanır.
//
// Yeni kart eklemek için CARDS içine bir satır eklemek yeterlidir:
//   cost   : [kaynak, miktar]  kaynak: bricks | weapons | crystals
//   weight : ağırlıklı rastgele çekimde kartın çıkma ağırlığı
//   anim   : (isteğe bağlı) effects.js'teki animasyonun adı
//   text   : (isteğe bağlı) kartta yazan açıklama; yoksa effects'ten üretilir
//   effects:
//     { who: 'self' | 'enemy', stat, delta }  bir değeri artırır/azaltır
//     { attack: n }                           önce surdan, kalanı kaleden düşer
//     { steal: n }                            rakibin her kaynağından en çok n çalar

export const STATS = {
  builders: { name: 'Usta', icon: '👷' },
  bricks: { name: 'Tuğla', icon: '🧱' },
  soldiers: { name: 'Asker', icon: '🪖' },
  weapons: { name: 'Silah', icon: '⚔️' },
  mages: { name: 'Büyücü', icon: '🧙' },
  crystals: { name: 'Kristal', icon: '💎' },
  castle: { name: 'Kule', icon: '🏰' },
  fence: { name: 'Sur', icon: '🛡️' },
};

// Hangi üretici hangi kaynağı üretir
export const PRODUCTION = { builders: 'bricks', soldiers: 'weapons', mages: 'crystals' };

const self = (stat, delta) => ({ who: 'self', stat, delta });
const enemy = (stat, delta) => ({ who: 'enemy', stat, delta });

export const CARDS = {
  // Tuğla kartları
  siper: { name: 'Siper', icon: '🪵', cost: ['bricks', 1], weight: 3, effects: [self('fence', 3)] },
  temel: { name: 'Temel', icon: '🪨', cost: ['bricks', 1], weight: 3, effects: [self('castle', 2)] },
  barikat: { name: 'Barikat', icon: '🚧', cost: ['bricks', 3], weight: 3, effects: [self('fence', 6)] },
  devsirme: { name: 'Devşirme Taş', icon: '♻️', cost: ['bricks', 3], weight: 2, effects: [self('castle', 8), self('fence', -4)] },
  burc: { name: 'Burç', icon: '🗼', cost: ['bricks', 5], weight: 3, effects: [self('castle', 5)] },
  cirak: { name: 'Çırak', icon: '👷', cost: ['bricks', 8], weight: 3, anim: 'recruit', effects: [self('builders', 1)] },
  mancinik: { name: 'Mancınık', icon: '☄️', cost: ['bricks', 10], weight: 2, anim: 'catapult', effects: [self('castle', 8), enemy('castle', -4)] },
  tassur: { name: 'Taş Sur', icon: '🧱', cost: ['bricks', 12], weight: 2, effects: [self('fence', 22)] },
  ickale: { name: 'İç Kale', icon: '🏯', cost: ['bricks', 18], weight: 2, effects: [self('castle', 20)] },
  saray: { name: 'Saray', icon: '🕌', cost: ['bricks', 39], weight: 1, effects: [self('castle', 32)] },

  // Silah kartları
  okcu: { name: 'Okçu', icon: '🏹', cost: ['weapons', 1], weight: 3, anim: 'archers', effects: [{ attack: 2 }] },
  mizrakci: { name: 'Mızrakçı', icon: '🔱', cost: ['weapons', 2], weight: 3, anim: 'spears', effects: [{ attack: 3 }] },
  akinci: { name: 'Akıncı', icon: '🐎', cost: ['weapons', 2], weight: 3, anim: 'cavalry', effects: [{ attack: 4 }] },
  boluk: { name: 'Bölük', icon: '⚔️', cost: ['weapons', 4], weight: 3, anim: 'squad', effects: [{ attack: 6 }] },
  acemi: { name: 'Acemi Er', icon: '🪖', cost: ['weapons', 8], weight: 3, anim: 'recruit', effects: [self('soldiers', 1)] },
  hucum: { name: 'Hücum', icon: '📯', cost: ['weapons', 10], weight: 2, anim: 'charge', effects: [{ attack: 12 }] },
  kundakci: { name: 'Kundakçı', icon: '🔥', cost: ['weapons', 12], weight: 2, anim: 'arson', text: 'Rakip kaynak −4', effects: [enemy('bricks', -4), enemy('weapons', -4), enemy('crystals', -4)] },
  yagmaci: { name: 'Yağmacı', icon: '💰', cost: ['weapons', 15], weight: 2, anim: 'thief', effects: [{ steal: 5 }] },
  lagimci: { name: 'Lağımcı', icon: '🧨', cost: ['weapons', 18], weight: 2, anim: 'sapper', effects: [enemy('castle', -10)] },
  dev: { name: 'Dev', icon: '👹', cost: ['weapons', 28], weight: 1, anim: 'giant', effects: [{ attack: 32 }] },

  // Kristal kartları
  tasbuyusu: { name: 'Taş Büyüsü', icon: '✨', cost: ['crystals', 4], weight: 2, effects: [self('bricks', 8)] },
  demirbuyusu: { name: 'Demir Büyüsü', icon: '🗡️', cost: ['crystals', 4], weight: 2, effects: [self('weapons', 8)] },
  kristalbuyusu: { name: 'Kristal Pınarı', icon: '💎', cost: ['crystals', 4], weight: 2, effects: [self('crystals', 8)] },
  toz: { name: 'Toza Çevir', icon: '🌪️', cost: ['crystals', 4], weight: 1, effects: [enemy('bricks', -8)] },
  pas: { name: 'Pas', icon: '🟤', cost: ['crystals', 4], weight: 1, effects: [enemy('weapons', -8)] },
  karanlik: { name: 'Karanlık', icon: '🌑', cost: ['crystals', 4], weight: 1, effects: [enemy('crystals', -8)] },
  kahin: { name: 'Kâhin', icon: '🔮', cost: ['crystals', 8], weight: 3, anim: 'recruit', effects: [self('mages', 1)] },
  ejderha: { name: 'Ejderha', icon: '🐉', cost: ['crystals', 21], weight: 1, anim: 'dragon', effects: [{ attack: 25 }] },
  ankakusu: { name: 'Anka Kuşu', icon: '🦅', cost: ['crystals', 22], weight: 2, anim: 'phoenix', effects: [self('castle', 22)] },
  lanet: {
    name: 'Büyük Lanet', icon: '💀', cost: ['crystals', 30], weight: 1, anim: 'curse',
    text: 'Her şeyin +1\nRakibin −1',
    effects: Object.keys(STATS).flatMap((s) => [self(s, 1), enemy(s, -1)]),
  },
};

const signed = (n) => (n > 0 ? `+${n}` : `−${-n}`);

// stats: temanın kaynak adları (themes.js, words.stats)
export function describe(card, stats = {}) {
  if (card.text) return card.text;
  return card.effects
    .map((e) => {
      if (e.attack) return `Saldırı ${e.attack}`;
      if (e.steal) return `${e.steal}'er kaynak çal`;
      if (e.who === 'enemy' && e.stat === 'castle') return `Rakip ${signed(e.delta)}`; // kule asıl hedef, adı yazılmaz
      return `${e.who === 'enemy' ? 'Rakip ' : ''}${stats[e.stat] ?? STATS[e.stat].name} ${signed(e.delta)}`;
    })
    .join('\n');
}
