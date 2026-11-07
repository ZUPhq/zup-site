#!/usr/bin/env bash
# Deploy zup.digital (static Next.js export) to Hosterion cPanel over FTPS.
#
# Usage:
#   npm run deploy               build, check, upload, verify
#   npm run deploy -- --dry-run  build and check only, list what would upload
#   npm run deploy -- --no-build upload the existing out/ as is
#
# One-time setup (password goes into the macOS Keychain, never into files):
#   security add-generic-password -s zup-ftp -a <ftp-user> -w
#   (it prompts for the password)
#
# Settings can be overridden with environment variables:
#   ZUP_FTP_USER   FTP user          (default: zupdigit)
#   ZUP_FTP_HOST   FTP host          (default: orion.hosterion.net, TLS cert matches it)
#   ZUP_FTP_DIR    remote web root   (default: public_html; set to "" for an FTP
#                                     account that is already rooted in public_html)
#   ZUP_SERVER_IP  server IP used to verify before DNS points at it
#
# Upload order keeps the live site consistent: hashed assets in _next/static
# first (old ones are never deleted, so open tabs keep working), then the
# other static files, and HTML/.txt last so pages only ever reference files
# that already exist on the server.

set -euo pipefail

FTP_USER="${ZUP_FTP_USER:-zupdigit}"
FTP_HOST="${ZUP_FTP_HOST:-orion.hosterion.net}"
FTP_DIR="${ZUP_FTP_DIR-public_html}"
SERVER_IP="${ZUP_SERVER_IP:-93.113.174.242}"
DOMAIN="zup.digital"
KEYCHAIN_SERVICE="zup-ftp"

DRY_RUN=0
BUILD=1
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    --no-build) BUILD=0 ;;
    *) echo "Unknown option: $arg" >&2; exit 2 ;;
  esac
done

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/out"
cd "$ROOT"

red() { printf '\033[31m%s\033[0m\n' "$*"; }
green() { printf '\033[32m%s\033[0m\n' "$*"; }
step() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }

# ---------------------------------------------------------------------------
step "Build"
if [ "$BUILD" = 1 ]; then
  rm -rf "$OUT"
  npm run build
else
  echo "Skipping build, using existing out/"
fi

# ---------------------------------------------------------------------------
step "Pre-flight checks"
fail=0
for f in index.html 404.html .htaccess play/index.html hdr/city.hdr; do
  if [ ! -e "$OUT/$f" ]; then red "missing out/$f"; fail=1; fi
done
if grep -rl $'\xe2\x80\x94' "$OUT" --include='*.html' >/dev/null 2>&1; then
  red "em dash found in built HTML:"; grep -rl $'\xe2\x80\x94' "$OUT" --include='*.html'; fail=1
fi
if grep -rl 'raw\.githack\.com' "$OUT" >/dev/null 2>&1; then
  red "raw.githack.com referenced in the build"; fail=1
fi
if find "$OUT" -name '*.map' | grep -q .; then red "source maps present in out/"; fail=1; fi
[ "$fail" = 0 ] || { red "Pre-flight failed, nothing uploaded."; exit 1; }
green "OK ($(find "$OUT" -type f | wc -l | tr -d ' ') files, $(du -sh "$OUT" | cut -f1))"

# Files in upload order.
FILES_STATIC=$(cd "$OUT" && find _next/static -type f | sort)
FILES_ASSETS=$(cd "$OUT" && find . -type f ! -path './_next/static/*' ! -name '*.html' ! -name '*.txt' | sed 's|^\./||' | sort)
FILES_PAGES=$(cd "$OUT" && find . -type f \( -name '*.html' -o -name '*.txt' \) | sed 's|^\./||' | sort)

if [ "$DRY_RUN" = 1 ]; then
  step "Dry run: would upload to ftp://$FTP_HOST/${FTP_DIR:+$FTP_DIR/}"
  printf '%s\n' "$FILES_STATIC" "$FILES_ASSETS" "$FILES_PAGES" | sed 's/^/  /'
  exit 0
fi

