#!/usr/bin/env bash
# Oyun sunucusunu Google Cloud Run'a kurar veya günceller. Google Cloud Shell'de çalıştırılır:
#   bash tools/yayinla.sh
# Tekrar çalıştırmak güvenlidir; aynı projeyi kullanır.
set -euo pipefail
cd "$(dirname "$0")/.."

SERVICE=kale-kapismasi
REGION=europe-west1

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
stop() { printf '\n\033[31m%s\033[0m\n' "$*" >&2; exit 1; }

git pull --ff-only --quiet || say "Son sürüm alınamadı, eldeki sürümle devam ediliyor."

# Diğer projelere dokunmamak için oyuna özel bir proje kullanılır
PROJECT=$(gcloud projects list --filter="projectId:$SERVICE-* AND lifecycleState:ACTIVE" --format='value(projectId)' --limit=1)
if [ -z "$PROJECT" ]; then
  PROJECT="$SERVICE-$(date +%s | tail -c 7)"
  say "Yeni Google Cloud projesi açılıyor: $PROJECT"
  gcloud projects create "$PROJECT" --name="Kale Kapismasi"
fi
say "Proje: $PROJECT"

if [ "$(gcloud billing projects describe "$PROJECT" --format='value(billingEnabled)')" != "True" ]; then
  mapfile -t accounts < <(gcloud billing accounts list --filter=open=true --format='value(name.basename(),displayName)')
  [ "${#accounts[@]}" -gt 0 ] || stop "Faturalandırma hesabın yok. https://console.cloud.google.com/billing adresinden oluştur, sonra bu komutu tekrar çalıştır."
  say "Bu proje hangi faturalandırma hesabına bağlansın? Kota aşılırsa ücret bu hesaba yazılır."
  for i in "${!accounts[@]}"; do echo "  $((i + 1))) ${accounts[$i]}"; done
  read -rp "Numara (vazgeçmek için boş bırak): " pick
  [[ "$pick" =~ ^[1-9][0-9]*$ && "$pick" -le "${#accounts[@]}" ]] || stop "Vazgeçildi. Hiçbir hesap bağlanmadı."
  gcloud billing projects link "$PROJECT" --billing-account="$(cut -f1 <<<"${accounts[$((pick - 1))]}")" >/dev/null
fi

say "Gerekli servisler açılıyor (1-2 dakika sürebilir)"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com compute.googleapis.com --project="$PROJECT"

# Yeni projelerde derleme hesabının bu izni kendiliğinden gelmez
NUMBER=$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')
for try in 1 2 3 4 5 6; do
  gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$NUMBER-compute@developer.gserviceaccount.com" \
    --role=roles/run.builder --condition=None --quiet >/dev/null 2>&1 && break
  [ "$try" -lt 6 ] || stop "Derleme izni verilemedi. Birkaç dakika sonra tekrar çalıştır."
  sleep 10
done

say "Oyun kuruluyor (birkaç dakika sürebilir)"
# max-instances 1: odalar bellekte durduğu için sunucu tek kopya olmalı
gcloud run deploy "$SERVICE" --source . --project="$PROJECT" --region="$REGION" --quiet \
  --allow-unauthenticated --min-instances=0 --max-instances=1 \
  --concurrency=500 --timeout=3600 --memory=512Mi

# Her kurulum eski sürümü de saklar; depo ücretsiz sınırı (0,5 GB) aşmasın diye yalnızca son ikisi kalır
POLICY=$(mktemp)
cat >"$POLICY" <<'JSON'
[{"name":"son-iki","action":{"type":"Keep"},"mostRecentVersions":{"keepCount":2}},
 {"name":"eskiler","action":{"type":"Delete"},"condition":{"olderThan":"1d"}}]
JSON
gcloud artifacts repositories set-cleanup-policies cloud-run-source-deploy --project="$PROJECT" --location="$REGION" \
  --policy="$POLICY" --no-dry-run --quiet >/dev/null 2>&1 || say "Eski sürümlerin temizliği ayarlanamadı, oyun bundan etkilenmez."
rm -f "$POLICY"

URL=$(gcloud run services describe "$SERVICE" --project="$PROJECT" --region="$REGION" --format='value(status.url)')
curl -fsS --retry 5 --retry-delay 3 -o /dev/null "$URL" || stop "Kurulum bitti ama $URL açılmadı. Bu yazıyı kopyalayıp sohbete yapıştır."
say "Oyun yayında: $URL"
echo "GitHub sayfasını da bağlamak için bu adresi public/config.js dosyasındaki SERVER alanına yaz (veya Claude'a gönder)."
