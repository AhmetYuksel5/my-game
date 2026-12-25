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

// Hamamcan+ (hamamcan3d): 2026 hamam böceği viral akımından gerçek replikler, karakter ses kişilikleri ve efekt etiketleri
//   voice/replyVoice : muhittin | komutan | diva | duktur | deli | panik | motorcu
//   cue/replyCue     : lululu | duktur | diva | komutan | motor | otobus
//   avatar/replyAvatar: kart/kaynak simge adı (balonda mini portre)
export const HAMAMCAN_PLUS_QUIPS = {
  siper: {
    say: ['Kafanı kaldırma Muhittin!', 'Siper al, terlik geliyor!'],
    reply: ['Emret komutanım!', null],
    voice: 'komutan', replyVoice: 'muhittin', avatar: 'stat-soldiers', replyAvatar: 'card-acemi',
  },
  temel: {
    say: ['Harcı bol koy Muhittin!', 'Sağlam yap, otobüs geçecek!'],
    voice: 'komutan', cue: 'otobus', avatar: 'stat-builders',
  },
  barikat: {
    say: ['Divalar bariyer açmaz canım!', 'Özel alan, yaklaşma ezik!'],
    reply: ['Ezik, sen diva değilsin!', 'Alt tarafı bi bariyer!'],
    voice: 'diva', replyVoice: 'muhittin', cue: 'diva', avatar: 'card-ankakusu', replyAvatar: 'card-okcu',
  },
  devsirme: {
    say: ['Duvardan çaldık, kata koyduk.', 'Kimse görmedi, makarayız abi!'],
    voice: 'muhittin', avatar: 'card-yagmaci',
  },
  burc: {
    say: ['Bize de bir oda ayırsınlar!', 'Bir kat daha çıkak, kim görecek?'],
    reply: ['Biz de bu evin sakinleriyiz!', 'Ruhsat mı? O ne?'],
    voice: 'muhittin', replyVoice: 'muhittin', avatar: 'card-cirak', replyAvatar: 'card-okcu',
  },
  cirak: {
    say: ['Usta çay var mı? B12 düştü!', 'Usta, bu tuğla kendi düştü!'],
    reply: ['B12 diyince de Muhittin ya!', 'Harcı bol koy Muhittin!'],
    voice: 'muhittin', replyVoice: 'komutan', avatar: 'card-cirak', replyAvatar: 'stat-soldiers',
  },
  mancinik: {
    say: ['Numara 45, hayırlı olsun!', 'Kurban olduğum şuraya bi terlik!'],
    reply: ['Anne yapmaaa!', 'Duktur yok mu duktuuur?!'],
    voice: 'komutan', replyVoice: 'panik', replyCue: 'duktur', avatar: 'card-okcu', replyAvatar: 'card-kundakci',
  },
  tassur: {
    say: ['Gel de geç bakalım!', 'Bu duvara terlik işlemez!'],
    voice: 'komutan', avatar: 'stat-soldiers',
  },
  ickale: {
    say: ['Ek bina da tamam, koğuş hazır!', 'Vaka sayısı arttı, kat çıktık!'],
    voice: 'duktur', avatar: 'card-kahin',
  },
  saray: {
    say: ['Maşallah, tam vaka hastanesi!', 'Bize de bir oda ayırsınlar!'],
    reply: ['Duktur yok mu duktuuur?!', 'Sıra numarası alabiliyor muyuz?'],
    voice: 'duktur', replyVoice: 'panik', replyCue: 'duktur', avatar: 'card-kahin', replyAvatar: 'card-kundakci',
  },

  okcu: {
    say: ['Terliği yedin mi gülüm?', '45 numara geliyor, kaçma!', 'Otobüste yer kapma terliği!'],
    reply: ['Anne yapmaaa!', 'Antenime geldi, duktur!', null],
    voice: 'muhittin', replyVoice: 'panik', cue: 'otobus', avatar: 'card-okcu', replyAvatar: 'card-kundakci',
  },
  mizrakci: {
    say: ['Ev sahibi yine süpürgeyle geldi!', 'Süpür süpür bitmiyor bunlar!'],
    reply: ['Biz de bu evin sakinleriyiz!', 'Yavaş ol, antenim gitti!'],
    voice: 'komutan', replyVoice: 'muhittin', avatar: 'card-mizrakci', replyAvatar: 'card-okcu',
  },
  akinci: {
    say: ['Makarayız abi, caddedeyiz abi!', 'Acemiyim lülülü, açılın!', 'Sipariş geldi, kapıyı aç!'],
    reply: ['Motorcu yine kaldırıma çıktı!', 'Kasktan antenlerin fırlamış!', 'Biz bir şey söylemedik ki!'],
    voice: 'motorcu', replyVoice: 'muhittin', cue: 'motor', avatar: 'card-akinci', replyAvatar: 'card-okcu',
  },
  boluk: {
    say: ['Bölük dikkaaat! Antenler havaya!', 'B12 diyince de Muhittin ya!'],
    reply: ['Emret komutanım! Lülülü!', 'Komutanım benim B12 bitik!'],
    voice: 'komutan', replyVoice: 'muhittin', cue: 'komutan', avatar: 'stat-soldiers', replyAvatar: 'card-acemi',
  },
  acemi: {
    say: ['Komutanım B12 düşük, unuttum!', 'Emret komutanım, iki miydi?', 'Acemiyim lülülü!'],
    reply: ['B12 diyince de Muhittin ya!', 'Antenleri düzelt Muhittin!', 'Sıraya geç, gülme!'],
    voice: 'muhittin', replyVoice: 'komutan', cue: 'komutan', avatar: 'card-acemi', replyAvatar: 'stat-soldiers',
  },
  hucum: {
    say: ['Hücuuuum! Caddedeyiz abi!', 'Makarayız abi, saldırın!'],
    reply: ['Duktur yok mu duktuuur?!', 'Işığı kapat, kaçııın!'],
    voice: 'komutan', replyVoice: 'panik', cue: 'komutan', replyCue: 'duktur', avatar: 'card-hucum', replyAvatar: 'card-kundakci',
  },
  kundakci: {
    say: ['Ben ampulüm! Lülülülü!', 'Lülü lü lügg! Işık benim!', 'Adam ölüyor! Lülülülü!'],
    reply: ['Duktur yok mu duktuuur?!', 'Bunu kim taburcu etti?!', 'Deli gömleğini getirin!'],
    voice: 'deli', replyVoice: 'panik', cue: 'lululu', replyCue: 'duktur', avatar: 'card-kundakci', replyAvatar: 'card-kahin',
  },
  yagmaci: {
    say: ['Dün gece ev sahibi bizi gördü!', 'Dolapta ne varsa alın, makarayız!'],
    reply: ['Biz de bu evin sakinleriyiz!', 'Bize de bir oda ayırsınlar!'],
    voice: 'muhittin', replyVoice: 'muhittin', avatar: 'card-yagmaci', replyAvatar: 'card-okcu',
  },
  lagimci: {
    say: ['Tüpçüüü! Kapıya bırakıyorum.', 'Makarayız abi, tüp geldi!'],
    reply: ['Biz tüp istemedik!', 'Duktur yok mu, patlayacak!'],
    voice: 'motorcu', replyVoice: 'panik', replyCue: 'duktur', avatar: 'card-lagimci', replyAvatar: 'card-kundakci',
  },
  dev: {
    say: ['Kurban olduğum, buraları aydınlat!', 'Yiğidim, buraları bi aydınlat!', 'Kirvem, şuraları bi aydınlat!'],
    reply: ['Duktur yok mu duktuuur?!', 'Adam ölüyor! Duktur yok mu?!', 'Lülülülü! Işık geldi!'],
    voice: 'komutan', replyVoice: 'panik', cue: 'komutan', replyCue: 'duktur', avatar: 'card-dev', replyAvatar: 'card-kundakci',
  },

  tasbuyusu: {
    say: ['Günde üç tuğla, tok karnına.', 'Vaka defterine tuğla yazdım.'],
    voice: 'duktur', avatar: 'card-kahin',
  },
  demirbuyusu: {
    say: ['Sabah akşam birer terlik.', 'Acil terlik reçetesi yazdım.'],
    voice: 'duktur', avatar: 'card-kahin',
  },
  kristalbuyusu: {
    say: ['Damardan B12 verdik, rahatladı!', 'Serum takıldı, lülülü bitti.'],
    reply: ['Şimdi hatırladım komutanım!', 'Duktur elin hafifmiş!'],
    voice: 'duktur', replyVoice: 'muhittin', avatar: 'card-kahin', replyAvatar: 'card-acemi',
  },
  toz: {
    say: ['Yıkım kararı var abi!', 'Kaçak kata zabıta geldi!'],
    reply: ['Tapusu var bunun, tapusu!', 'Biz de bu evin sakinleriyiz!'],
    voice: 'komutan', replyVoice: 'muhittin', avatar: 'stat-soldiers', replyAvatar: 'card-cirak',
  },
  pas: {
    say: ['Terliğin koptu gülüm!', 'Numara 45 yarı yolda kaldı!'],
    reply: ['Daha yeni almıştım!', 'Diva terliğiydi o!'],
    voice: 'muhittin', replyVoice: 'diva', avatar: 'card-okcu', replyAvatar: 'card-ankakusu',
  },
  karanlik: {
    say: ['İlacın bitmiş, geçmiş olsun.', 'B12 stokları tükendi!'],
    reply: ['Duktur yok mu duktuuur?!', 'İlacım nerdeee?! Lülülülü!'],
    voice: 'duktur', replyVoice: 'panik', replyCue: 'lululu', avatar: 'card-kahin', replyAvatar: 'card-kundakci',
  },
  kahin: {
    say: ['Duktur geldi, vaka defteri nerde?', 'Sıradaki! İlacını içtin mi?', 'Taburcu edicez seni Muhittin.'],
    reply: ['Duktur yok mu duktuuur?!', 'Ben iyiyim duktur, lülülülü!', 'B12 yaz duktur, B12!'],
    voice: 'duktur', replyVoice: 'deli', cue: 'duktur', replyCue: 'lululu', avatar: 'card-kahin', replyAvatar: 'card-kundakci',
  },
  ejderha: {
    say: ['Uçuyorum leeen! Lülülülü!', 'Kanat açtım, caddedeyiz abi!'],
    reply: ['Bu uçuyor! Duktur yok mu?!', 'Kaçın, üstümüze geliyor!'],
    voice: 'deli', replyVoice: 'panik', cue: 'lululu', replyCue: 'duktur', avatar: 'card-ejderha', replyAvatar: 'card-kundakci',
  },
  ankakusu: {
    say: ['Ben divayım! Divalar yemek yapmaz!', 'Ben divayım canım, yol ver!', 'Divalar hesap ödemez aşkım!'],
    reply: ['Ezik, sen diva değilsin!', 'Yemekte ne var dedik ya!', 'Pembe tüyüne bak hele!'],
    voice: 'diva', replyVoice: 'muhittin', cue: 'diva', avatar: 'card-ankakusu', replyAvatar: 'card-okcu',
  },
  lanet: {
    say: ['Pıst pıst! Geçmiş olsun.', 'İlaçlama ekibi geldi!'],
    reply: ['Duktur yok mu duktuuur?!', 'Adam ölüyor! Duktur yok mu?!'],
    voice: 'duktur', replyVoice: 'panik', replyCue: 'duktur', avatar: 'card-lanet', replyAvatar: 'card-kundakci',
  },
  at: {
    say: [null, 'Bu ne ya, at gitsin!', 'B12 düşük, bunu niye tuttum?', 'Divalar bunu oynamaz!', 'Lülülü, gönder gitsin!'],
    voice: 'muhittin', avatar: 'card-okcu',
  },
};
