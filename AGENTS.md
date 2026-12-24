# Ajanlar için proje kuralları

Kale Kapışması: iki kişilik (veya bilgisayara karşı), online, sıra tabanlı kart oyunu. Node.js sunucu + sade HTML/CSS/JS. Derleme adımı yoktur.

## Dosyalar
- `public/cards.js`: kart ve kaynak tanımları. Sunucu ve tarayıcı ortak kullanır. Yeni kart buraya eklenir.
- `server/game.js`: oyun kuralları. Ağ ve ekran kodu buraya girmez.
- `server/bot.js`: bilgisayar oyuncusunun hamle seçimi. Yalnızca kendi elini ve görünen değerleri kullanır.
- `server/rooms.js`: odalar, katılma, yeniden bağlanma.
- `server/index.js`: web sunucusu ve WebSocket.
- `public/client.js`, `public/settings.js`, `public/style.css`: ekran, tercihler, görünüm.
- `public/view2d.js`, `public/view3d.js`: aynı savaş alanının 2B (SVG) ve 3B (three.js) çizimi. İkisi aynı arayüzü sunar; yeni figür ikisine de eklenir.
- `public/effects.js`: kart animasyonları. Kart `anim` alanıyla seçer; animasyonlar hep soldan sağa yazılır, rakip için aynalanır.
- `public/sound.js`: ses motoru ve her animasyonun ses zamanları (`CUES`, `IMPACT`). Yeni animasyona ses de eklenir; test denetler. Sesler `public/sounds/` içinde, `tools/make-sounds.py` ile üretilir (`docs/SESLER.md`).
- `public/config.js`: GitHub Pages'in bağlanacağı sunucu adresi. `tools/yayinla.sh`: Cloud Run kurulumu.
- `public/icons/`: simge setleri; adları `public/settings.js` içinde. Denetim: `node tools/check-icons.js <klasör>`
- `public/nokta/`: Nokta Kuşatma, aynı sunucuyu kullanan ikinci oyun (`/nokta/`). `rules.js` ortak kurallar, `server/nokta.js` odalar ve hamle denetimi (`/nokta-ws`).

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
