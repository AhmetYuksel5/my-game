// Bilgisayara karşı oyun tarayıcıda döner: sunucuya bağlanmaz, bu yüzden ücretsizdir ve beklemeden açılır.
// Sunucuyla aynı mesajları üretir (server/rooms.js, broadcast); ekran ikisini ayırt etmez.
import { chooseMove } from './bot.js';
import { act, createGame, RuleError, viewFor } from './game.js';

const BOT_DELAY_MS = 2600; // oyuncunun kart animasyonu bitsin

// deliver: mesajı ekrana yollar   save: oyunu saklar (sayfa yenilenince sürsün)   saved: saklanan oyun
export function createSolo({ name, deliver, save, saved, delay = BOT_DELAY_MS }) {
  let starter = saved?.starter ?? Math.floor(Math.random() * 2);
  let game = saved ? { ...saved.game, rng: Math.random } : createGame({ starter });
  let timer;
  const player = saved?.name ?? name;

  let stopped = false;
  const push = (msg) => setTimeout(() => { if (!stopped) deliver(msg); }, 0);
  function publish() {
    save({ name: player, starter, game });
    push(structuredClone({
      t: 'state', code: '', token: '', name: player, rematch: false,
      foe: { name: 'Bilgisayar', online: true, rematch: false },
      game: viewFor(game, 0),
    }));
    clearTimeout(timer);
    if (game.winner !== null || game.turn !== 1) return;
    timer = setTimeout(() => {
      const [me, foe] = game.players;
      const move = chooseMove(foe.hand, foe.stats, me.stats);
      act(game, 1, move.action, move.card);
      publish();
    }, delay);
  }
  publish();

  return {
    send(msg) {
      if (msg.t === 'move') {
        try { act(game, 0, msg.action, msg.card); } catch (err) {
          if (!(err instanceof RuleError)) throw err;
          return void push({ t: 'error', message: err.message });
        }
      } else if (msg.t === 'rematch' && game.winner !== null) {
        starter = 1 - starter;
        game = createGame({ starter });
      } else return;
      publish();
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
      save(null);
    },
  };
}
