# Ajanlar için proje kuralları

Kale Kapışması: iki kişilik, online, sıra tabanlı kart oyunu. Node.js sunucu + sade HTML/CSS/JS. Derleme adımı yoktur.

## Dosyalar
- `public/cards.js`: kart ve kaynak tanımları. Sunucu ve tarayıcı ortak kullanır. Yeni kart buraya eklenir.
- `server/game.js`: oyun kuralları. Ağ ve ekran kodu buraya girmez.
- `server/rooms.js`: odalar, katılma, yeniden bağlanma.
- `server/index.js`: web sunucusu ve WebSocket.
- `public/client.js`, `public/scene.js`, `public/style.css`: ekran, kale çizimi, görünüm.
- `art/icon-sets/`: aday simge setleri. Denetim: `node tools/check-icons.js <klasör>`

## Komutlar
- `npm install`, `npm run dev` (http://localhost:8080), `npm test`

## Kurallar
- Hamleleri her zaman sunucu doğrular. Tarayıcıdan gelen bilgiye güvenme.
- Rakibin elini veya desteyi tarayıcıya gönderme; `viewFor` yalnızca görülebilecek bilgiyi verir.
- Oyuncu adlarını ekrana `textContent` ile yaz, `innerHTML` kullanma.
- Kural değişikliğine test ekle. Göndermeden önce `npm test` geçmeli.
- Arayüz metinleri Türkçe. Telefonda hem dik hem yatay ekranda dene.
- Başka oyunların görsel, ses veya isimlerini kopyalama; içerik özgün olsun.
- Şifre ve anahtarları depoya koyma. Depo herkese açık.

## Git
- `main` dalına doğrudan gönderme. Son `main`'den `isim/konu` adında dal aç, küçük değişiklik yap, pull request aç.
