// Turnuva maçları: PGN ayırma, çalışılan hatla karşılaştırma ve Lichess yayınları. Ekran kodu buraya girmez.
import { LINES } from './course.js';

export const splitGames = (text) => text.replace(/\r/g, '').trim().split(/\n\s*\n(?=\[)/).filter((g) => g.startsWith('['));
export const tagsOf = (pgn) => Object.fromEntries([...pgn.matchAll(/^\[(\w+) "(.*)"\]\s*$/gm)].map(([, k, v]) => [k, v.replace(/\\(.)/g, '$1')]));

// "Carlsen, Magnus" -> "Magnus Carlsen"
export const personName = (n = '') => (!n || n === '?' ? 'Bilinmiyor' : n.split(',').map((s) => s.trim()).reverse().join(' ').trim());
export function courseOf(tags) {
  const [, letter, n] = /^([A-E])(\d\d)/.exec(tags.ECO ?? '') ?? [];
  if ((letter === 'D' && n >= 6 && n <= 69) || /^(Queen's Gambit|Slav|Semi-Slav)/.test(tags.Opening ?? '')) return 'Vezir Gambiti';
  if ((letter === 'C' && n >= 50 && n <= 59) || /^Italian Game/.test(tags.Opening ?? '')) return 'İtalyan Açılışı';
  return null;
}
// Maçın en uzun süre birlikte gittiği hat
export function sharedLine(sans) {
  let best = { line: null, plies: 0 };
  for (const line of LINES) {
    let i = 0;
    while (i < line.moves.length && line.moves[i][0] === sans[i]) i++;
    if (i > best.plies) best = { line, plies: i };
  }
  return best;
}

const API = 'https://lichess.org/api/broadcast';
async function get(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw Object.assign(new Error(`Lichess ${res.status}`), { status: res.status });
  return res;
}
export function roundsOf(top) {
  const rows = [...(top.active ?? []), ...(top.past?.currentPageResults ?? [])].filter((r) => r?.tour && r?.round);
  const list = rows.map(({ tour, round }) => ({
    id: round.id, tour: tour.name, round: round.name, live: !!round.ongoing,
    waiting: !round.ongoing && !round.finishedAt && !round.finished, startsAt: round.startsAt,
  }));
  return list.filter((r, i) => !r.waiting && list.findIndex((o) => o.id === r.id) === i).sort((a, b) => b.live - a.live);
}
export const loadRounds = async () => roundsOf(await (await get(`${API}/top`)).json());
export const loadRound = async (id) => splitGames(await (await get(`${API}/round/${encodeURIComponent(id)}.pgn?clocks=false&comments=false`)).text());
