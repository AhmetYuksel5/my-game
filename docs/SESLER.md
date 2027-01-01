# Sesler

`public/sounds/` içindeki bütün sesler ve müzik ("Surların dibinde") bu oyun için özgün olarak üretildi. Hazır kayıt, örnek paketi veya başka oyundan ses yoktur; lisans gerektiren bir kaynak kullanılmadı. Hepsi `tools/make-sounds.py` içindeki tariflerden hesaplanır.

- Üretmek: `pip install numpy scipy` (isteğe bağlı `numba`), sonra `python3 tools/make-sounds.py` (tek ses için adını ekle). ffmpeg gerekir.
- Ölçmek: `python3 tools/make-sounds.py --rapor` (süre, tepe, yükseklik, boyut).
- Sesler uzun oynayışta yormaması için yumuşak, tok ve kısa tutulur; çınlayan zil, bozuk para, bağırtı veya abartılı fanfar efektleri kullanılmaz.
- Hamamcan+ temasına özel yumuşak sesler (`motor`, `sprey`) aynı dosyanın ilgili bölümündedir; hangi kartta çalacakları `public/themes.js` içindeki `sounds` alanındadır.
- Oyunda ne zaman çalacağı `public/sound.js` içindeki `CUES` listesindedir.
- Dosyayı elle değiştirmek istersen aynı adla mp3 koyman yeterli. `muzik.mp3` 60 saniyelik döngüdür ve iki ucunda döngünün 0,25 saniyelik devamı vardır.
