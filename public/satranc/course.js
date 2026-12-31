// Açılış dersleri ve çalışma düzeni. Ekran kodu buraya girmez.
// moves: [hamle, neden]. Beyaz çalışılır; siyahın hamleleri kendiliğinden oynanır.
export const COURSES = [
  { id: 'vezir', name: 'Vezir Gambiti', idea: 'c piyonunu öne sürüp siyahın d5 piyonunu merkezden çekmeye çalışırsın.', lines: [
    { id: 'qgd', name: 'Reddedilen gambit', eco: 'D66', moves: [
      ['d4', 'Merkezi tutar, c1 filinin yolunu açar.'],
      ['d5', 'Siyah da merkezde yer ister.'],
      ['c4', 'Vezir Gambiti. d5 piyonuna yandan baskı.'],
      ['e6', 'Siyah almaz, d5\'i destekler. Bedeli: c8 fili içeride kalır.'],
      ['Nc3', 'd5\'e baskıyı artırır.'],
      ['Nf6', 'Siyah d5\'i bir kez daha korur.'],
      ['Bg5', 'd5\'i koruyan atı vezire bağlar.'],
      ['Be7', 'Bağı çözer.'],
      ['e3', 'Fil dışarı çıktı, artık piyon zinciri kurulabilir. f1 filinin yolu açılır.'],
      ['O-O', 'Siyah şahını güvene alır.'],
      ['Nf3', 'Son atı da oyuna sokar, e5 karesini gözler.'],
      ['Nbd7', 'c5 veya e5 çıkışını hazırlar.'],
      ['Rc1', 'c sütunu ileride açılacak, kale şimdiden yerini alır.'],
      ['c6', 'd5\'i sağlamlaştırır.'],
      ['Bd3', 'h7\'ye bakar, rok atmaya hazırlanır.'],
      ['dxc4', 'Siyah, fil oynadıktan sonra alır ki sen ikinci kez oynayasın.'],
      ['Bxc4', 'Piyon geri alındı, taşların hepsi oyunda.'],
    ], plan: 'Rok at, sonra merkezde e4 çıkışını hazırla.' },
    { id: 'degisim', name: 'Değişim varyantı', eco: 'D36', moves: [
      ['d4', 'Merkezi tutar.'],
      ['d5', 'Siyah karşılık verir.'],
      ['c4', 'Vezir Gambiti.'],
      ['e6', 'Reddeder.'],
      ['Nc3', 'd5\'e baskı.'],
      ['Nf6', 'Korur.'],
      ['cxd5', 'Merkezdeki gerilimi hemen çözer. Planı belli, öğrenmesi kolay bir yol.'],
      ['exd5', 'Siyah piyonla geri alır, e sütunu yarı açılır.'],
      ['Bg5', 'f6 atını bağlar.'],
      ['Be7', 'Bağı çözer.'],
      ['e3', 'f1 filinin yolunu açar.'],
      ['c6', 'd5\'i sağlamlaştırır.'],
      ['Qc2', 'c8 filinin f5\'e çıkmasını zorlaştırır, h7\'ye bakar.'],
      ['Nbd7', 'Atı geliştirir.'],
      ['Bd3', 'Vezirle aynı çaprazda: hedef h7.'],
      ['O-O', 'Siyah rok atar.'],
      ['Nf3', 'Gelişim tamam, rok hazır.'],
    ], plan: 'Rok at. Sonra b4-b5 ile c6 piyonuna saldır; buna azınlık saldırısı denir.' },
    { id: 'kabul', name: 'Kabul edilen gambit', eco: 'D28', moves: [
      ['d4', 'Merkezi tutar.'],
      ['d5', 'Siyah karşılık verir.'],
      ['c4', 'Vezir Gambiti.'],
      ['dxc4', 'Siyah piyonu alır ama merkezi bırakır.'],
      ['Nf3', 'Acele yok, piyon kaçmıyor. Önce siyahın e5 çıkışını önler.'],
      ['Nf6', 'e4\'ü zorlaştırır.'],
      ['e3', 'Fil c4\'teki piyona saldırır.'],
      ['e6', 'Siyah gelişir, piyonu tutmaya çalışmaz.'],
      ['Bxc4', 'Piyonu geri aldın, filin de iyi yerde.'],
      ['c5', 'Siyah merkezine saldırır.'],
      ['O-O', 'Önce şah güvenliği.'],
      ['a6', 'b5 ile file saldırmayı hazırlar.'],
      ['Qe2', 'Kaleye d1\'i boşaltır, e4 çıkışını destekler.'],
    ], plan: 'Kaleyi d1\'e getir, e4 ile merkezi aç.' },
    { id: 'ceza', name: 'Piyonu bırakmazsa', eco: 'D20', moves: [
      ['d4', 'Merkezi tutar.'],
      ['d5', 'Siyah karşılık verir.'],
      ['c4', 'Vezir Gambiti.'],
      ['dxc4', 'Piyonu alır.'],
      ['e3', 'Fil c4\'e saldırır.'],
      ['b5', 'Hata: siyah piyonu elinde tutmak ister.'],
      ['a4', 'Zincirin köküne vur.'],
      ['c6', 'b5\'i korur.'],
      ['axb5', 'b5\'teki zinciri kırar.'],
      ['cxb5', 'Siyah geri alır, a8-h1 çaprazı boşaldı.'],
      ['Qf3', 'Vezir a8 kalesine saldırır. Siyah en az bir taş kaybeder.'],
    ], plan: 'Siyah atını c6\'ya koyup araya girerse vezirle atı alırsın, üstelik şah çekersin.' },
    { id: 'slav', name: 'Slav savunması', eco: 'D19', moves: [
      ['d4', 'Merkezi tutar.'],
      ['d5', 'Siyah karşılık verir.'],
      ['c4', 'Vezir Gambiti.'],
      ['c6', 'Slav: d5\'i korur, c8 filinin yolunu kapatmaz.'],
      ['Nf3', 'e5\'i gözler.'],
      ['Nf6', 'Siyah gelişir.'],
      ['Nc3', 'd5\'e baskı.'],
      ['dxc4', 'Şimdi alır, ardından b5 ile tutmak ister.'],
      ['a4', 'b5\'i engeller. Bu hattın en önemli hamlesi.'],
      ['Bf5', 'Fil dışarı çıkar, e4\'ü gözler.'],
      ['e3', 'Fil c4\'e saldırır.'],
      ['e6', 'Siyah gelişir.'],
      ['Bxc4', 'Piyon geri alındı.'],
      ['Bb4', 'c3 atını bağlar.'],
      ['O-O', 'Şah güvende, merkez oyunu başlar.'],
    ], plan: 'Veziri e2\'ye getirip e4\'ü hazırla ya da atı h4\'e oynayıp f5 filini rahatsız et.' },
  ] },
  { id: 'italyan', name: 'İtalyan Açılışı', idea: 'Hızlı gelişir, fili c4\'ten siyahın en zayıf karesi f7\'ye çevirirsin.', lines: [
    { id: 'pianissimo', name: 'Sakin İtalyan', eco: 'C54', moves: [
      ['e4', 'Merkezi tutar, vezirin ve filin yolunu açar.'],
      ['e5', 'Siyah karşılık verir.'],
      ['Nf3', 'Geliştirirken e5\'e saldırır.'],
      ['Nc6', 'e5\'i korur.'],
      ['Bc4', 'İtalyan. Fil f7\'ye bakar.'],
      ['Bc5', 'Siyah aynısını yapar.'],
      ['c3', 'İleride d4 oynamayı hazırlar.'],
      ['Nf6', 'e4\'e saldırır.'],
      ['d3', 'e4\'ü korur. Sakin ama sağlam.'],
      ['d6', 'e5\'i korur.'],
      ['O-O', 'Şah güvende.'],
      ['O-O', 'Siyah da rok atar.'],
      ['Re1', 'e4\'ü destekler, b1 atına f1 yolunu açar.'],
    ], plan: 'b1 atını d2-f1-g3 yoluyla şah kanadına taşı, sonra d4\'ü oyna.' },
    { id: 'ikiat', name: 'İki At: f7 saldırısı', eco: 'C57', moves: [
      ['e4', 'Merkezi tutar.'],
      ['e5', 'Siyah karşılık verir.'],
      ['Nf3', 'e5\'e saldırır.'],
      ['Nc6', 'Korur.'],
      ['Bc4', 'f7\'ye bakar.'],
      ['Nf6', 'İki At Savunması. e4\'e saldırır.'],
      ['Ng5', 'At ve fil birlikte f7\'ye saldırır.'],
      ['d5', 'Filin yolunu keser.'],
      ['exd5', 'Piyonu al.'],
      ['Nxd5', 'Riskli geri alış. Siyahın iyi yolu burada atı a5\'e oynamaktır.'],
      ['Nxf7', 'At feda edilir, şah dışarı çekilir.'],
      ['Kxf7', 'Şah almak zorunda; yoksa vezir veya kale gider.'],
      ['Qf3+', 'Şah çeker, aynı anda d5 atına saldırır.'],
      ['Ke6', 'Şah atı korumak için ortaya çıkar.'],
      ['Nc3', 'Bağlı d5 atına bir saldırgan daha ekler.'],
    ], plan: 'Rok at, d4 ile merkezi aç. Şah ortada kaldıkça saldırı sende.' },
  ] },
];
export const LINES = COURSES.flatMap((c) => c.lines.map((l) => ({ ...l, course: c.name, idea: c.idea })));

