# Hamamcan Tower

İki kişinin internetten karşılıklı veya tek kişinin bilgisayara karşı oynadığı, sıra tabanlı kule dikme ve kart oyunu. Telefon ve bilgisayar tarayıcısında çalışır.

## Nasıl oynanır
- Tek başına oynamak için **Bilgisayara karşı oyna** de.
- İki kişi için biri **Arkadaşınla oyna: oda kur** der, arkadaşı **Bekleyen odalar** listesinden katılır. Kod veya davet linkiyle de katılınabilir; **Odam listede görünsün** işareti kaldırılırsa yalnızca bu yolla girilir.
- Sırası gelen bir karta **dokunarak oynar**, **basılı tutarak atar**. Yerine yeni kart gelir.
- Usta tuğla, asker silah, büyücü kristal üretir. Üretim her sıra başında gelir.
- Saldırı önce suru, sonra kaleyi yıkar.
- Kulesini **100**'e çıkaran veya rakibin kulesini **0**'a indiren kazanır.

## Görünüm
Sağ üstteki duraklat düğmesinden **2B Klasik / 3B** görünüm ve 11 temadan biri seçilir (Hamamcan, Şövalye, Osmanlı, Karınca, Piksel, Vitray, Ağaç baskı, Kâğıt, Neon, Altın, Pastel boya). Telefonu çevirince ekran yatay veya dikey düzene kendiliğinden geçer.

## Ses
Efekt ve müzik yüksekliği duraklat menüsünden ayarlanır. Savaş alanındaki hoparlör düğmesi hepsini susturur.

## Bilgisayarında çalıştırma
[Node.js](https://nodejs.org) 20 veya üstü gerekir.

```
npm install
npm run dev
```

`http://localhost:8080` adresini iki ayrı sekmede açarak kendi kendine deneyebilirsin. Testler: `npm test`

## Kare Kare (satranç çalışması)
`/satranc/` adresinde koordinat ve açılış (Vezir Gambiti, İtalyan) çalışması ve turnuva maçları (hazır maçlar ve Lichess yayınları). Her hamle tahtanın ortasında büyük yazılır. Tahtası Lichess'in açık kaynak kodudur, bu klasör GPL-3.0 lisanslıdır.

## Belgeler
- [Arkadaşlar için başlangıç rehberi (Antigravity)](docs/BASLANGIC.md)
- [Yayınlama (GitHub Pages + Google Cloud)](docs/YAYINLAMA.md)
- [Sesler: kaynak ve üretim](docs/SESLER.md)
- [Yapay zekâ ajanları için kurallar](AGENTS.md)
