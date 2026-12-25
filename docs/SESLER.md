# Sesler

`public/sounds/` içindeki bütün sesler ve müzik ("Surların dibinde") bu oyun için özgün olarak üretildi. Hazır kayıt, örnek paketi veya başka oyundan ses yoktur; lisans gerektiren bir kaynak kullanılmadı. Hepsi `tools/make-sounds.py` içindeki tariflerden hesaplanır.

- Üretmek: `pip install numpy scipy numba`, sonra `python3 tools/make-sounds.py` (tek ses için adını ekle). ffmpeg gerekir.
- Ölçmek: `python3 tools/make-sounds.py --rapor` (süre, tepe, yükseklik, boyut).
- Hamamcan'a özel sesler (`lululu`, `ciglik`, `terlik`, `tipir`, `motor`, `vizilti`, `flas`, `roket`, `sprey`) aynı dosyanın "Hamamcan'a özel" bölümündedir; hangi kartta çalacakları `public/themes.js` içindeki `sounds` alanındadır.
- Oyunda ne zaman çalacağı `public/sound.js` içindeki `CUES` listesindedir.
- Dosyayı elle değiştirmek istersen aynı adla mp3 koyman yeterli. `muzik.mp3` 60 saniyelik döngüdür ve iki ucunda döngünün 0,25 saniyelik devamı vardır.
