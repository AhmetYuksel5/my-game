// Hamamcan temasının konuşma balonları.
//   say   : kartı oynayanın lafı       reply : rakibin cevabı (isteğe bağlı)
// Birden çok laf varsa hamle sayısına göre sırayla çıkar; null o sefer susar.
//
// Buraya YALNIZCA hamam böceği videolarında gerçekten geçen laflar yazılır, laf uydurulmaz.
// Şu ankiler videoların başlık ve açıklamalarından alındı.
export const HAMAMCAN_QUIPS = {
  dev: {
    say: ['Yiğidim, buraları bi aydınlat hele!', 'Gülüm, buraları bi aydınlat hele!', 'Aslanım, buraları bir aydınlat hele!', 'Kurban olduğum, şuraları bi aydınlat hele!', 'İki gözüm, buraları aydınlat hele!', 'Kirvem, burayı aydınlat hele!'],
    reply: ['Doktor yok mu doktor?!'],
  },
  ankakusu: {
    say: ['Divalar yemek yapmaz.', 'Ben divayım, para vermem.', 'Ben divayım canım.', 'Ben divayım, yatarak giderim.', 'Divayım ben, diva!'],
    reply: [null, null, 'Ezik, sen diva değilsin!', null, null],
  },
  kahin: { say: ['Taburcu edicez.'] },
  lanet: { say: [null], reply: ['Doktor yok mu doktor?!'] },
};

// Hamamcan+ (hamamcan3d): yalnızca akımda gerçekten geçen replikler + karakter ses kişilikleri ve balon avatarları
//   voice/replyVoice : muhittin | komutan | diva | duktur | deli | panik | motorcu
//   cue/replyCue     : yalnızca özel mp3'ü olmayan kartlarda (komutan, diva, otobus, duktur)
//   avatar/replyAvatar: kart/kaynak simge adı (balonda mini portre)
export const HAMAMCAN_PLUS_QUIPS = {
  dev: {
    say: ['Yiğidim, buraları bi aydınlat hele!', 'Gülüm, buraları bi aydınlat hele!', 'Aslanım, buraları bir aydınlat hele!', 'Kurban olduğum, şuraları bi aydınlat hele!', 'İki gözüm, buraları aydınlat hele!', 'Kirvem, burayı aydınlat hele!'],
    reply: ['Doktor yok mu doktor?!', 'Doktor yok mu?! Adam ölüyor!'],
    voice: 'komutan', replyVoice: 'panik', avatar: 'card-dev', replyAvatar: 'card-kundakci',
  },
  ankakusu: {
    say: ['Divalar yemek yapmaz.', 'Ben divayım, para vermem.', 'Ben divayım canım.', 'Ben divayım, yatarak giderim.', 'Divayım ben, diva!'],
    reply: [null, null, 'Ezik, sen diva değilsin!', null, null],
    voice: 'diva', replyVoice: 'muhittin', avatar: 'card-ankakusu', replyAvatar: 'card-okcu',
  },
  kahin: {
    say: ['Taburcu edicez.'],
    reply: ['Doktor yok mu doktor?!'],
    voice: 'duktur', replyVoice: 'panik', avatar: 'card-kahin', replyAvatar: 'card-kundakci',
  },
  lanet: {
    say: [null],
    reply: ['Doktor yok mu doktor?!', 'Doktor yok mu?! Adam ölüyor!'],
    replyVoice: 'panik', replyAvatar: 'card-kundakci',
  },
  akinci: {
    say: ['Makarayız abi, caddedeyiz abi!'],
    voice: 'motorcu', avatar: 'card-akinci',
  },
  acemi: {
    say: [null],
    reply: ['B12 diyince de Muhittin ya!'],
    replyVoice: 'komutan', replyAvatar: 'stat-soldiers',
  },
  yagmaci: {
    say: ['Dün gece ev sahibi bizi yine gördü.'],
    reply: ['Biz de bu evin sakinleriyiz!'],
    voice: 'muhittin', replyVoice: 'muhittin', avatar: 'card-yagmaci', replyAvatar: 'card-okcu',
  },
  burc: {
    say: ['Bence artık bize de bir oda ayırsınlar!'],
    voice: 'muhittin', avatar: 'card-cirak',
  },
};
