# Google Cloud'da yayınlama

Oyun Cloud Run üzerinde tek bir sunucu olarak çalışır. Bunu yalnızca depo sahibinin yapması yeterlidir.

## İlk kurulum
1. [Google Cloud Console](https://console.cloud.google.com)'da yeni proje oluştur ve faturalandırma hesabı bağla.
2. **Billing → Budgets & alerts** bölümünde düşük bir bütçe uyarısı kur. Uyarı e-posta gönderir, harcamayı durdurmaz.
3. Sağ üstten **Cloud Shell**'i aç ve proje kimliğini yazarak çalıştır:

```
gcloud config set project PROJE_KIMLIGI
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
git clone https://github.com/AhmetYuksel5/my-game.git
cd my-game
```

## Yayınlama ve güncelleme

```
git pull
gcloud run deploy kale-kapismasi --source . --region europe-west1 \
  --allow-unauthenticated --min-instances 0 --max-instances 1 \
  --concurrency 500 --timeout 3600 --memory 512Mi
```

Komut bitince oyunun `https://….run.app` adresini yazar. Arkadaşlarına bu adresi gönder.

## Bilinmesi gerekenler
- **`--max-instances 1` şarttır.** Odalar sunucunun belleğinde durur; ikinci sunucu açılırsa oyuncular birbirini bulamaz.
- **Güncelleme süren oyunları bitirebilir.** Kimse oynamıyorken yayınla.
- Cloud Run bir bağlantıyı en çok 60 dakika açık tutar. Oyun kendiliğinden yeniden bağlanır.
- `--min-instances 0` ile kimse yokken sunucu kapanır; ilk açılış birkaç saniye sürebilir. Açık kalan her oyun sekmesi sunucuyu çalışır tutar ve ücretlendirilen süreye yazılır. Güncel ücretsiz kota ve fiyatlar: https://cloud.google.com/run/pricing
- Kalıcı üyelik, puan tablosu veya çok sayıda oyuncu istenirse Firestore ya da Redis eklenmelidir.