# ---------------------------------------------------------------------------
step "Credentials"
if ! PASS="$(security find-generic-password -s "$KEYCHAIN_SERVICE" -a "$FTP_USER" -w 2>/dev/null)"; then
  red "No password in Keychain for service '$KEYCHAIN_SERVICE', account '$FTP_USER'."
  echo "Add it once with:  security add-generic-password -s $KEYCHAIN_SERVICE -a $FTP_USER -w"
  exit 1
fi
# Credentials go to curl through a private netrc file, never on the command line.
NETRC="$(mktemp)"
chmod 600 "$NETRC"
trap 'rm -f "$NETRC"' EXIT
printf 'machine %s login %s password %s\n' "$FTP_HOST" "$FTP_USER" "$PASS" > "$NETRC"
unset PASS
green "Using $FTP_USER@$FTP_HOST"

BASE="ftp://$FTP_HOST/${FTP_DIR:+$FTP_DIR/}"

upload() {
  local rel="$1"
  local tries=0
  until curl --silent --show-error --fail \
      --ssl-reqd --tlsv1.2 --tls-max 1.2 \
      --netrc-file "$NETRC" \
      --ftp-create-dirs \
      --connect-timeout 20 --max-time 300 \
      -T "$OUT/$rel" "$BASE$rel"; do
    tries=$((tries + 1))
    if [ "$tries" -ge 3 ]; then red "failed: $rel"; return 1; fi
    sleep 2
  done
  echo "  $rel"
}

upload_list() {
  local list="$1"
  [ -z "$list" ] && return 0
  while IFS= read -r rel; do
    [ -n "$rel" ] && upload "$rel"
  done <<< "$list"
}

step "Upload 1/3: hashed assets (_next/static)"
upload_list "$FILES_STATIC"
step "Upload 2/3: other assets (.htaccess, hdr, svg, fonts)"
upload_list "$FILES_ASSETS"
step "Upload 3/3: pages"
upload_list "$FILES_PAGES"

# ---------------------------------------------------------------------------
step "Verify on the server"
# Until DNS points at Hosterion, talk to the server IP directly with the
# right Host header. Afterwards this hits the same server either way.
# The site forces https (see public/.htaccess), so checks go over https with
# the real certificate; plain http and www must answer with a 301.
check() {
  local path="$1" want="$2" grepfor="${3:-}" url="${4:-https://$DOMAIN$1}"
  local hdrs code
  hdrs="$(curl -s -o /dev/null -D - --max-time 20 \
    --resolve "$DOMAIN:443:$SERVER_IP" --resolve "$DOMAIN:80:$SERVER_IP" \
    --resolve "www.$DOMAIN:443:$SERVER_IP" \
    -H 'Accept-Encoding: br, gzip' \
    "$url")" || true
  code="$(printf '%s' "$hdrs" | head -1 | awk '{print $2}')"
  if ! printf '%s' "$code" | grep -qxE "$want"; then red "  $path -> $code (expected $want)"; return 1; fi
  if [ -n "$grepfor" ] && ! printf '%s' "$hdrs" | grep -qi "$grepfor"; then
    red "  $path -> missing header: $grepfor"; return 1
  fi
  green "  $path -> $code ${grepfor:+($grepfor)}"
}
CHUNK="/$(printf '%s\n' "$FILES_STATIC" | grep '\.js$' | head -1)"
vfail=0
check "/" 200 "cache-control: no-cache" || vfail=1
check "/play/" 200 || vfail=1
check "/this-page-does-not-exist" 404 || vfail=1
check "$CHUNK" 200 "immutable" || vfail=1
check "$CHUNK" 200 "content-encoding" || vfail=1
check "/hdr/city.hdr" 200 || vfail=1
check "/.htaccess" "403|404" || vfail=1
check "http -> https" 301 "location: https://$DOMAIN/" "http://$DOMAIN/" || vfail=1
check "www -> apex" 301 "location: https://$DOMAIN/" "https://www.$DOMAIN/" || vfail=1
check "/ (hsts)" 200 "strict-transport-security" "https://$DOMAIN/" || vfail=1

if [ "$vfail" = 0 ]; then
  green "Deploy done and verified."
else
  red "Uploaded, but some checks failed (see above)."
  exit 1
fi
