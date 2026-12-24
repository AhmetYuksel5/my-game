// Hamamcan temasının konuşma balonları.
//   say   : kartı oynayanın lafı       reply : rakibin cevabı (isteğe bağlı)
// Birden çok laf varsa hamle sayısına göre sırayla çıkar; null o sefer susar.
//
// Buraya YALNIZCA hamam böceği videolarında gerçekten geçen laflar yazılır, laf uydurulmaz.
// Şu ankiler videoların başlık ve açıklamalarından alındı.
export const HAMAMCAN_QUIPS = {
  dev: {
    say: ['Yiğidim, buraları bi aydınlat hele!', 'Gülüm, buraları bi aydınlat hele!', 'Aslanım, buraları bir aydınlat hele!', 'Kurban olduğum, şuraları bi aydınlat hele!', 'İki gözüm, buraları aydınlat hele!', 'Kirvem, burayı aydınlat hele!'],
    reply: ['Duktur yok mu duktur?!'],
  },
  ankakusu: {
    say: ['Divalar yemek yapmaz.', 'Ben divayım, para vermem.', 'Ben divayım canım.', 'Ben divayım, yatarak giderim.', 'Divayım ben, diva!'],
    reply: [null, null, 'Ezik, sen diva değilsin!', null, null],
  },
  barikat: { say: ['Divalar bariyer açmazmış!'] },
  kundakci: { say: ['Ben ampulüm, lülülü!'] },
  kahin: { say: ['Taburcu edicez.'], reply: ['Lülülülü!'] },
  lanet: { say: [null], reply: ['Duktur yok mu duktur?!'] },
};
