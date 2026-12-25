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

// Hamamcan+ (hamamcan3d): yalnızca akımda gerçekten geçen replikler + karakter ses kişilikleri ve balon avatarları
//   voice/replyVoice : muhittin | komutan | diva | duktur | deli | panik | motorcu
//   cue/replyCue     : yalnızca özel mp3'ü olmayan kartlarda (komutan, diva, otobus, duktur)
//   avatar/replyAvatar: kart/kaynak simge adı (balonda mini portre)
export const HAMAMCAN_PLUS_QUIPS = {
  dev: {
    say: ['Yiğidim, buraları bi aydınlat hele!', 'Gülüm, buraları bi aydınlat hele!', 'Aslanım, buraları bir aydınlat hele!', 'Kurban olduğum, şuraları bi aydınlat hele!', 'İki gözüm, buraları aydınlat hele!', 'Kirvem, burayı aydınlat hele!'],
    reply: ['Duktur yok mu duktur?!', 'Doktor yok mu?! Adam ölüyor!'],
    voice: 'komutan', replyVoice: 'panik', avatar: 'card-dev', replyAvatar: 'card-kundakci',
  },
  ankakusu: {
    say: ['Divalar yemek yapmaz.', 'Ben divayım, para vermem.', 'Ben divayım canım.', 'Ben divayım, yatarak giderim.', 'Divayım ben, diva!'],
    reply: [null, null, 'Ezik, sen diva değilsin!', null, null],
    voice: 'diva', replyVoice: 'muhittin', avatar: 'card-ankakusu', replyAvatar: 'card-okcu',
  },
  barikat: {
    say: ['Divalar bariyer açmazmış!'],
    reply: ['Ezik, sen diva değilsin!'],
    voice: 'diva', replyVoice: 'muhittin', cue: 'diva', avatar: 'card-ankakusu', replyAvatar: 'card-okcu',
  },
  kundakci: {
    say: ['Ben ampulüm, lülülü!', 'Lülü lü lügg!'],
    reply: ['Duktur yok mu duktur?!', 'Doktor yok mu?! Adam ölüyor!'],
    voice: 'deli', replyVoice: 'panik', avatar: 'card-kundakci', replyAvatar: 'card-kahin',
  },
  kahin: {
    say: ['Taburcu edicez.'],
    reply: ['Lülülülü!', 'Duktur yok mu duktur?!'],
    voice: 'duktur', replyVoice: 'deli', avatar: 'card-kahin', replyAvatar: 'card-kundakci',
  },
  lanet: {
    say: [null],
    reply: ['Duktur yok mu duktur?!', 'Doktor yok mu?! Adam ölüyor!'],
    replyVoice: 'panik', replyAvatar: 'card-kundakci',
  },
  akinci: {
    say: ['Makarayız abi, caddedeyiz abi!', 'Acemiyim lülülü!'],
    voice: 'motorcu', avatar: 'card-akinci',
  },
  acemi: {
    say: ['Acemiyim lülülü!', null],
    reply: ['B12 diyince de Muhittin ya!'],
    voice: 'muhittin', replyVoice: 'komutan', cue: 'komutan', avatar: 'card-acemi', replyAvatar: 'stat-soldiers',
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