// ---- Aralıklı tekrar: ezberden hatasız geçilen hat giderek seyrekleşir ----
export const GAPS = [1, 3, 7, 14, 30];
export const dayOf = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / 864e5);

// p: {stage: biten aşama 0-3, box: kaçıncı aralık, due: tekrar günü}
export function passStage(p = { stage: 0, box: 0, due: 0 }, stage, errors, today) {
  if (stage < 3) return { ...p, stage: Math.max(p.stage, stage) };
  if (errors) return p.box ? { ...p, box: 1, due: today + 1 } : p; // ilk ezber hatasız olmadan sayılmaz
  if (p.box && today < p.due) return p; // günü gelmeden tekrar aralığı uzatmaz
  const box = Math.min(p.box + 1, GAPS.length);
  return { stage: 3, box, due: today + GAPS[box - 1] };
}
export const dueLines = (all, today) => LINES.filter((l) => all[l.id]?.box && all[l.id].due <= today);
export const nextNew = (all) => LINES.find((l) => !all[l.id]?.box);

// ---- Koordinat: zayıf kareler daha sık sorulur ----
export const SQUARES = [...'87654321'].flatMap((r) => [...'abcdefgh'].map((f) => f + r));
export const MAX = 4;
export const grade = (n = 0, ok) => (ok ? Math.min(n + 1, MAX) : Math.max(n - 2, 0));
export function pickSquare(levels, last, rnd = Math.random, from = SQUARES) {
  const pool = from.filter((s) => s !== last);
  const w = pool.map((s) => MAX + 1 - (levels[s] ?? 0));
  let x = rnd() * w.reduce((a, b) => a + b, 0);
  return pool.find((_, i) => (x -= w[i]) < 0) ?? pool.at(-1);
}

