# Yayınlama

Oyun iki parçadır:
- **Sayfa:** GitHub Pages'te durur. Adresi: https://ahmetyuksel5.github.io/my-game/
- **Sunucu:** Google Cloud Run'da çalışır, iki oyuncuyu birbirine bağlar. GitHub Pages sunucu çalıştıramaz.

Bunları yalnızca depo sahibi yapar.

## 1. Sunucu (Google Cloud)
1. [Cloud Shell](https://shell.cloud.google.com)'i aç ve terminale yapıştır:

```
[ -d my-game ] || git clone https://github.com/AhmetYuksel5/my-game.git; bash my-game/tools/yayinla.sh
```

2. İzin penceresi çıkarsa onayla, sorunca faturalandırma hesabının numarasını yaz.
3. Sonda yazan `https://….run.app` adresini kopyala. Oyun bu adresten de açılır.

Komut oyuna özel yeni bir proje açar, diğer projelere dokunmaz. Güncellemek için aynı komut tekrar çalıştırılır.

## 2. Sayfa (GitHub Pages)
1. Depoda **Settings → Pages → Source** için **GitHub Actions** seç.
2. Sunucu adresini `public/config.js` içindeki `SERVER` alanına yaz ve `main`'e birleştir. Sayfa kendiliğinden güncellenir.

## Bilinmesi gerekenler
- **Sunucu tek kopya çalışmalıdır** (`--max-instances=1`). Odalar bellekte durur; ikinci kopyada oyuncular birbirini bulamaz.
- **Sunucuyu güncellemek süren oyunları bitirebilir.** Kimse oynamıyorken yap. Yalnızca sayfayı güncellemek oyunları bitirmez.
- Kart veya kural değişince sayfa ve sunucu birlikte güncellenmelidir; ikisi de `public/cards.js` dosyasını kullanır.
- Kimse yokken sunucu kapanır, ilk bağlantı birkaç saniye sürebilir. Açık kalan her oyun sekmesi sunucuyu çalışır tutar ve ücretlendirilen süreye yazılır. Güncel kota ve fiyatlar: https://cloud.google.com/run/pricing
- [Bütçe uyarısı](https://console.cloud.google.com/billing/budgets) kurmak iyi olur. Uyarı e-posta gönderir, harcamayı durdurmaz.
- Kalıcı üyelik, puan tablosu veya çok sayıda oyuncu için Firestore ya da Redis gerekir.
