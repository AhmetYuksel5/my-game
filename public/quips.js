// Hamamcan temasının konuşma balonları. Yalnızca görünür, kuralları etkilemez.
//   say   : kartı oynayanın lafı       reply : rakibin cevabı (isteğe bağlı)
// Birden çok laf varsa hamle sayısına göre sırayla çıkar; null o sefer susar.
// Kaynak: Türkiye'deki hamam böceği videosu akımında dönen laflar ve onlara uydurduklarımız.
export const HAMAMCAN_QUIPS = {
  siper: { say: ['Kafanı kaldırma gülüm!', null] },
  temel: { say: ['Harcı bol koy, harcı!', null] },
  barikat: { say: ['Bariyeri indir, geçiş yok!'], reply: ['Divalar bariyer açmaz!'] },
  devsirme: { say: ['Duvardan çaldık, kata koyduk.'] },
  burc: { say: ['Bir kat daha çıkak, kim görecek?', 'Ruhsat mı? O ne?'] },
  cirak: { say: ['Usta, çay var mı?', 'Usta, bu tuğla kendi düştü!'] },
  mancinik: { say: ['Numara 45, hayırlı olsun!'], reply: ['Anne yapmaaa!'] },
  tassur: { say: ['Gel de geç bakalım!'] },
  ickale: { say: ['Ek bina da tamam!'] },
  saray: { say: ['Maşallah, şehir hastanesi gibi!'], reply: ['Sıra numarası alabiliyor muyuz?'] },

  okcu: { say: ['Terliği yedin mi gülüm?', 'Al sana terlik!', 'Kaçma kaçma, acımayacak!'] },
  mizrakci: { say: ['Süpür süpür bitmiyor bunlar!'], reply: [null, 'Yavaş ol, antenim gitti!'] },
  akinci: { say: ['Siparişiniz geldi, kapıyı açın!'], reply: ['Ben bir şey söylemedim ki!'] },
  boluk: { say: ['Bölük, dikkaaat! Antenler havaya!'] },
  acemi: { say: ['Emret komutanım!', 'Komutanım B12 düşük, ne emretmiştiniz?'] },
  hucum: { say: ['Hücuuuum!'], reply: ['Işığı kapat, kaçııın!'] },
  kundakci: { say: ['Ben ampulüm! Lülülülü!'], reply: ['Bunu kim taburcu etti?'] },
  yagmaci: { say: ['Dolapta ne varsa alın!', 'Işık yandı, kaçııın!'], reply: ['Akşamki dolmalarım!'] },
  lagimci: { say: ['Tüpçüüü! Kapıya bırakıyorum.'], reply: ['Biz tüp istemedik!'] },
  dev: {
    say: ['Yiğidim, buraları bi aydınlat hele!', 'Kirvem, şuraları bi aydınlat hele!', 'İki gözüm, buraları bi aydınlat hele!'],
    reply: ['Duktur yok mu duktuuur?!'],
  },

  tasbuyusu: { say: ['Günde üç tuğla, tok karnına.'] },
  demirbuyusu: { say: ['Sabah akşam birer terlik.'] },
  kristalbuyusu: { say: ['Damardan verdik, rahatladı.'] },
  toz: { say: ['Yıkım kararı var abi.'], reply: ['Tapusu var bunun, tapusu!'] },
  pas: { say: ['Terliğin koptu gülüm.'], reply: ['Daha yeni almıştım!'] },
  karanlik: { say: ['İlacın bitmiş, geçmiş olsun.'], reply: ['İlacım nerdeee?!'] },
  kahin: { say: ['Duktur geldi, sıradaki!', 'Taburcu edicez seni.'], reply: [null, 'Lülülülü!'] },
  ejderha: { say: ['Uçuyorum leeen!'], reply: ['Bu uçuyor! UÇUYOOOR!'] },
  ankakusu: {
    say: ['Ben divayım canım, yol ver!', 'Divalar yemek yapmaz!', 'Ben divayım, para vermem!'],
    reply: ['Ezik, sen diva değilsin!', 'Yemekte ne var dedik ya!', 'Hesabı kim ödeyecek?'],
  },
  lanet: { say: ['Pıst pıst! Geçmiş olsun.'], reply: ['Duktur yok mu duktur?!'] },
  at: { say: [null, 'Bu ne ya, at gitsin!', null, null, 'Bunu kim koydu elime?'] }, // kart atınca
};