// Çalışılacak kareler: renk ve dilim süzgeci. Dilimler a1 köşesinden sayılır.
export const SPLITS = { 1: [1, 1], 2: [2, 1], 4: [2, 2], 8: [4, 2] }; // [yan yana, üst üste]
const at = (q) => [q.charCodeAt(0) - 97, q[1] - 1];
export const isDark = (q) => { const [f, r] = at(q); return (f + r) % 2 === 0; };
export function zoneOf(q, split) {
  const [cols, rows] = SPLITS[split], [f, r] = at(q);
  return Math.floor((f * cols) / 8) + cols * Math.floor((r * rows) / 8);
}
export const poolOf = ({ color = 'all', split = 1, zones = [] }) => SQUARES.filter((q) =>
  (color === 'all' || isDark(q) === (color === 'dark')) && (!zones.length || zones.includes(zoneOf(q, split))));

// Zorluk. Kolay: aynı harfte (c2, c5, c7…), sonra aynı sayıda (a4, f4, d4…) en çok 5 soru.
// Orta: her soruda yalnızca harf ya da yalnızca sayı değişir. Zor: herhangi bir kare.
export const RUN = 5;
export function makeAsker(pool, level) {
  let axis = 1, used = [], last;
  return (levels, rnd = Math.random) => {
    const pick = (from) => pickSquare(levels, last, rnd, from);
    let next;
    if (level === 'easy') {
      const line = used.length && used.length < RUN ? pool.filter((q) => q[axis] === last[axis] && !used.includes(q)) : [];
      if (line.length) next = pick(line); else { axis = 1 - axis; used = []; next = pick(pool); }
      used.push(next);
    } else {
      const near = level === 'medium' && last ? pool.filter((q) => q !== last && (q[0] === last[0] || q[1] === last[1])) : [];
      next = pick(near.length ? near : pool);
    }
    return (last = next);
  };
}
