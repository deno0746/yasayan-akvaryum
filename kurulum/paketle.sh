#!/usr/bin/env bash
# Kurulum dosyasını üretir: dagitim/akvaryum-kurulum-X.Y.Z.sh
# Kullanım: bash kurulum/paketle.sh
set -euo pipefail
KOK="$(cd "$(dirname "$0")/.." && pwd)"
SURUM="$(node -p "require('$KOK/app/package.json').version")"
[[ "$SURUM" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Sürüm okunamadı"; exit 1; }
CIKTI="$KOK/dagitim/akvaryum-kurulum-$SURUM.sh"
mkdir -p "$KOK/dagitim"
# Sadece git'te izlenen uygulama dosyaları (node_modules, kayıt, .env girmez)
LISTE="$(mktemp)"; trap 'rm -f "$LISTE"' EXIT
(cd "$KOK" && git ls-files -z app) > "$LISTE"
grep -qz '^app/package.json$' "$LISTE" || { echo "app/package.json git'te yok"; exit 1; }
{
  sed "s/__SURUM__/$SURUM/g" "$KOK/kurulum/govde.sh"
  (cd "$KOK" && tar --null -T "$LISTE" --owner=0 --group=0 --numeric-owner --mtime="$(date '+%F %T')" -czf - | base64 -w 76)
} > "$CIKTI"
chmod 755 "$CIKTI"
echo "$CIKTI ($(du -h "$CIKTI" | cut -f1))"
