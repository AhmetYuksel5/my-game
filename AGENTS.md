# Ajanlar için proje kuralları

Kule Yarışı: iki kişilik (veya bilgisayara karşı), online, sıra tabanlı kart oyunu. Node.js sunucu + sade HTML/CSS/JS. Derleme adımı yoktur.

## Dosyalar
- `public/cards.js`: kart ve kaynak tanımları. Sunucu ve tarayıcı ortak kullanır. Yeni kart buraya eklenir.
- `public/game.js`: oyun kuralları; sunucu ve tarayıcı ortak kullanır. Ağ ve ekran kodu buraya girmez.
- `public/bot.js`: bilgisayar oyuncusunun hamle seçimi. Yalnızca kendi elini ve görünen değerleri kullanır.
- `public/solo.js`: bilgisayara karşı oyun; tarayıcıda döner, sunucuya bağlanmaz.
- `server/rooms.js`: odalar, katılma, yeniden bağlanma.
- `server/index.js`: web sunucusu ve WebSocket.
- `public/client.js`, `public/settings.js`, `public/style.css`: ekran, tercihler, görünüm.
- `public/themes.js`: 8 tema, varsayılan Hamamcan+ (`hamamcan3d`). Hamamcan+ simgeleri `tools/make-hamamcan3d.js` ile üretilir; SVG'leri elle düzeltme. Kule, duvar, tuğla, silah ve iksir görselleri ve `public/logo.webp`: `tools/render-kule.cjs`, sonra `tools/pack-art.py`. Bir tema simge klasörünü, arayüz renklerini, yapı biçimini (`kind`) ve çizim dilini (`style`, `solid`) birlikte belirler. Renkleri CSS'e veya çizimlere elle yazma, temadan al.
- `public/quips.js`: Hamamcan temasının konuşma balonu lafları. Yalnızca videolarda gerçekten geçen laflar yazılır, laf uydurma. Hamamcan bir hamam **böceğidir**; hamam/banyo ögesi kullanma, dünyası hastane, asker ve mutfaktır. Kadın karakter kullanma.
- `public/figures2d.js`: 2B kule, sur, figür ve arka plan çizimleri; `public/view2d.js` bunları sahneye yerleştirir.
- `public/view3d.js`: aynı savaş alanının 3B (three.js) çizimi. 2B ile aynı arayüzü sunar; yeni figür ikisine de eklenir.
- `public/effects.js`: kart animasyonları. Kart `anim` alanıyla seçer; animasyonlar hep soldan sağa yazılır, rakip için aynalanır.
- `public/sound.js`: ses motoru ve her animasyonun ses zamanları (`CUES`, `IMPACT`). Yeni animasyona ses de eklenir; test denetler. Sesler `public/sounds/` içinde, `tools/make-sounds.py` ile üretilir (`docs/SESLER.md`).
- `public/config.js`: GitHub Pages'in bağlanacağı sunucu adresi. `tools/yayinla.sh`: Cloud Run kurulumu.
- `public/icons/<tema>/`: temanın 38 simgesi. Yeni kart eklenince her temaya simgesi de eklenir. Denetim: `node tools/check-icons.js <klasör>`
- `public/nokta/`: Nokta Kuşatma, aynı sunucuyu kullanan ikinci oyun (`/nokta/`). `rules.js` ortak kurallar, `server/nokta.js` odalar ve hamle denetimi (`/nokta-ws`).
- `public/satranc/`: Kare Kare, satranç koordinat ve açılış çalışması (`/satranc/`). Sunucusuz çalışır, ilerleme tarayıcıda durur. `course.js` açılış hatları ve tekrar düzeni; yeni hat buraya eklenir, `test/satranc.test.js` kurallı olduğunu denetler. `pgn.js` turnuva maçları ve Lichess yayınları, `maclar.pgn` hazır maçlar. `vendor/` hazır alınmıştır, elle değiştirme (`vendor/KAYNAK.md`). Bu klasör GPL-3.0'dır; kodunu diğer oyunlara taşıma.

## Komutlar
- `npm install`, `npm run dev` (http://localhost:8080), `npm test`

## Kurallar
- Online oyunda hamleleri her zaman sunucu doğrular. Tarayıcıdan gelen bilgiye güvenme.
- Açık her WebSocket Cloud Run'a ücret yazdırır. Sunucuya yalnızca online oyun için bağlan; giriş ekranını veya bilgisayara karşı oyunu sunucuya bağlama.
- Rakibin elini veya desteyi tarayıcıya gönderme; `viewFor` yalnızca görülebilecek bilgiyi verir.
- Oyuncu adlarını ekrana `textContent` ile yaz, `innerHTML` kullanma.
- Kural değişikliğine test ekle. Göndermeden önce `npm test` geçmeli.
- Arayüz metinleri Türkçe. Telefonda hem dik hem yatay ekranda dene.
- Başka oyunların görsel, ses veya isimlerini kopyalama; içerik özgün olsun.
- Şifre ve anahtarları depoya koyma. Depo herkese açık.

## Git
- Yan dal açma; testler (`npm test`) geçtikten sonra değişiklikleri doğrudan `main` dalına gönder.
