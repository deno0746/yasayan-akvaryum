#!/usr/bin/env bash
# Yaşayan Akvaryum kurulum ve güncelleme dosyası (sürüm __SURUM__).
# Kullanım:  bash akvaryum-kurulum-__SURUM__.sh [kurulum-klasörü]      (varsayılan: ~/akvaryum)
# İsteğe bağlı ortam değişkenleri:
#   IZINLI_ADRES  oyunun açılacağı adres (ör. https://akvaryum.example.com); verilmezse sorulur
#   TUNEL_AGI     cloudflared bir Docker ağındaysa o ağın adı (container o ağa da bağlanır)
# Port: varsayılan 127.0.0.1:8790 (container içinde 8080). İlk kurulumda doluysa yukarı sayılır ve
#   .env'ye AKVARYUM_PORT olarak yazılır; güncellemede .env'deki port değiştirilmez.
# Sadece "akvaryum" adlı Docker projesine dokunur; başka container'lara dokunmaz.
set -euo pipefail
export LC_ALL=C   # Türkçe yerel ayarda [a-z] aralığı "i" harfini kapsamayabiliyor
umask 022
SURUM='__SURUM__'
PROJE=akvaryum
DIZIN="${1:-${KURULUM_DIZINI:-$HOME/akvaryum}}"
case "$DIZIN" in /*) ;; *) DIZIN="$PWD/$DIZIN" ;; esac
DIZIN="${DIZIN%/}"
[ -n "$DIZIN" ] && [ "$DIZIN" != "/" ] || { echo "Kurulmadı: geçersiz kurulum klasörü."; exit 1; }
GUNLUK="$DIZIN/kurulum.log"
BENIM="$(readlink -f "$0")"

bitti_hata() { echo "Kurulmadı: $1"; [ -f "$GUNLUK" ] && echo "Ayrıntı: $GUNLUK"; exit 1; }
gunluk() { printf '[%s] %s\n' "$(date '+%F %T')" "$*" >> "$GUNLUK"; }

command -v docker >/dev/null 2>&1 || bitti_hata "Docker bulunamadı."
docker compose version >/dev/null 2>&1 || bitti_hata "Docker Compose (docker compose) bulunamadı."
docker info >/dev/null 2>&1 || bitti_hata "Docker'a erişilemiyor (bu kullanıcının docker yetkisi var mı?)."

mkdir -p "$DIZIN" "$DIZIN/data" "$DIZIN/yedek"
: >> "$GUNLUK"
gunluk "Kurulum $SURUM başladı: $DIZIN"

# ---- .env: mevcut dosya ezilmez, eksik anahtar eklenir ----
ENV="$DIZIN/.env"
touch "$ENV"
env_al() { grep -E "^$1=" "$ENV" | tail -n 1 | cut -d= -f2- || true; }
env_ekle() { printf '%s=%s\n' "$1" "$2" >> "$ENV"; }
adres_gecerli() {
  local a parca
  [ -z "$1" ] && return 0
  case "$1" in *[[:cntrl:]]* | *[[:space:]]* | *\"* | *\'* | *'$'* | *'`'* | *'\'*) return 1 ;; esac
  [ "${#1}" -le 500 ] || return 1
  IFS=',' read -r -a parca <<< "$1"
  for a in "${parca[@]}"; do
    a="${a// /}"
    [[ "$a" =~ ^https?://[A-Za-z0-9]([A-Za-z0-9.-]{0,251}[A-Za-z0-9])?(:[0-9]{1,5})?/?$ ]] || return 1
  done
}
if ! grep -qE '^IZINLI_ADRES=' "$ENV"; then
  ADRES="${IZINLI_ADRES-__SOR__}"
  if [ "$ADRES" = "__SOR__" ]; then
    ADRES=""
    if [ -r /dev/tty ] && { : < /dev/tty; } 2>/dev/null; then
      for _ in 1 2 3; do
        printf 'Oyunun açılacağı adres (ör. https://akvaryum.example.com, boş = sadece bu bilgisayar): ' > /dev/tty
        IFS= read -r ADRES < /dev/tty || ADRES=""
        ADRES="${ADRES// /}"
        adres_gecerli "$ADRES" && break
        echo "Geçersiz adres. https:// ile başlayan tam adres yazın." > /dev/tty
        ADRES=""
      done
    fi
  fi
  ADRES="${ADRES// /}"
  adres_gecerli "$ADRES" || bitti_hata "IZINLI_ADRES geçersiz: https://alan.adi biçiminde olmalı."
  env_ekle IZINLI_ADRES "$ADRES"
  gunluk "IZINLI_ADRES .env'ye yazıldı: ${ADRES:-boş (sadece localhost)}"
fi
adres_gecerli "$(env_al IZINLI_ADRES)" || bitti_hata ".env içindeki IZINLI_ADRES geçersiz."
if [ -n "${TUNEL_AGI:-}" ] && ! grep -qE '^TUNEL_AGI=' "$ENV"; then env_ekle TUNEL_AGI "$TUNEL_AGI"; fi
TUNEL="$(env_al TUNEL_AGI)"
[ -z "$TUNEL" ] || [[ "$TUNEL" =~ ^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$ ]] || bitti_hata ".env içindeki TUNEL_AGI geçersiz."

# ---- port: kayıtlıysa onu kullan; başka bir program tutuyorsa boş port bul ----
port_dolu() {
  if command -v ss >/dev/null 2>&1; then [ -n "$(ss -Hltn "sport = :$1" 2>/dev/null)" ]; return; fi
  (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null
}
bizim_port() { local p; p="$(docker port "$PROJE" 8080/tcp 2>/dev/null || true)"; grep -qE "[:.]$1\$" <<< "$p"; }
# Varsayılan 8790 (container içinde 8080). İlk kurulumda doluysa yukarı sayılır; .env'de kayıtlı port asla değiştirilmez.
VARSAYILAN_PORT=8790
PORT="$(env_al AKVARYUM_PORT)"
if [ -n "$PORT" ]; then
  [[ "$PORT" =~ ^[0-9]{4,5}$ ]] && [ "$PORT" -ge 1024 ] && [ "$PORT" -le 65535 ] || bitti_hata ".env içindeki AKVARYUM_PORT geçersiz: $PORT"
  if port_dolu "$PORT" && ! bizim_port "$PORT"; then
    bitti_hata "Port $PORT (.env'de kayıtlı) başka bir program tarafından kullanılıyor. .env'ye dokunulmadı; o programı kapatın ya da AKVARYUM_PORT'u elle değiştirin."
  fi
else
  PORT=""
  for p in $(seq "$VARSAYILAN_PORT" $((VARSAYILAN_PORT + 200))); do
    if ! port_dolu "$p" || bizim_port "$p"; then PORT=$p; break; fi
  done
  [ -n "$PORT" ] || bitti_hata "$VARSAYILAN_PORT-$((VARSAYILAN_PORT + 200)) arasında boş port bulunamadı."
  [ "$PORT" = "$VARSAYILAN_PORT" ] || gunluk "Port $VARSAYILAN_PORT dolu; $PORT kullanılacak."
  env_ekle AKVARYUM_PORT "$PORT"
fi
chmod 600 "$ENV"

# ---- dosyaları çıkar (tarihleri bugün olur) ----
GECICI="$(mktemp -d "$DIZIN/.kurulum.XXXXXX")"
trap 'rm -rf "$GECICI"' EXIT
SATIR=$(awk '/^__YUK_BASLAR__$/ { print NR + 1; exit 0; }' "$BENIM")
tail -n +"$SATIR" "$BENIM" | base64 -d | tar -xzmf - -C "$GECICI" || bitti_hata "Dosyalar açılamadı (kurulum dosyası bozuk olabilir)."
[ -f "$GECICI/app/package.json" ] || bitti_hata "Paket eksik."
grep -q "\"version\": \"$SURUM\"" "$GECICI/app/package.json" || bitti_hata "Paket sürümü $SURUM değil."

# ---- compose dosyası (her güncellemede yeniden yazılır; .env'ye dokunulmaz) ----
{
  echo "name: $PROJE"
  echo "services:"
  echo "  akvaryum:"
  echo "    build: ./app"
  echo "    image: akvaryum:$SURUM"
  echo "    container_name: $PROJE"
  echo "    restart: unless-stopped"
  echo "    environment:"
  echo "      - TZ=Europe/Istanbul"
  echo "      - IZINLI_ADRES=\${IZINLI_ADRES:-}"
  echo "    ports:"
  echo "      - \"127.0.0.1:\${AKVARYUM_PORT:-8790}:8080\""
  echo "    volumes:"
  echo "      - ./data:/data"
  echo "    read_only: true"
  echo "    tmpfs:"
  echo "      - /tmp"
  echo "    cap_drop: [ALL]"
  echo "    security_opt: [\"no-new-privileges:true\"]"
  echo "    mem_limit: 512m"
  echo "    pids_limit: 128"
  echo "    stop_grace_period: 20s"
  if [ -n "$TUNEL" ]; then
    echo "    networks: [default, tunel]"
    echo "networks:"
    echo "  tunel:"
    echo "    name: $TUNEL"
    echo "    external: true"
  fi
} > "$GECICI/docker-compose.yml"
if [ -n "$TUNEL" ] && ! docker network inspect "$TUNEL" >/dev/null 2>&1; then bitti_hata "Docker ağı '$TUNEL' bulunamadı (TUNEL_AGI)."; fi

# ---- yeni imajı derle (eski container çalışmaya devam eder) ----
dc() { docker compose -p "$PROJE" --project-directory "$DIZIN" -f "$DIZIN/docker-compose.yml" "$@"; }
derle() { docker compose -p "$PROJE" --project-directory "$GECICI" -f "$GECICI/docker-compose.yml" --env-file "$ENV" build >> "$GUNLUK" 2>&1; }
gunluk "İmaj derleniyor."
derle || bitti_hata "İmaj derlenemedi."

# ---- güncelleme: eski container'ı durdur (son kaydı yapar), /data'yı yedekle ----
GUNCELLEME=0
if docker inspect "$PROJE" >/dev/null 2>&1; then
  GUNCELLEME=1
  gunluk "Eski sürüm durduruluyor."
  if [ -f "$DIZIN/docker-compose.yml" ]; then dc stop >> "$GUNLUK" 2>&1 || docker stop "$PROJE" >> "$GUNLUK" 2>&1 || true
  else docker stop "$PROJE" >> "$GUNLUK" 2>&1 || true; fi
fi
if [ -n "$(ls -A "$DIZIN/data" 2>/dev/null)" ]; then
  YEDEK="veri-$(date +%Y%m%d-%H%M%S).tar.gz"
  docker run --rm --network none --user 0 --entrypoint sh -v "$DIZIN/data:/kaynak:ro" -v "$DIZIN/yedek:/hedef" "akvaryum:$SURUM" \
    -c 'tar -czf "/hedef/$1" -C /kaynak . && chown "$2" "/hedef/$1"' sh "$YEDEK" "$(id -u):$(id -g)" >> "$GUNLUK" 2>&1 \
    || bitti_hata "/data yedeklenemedi; güncelleme yapılmadı."
  gunluk "Veri yedeklendi: yedek/$YEDEK"
  ls -1t "$DIZIN"/yedek/veri-*.tar.gz 2>/dev/null | tail -n +11 | xargs -r rm -f
fi
# /data container içindeki "node" kullanıcısına (uid 1000) yazılabilir olmalı
docker run --rm --network none --user 0 --entrypoint chown -v "$DIZIN/data:/data" "akvaryum:$SURUM" -R 1000:1000 /data >> "$GUNLUK" 2>&1 || bitti_hata "data klasörünün sahibi ayarlanamadı."

# ---- yeni dosyaları yerine koy ----
if [ -d "$DIZIN/app" ]; then
  [ -f "$DIZIN/app/package.json" ] && grep -q '"name": "akvaryum' "$DIZIN/app/package.json" || bitti_hata "$DIZIN/app bu oyuna ait görünmüyor; dokunulmadı."
  rm -rf "$DIZIN/app.eski" && mv "$DIZIN/app" "$DIZIN/app.eski"
fi
mv "$GECICI/app" "$DIZIN/app"
mv -f "$GECICI/docker-compose.yml" "$DIZIN/docker-compose.yml"
rm -rf "$DIZIN/app.eski"

# ---- başlat ve container içindeki sürümü doğrula ----
calisan_surum() { docker exec "$PROJE" node -p "require('/app/package.json').version" 2>/dev/null | tr -d '\r'; }
baslat() { dc up -d --remove-orphans "$@" >> "$GUNLUK" 2>&1; }
baslat || bitti_hata "Container başlatılamadı."
sleep 3
if [ "$(calisan_surum)" != "$SURUM" ]; then
  gunluk "Container içindeki sürüm $(calisan_surum), beklenen $SURUM: önbelleksiz yeniden derleniyor."
  dc build --no-cache >> "$GUNLUK" 2>&1 || bitti_hata "Önbelleksiz derleme başarısız."
  baslat --force-recreate || bitti_hata "Container başlatılamadı."
  sleep 3
fi
SON="$(calisan_surum)"
[ "$SON" = "$SURUM" ] || bitti_hata "Container içindeki sürüm $SON (beklenen $SURUM)."
for i in $(seq 1 20); do
  docker exec "$PROJE" wget -qO- http://127.0.0.1:8080/saglik >/dev/null 2>&1 && break
  [ "$i" = 20 ] && bitti_hata "Oyun sunucusu yanıt vermiyor."
  sleep 1
done
# eski sürüm imajlarını temizle (sadece bu projenin)
docker images --format '{{.Repository}}:{{.Tag}}' | grep -E '^akvaryum:[0-9]+\.[0-9]+\.[0-9]+$' | grep -vxF "akvaryum:$SURUM" | xargs -r docker rmi >> "$GUNLUK" 2>&1 || true
gunluk "Bitti: $SURUM ($([ $GUNCELLEME = 1 ] && echo güncelleme || echo ilk kurulum))."

ADRES="$(env_al IZINLI_ADRES)"
echo "Kuruldu: evet"
echo "Sürüm: $SURUM"
echo "Adres: http://127.0.0.1:$PORT${ADRES:+  (dışarıdan: ${ADRES%%,*})}"
exit 0
__YUK_BASLAR__
