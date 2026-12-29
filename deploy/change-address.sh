#!/usr/bin/env bash
# Gives the running Quadrant Reign server a new web address (phase 172). The old address keeps working next to it.
# Run as root on the server, from a checkout of this repository:
#
#   bash deploy/change-address.sh 5-222-85-223.sslip.io quadrant-reign.softcapgames.com
#
#   <site>       the bare address of the game server, as given to setup-server.sh
#   <game-site>  the new address of the web interface; its DNS record has to point to this server
#
# Does only what the address needs, unlike setup-server.sh: writes the Caddyfile with both addresses and allows pages of
# the new one to connect to every world (ALLOWED_ORIGINS). Shows the changes and asks first, keeps copies of the old files,
# and puts them back if Caddy rejects its file or a world does not answer after its restart. Safe to run again.
set -euo pipefail

SITE=${1:?usage: change-address.sh <site> <game-site>}
GAME_SITE=${2:?missing new address, e.g. quadrant-reign.softcapgames.com}
[[ "$SITE $GAME_SITE" =~ ^[a-z0-9.-]+\ [a-z0-9.-]+$ ]] || { echo "addresses without https:// and without a path, please" >&2; exit 1; }
# CHANGE_ADDRESS_TEST_ROOT: only for deploy/test-change-address.sh
ROOT=${CHANGE_ADDRESS_TEST_ROOT:-}
[ -n "$ROOT" ] || [ "$(id -u)" -eq 0 ] || { echo "run as root" >&2; exit 1; }

HERE=$(dirname "$(readlink -f "$0")")
APP=quadrant-reign
CONF_DIR=$ROOT/etc/$APP
CADDYFILE=$ROOT/etc/caddy/Caddyfile
ENV_FILE=$CONF_DIR/env
NEW_ORIGIN=https://$GAME_SITE
HEALTH_WAIT_SECONDS=${CHANGE_ADDRESS_TEST_WAIT:-60}
STAMP=$(date -u +%Y%m%dT%H%M%SZ)

for file in "$CADDYFILE" "$ENV_FILE" "$CONF_DIR/worlds.json"; do
  [ -f "$file" ] || { echo "$file is missing – is this the game server?" >&2; exit 1; }
done
grep -q '^ALLOWED_ORIGINS=.' "$ENV_FILE" || { echo "ALLOWED_ORIGINS is missing in $ENV_FILE" >&2; exit 1; }

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
PRINT_CADDYFILE=1 bash "$HERE/setup-server.sh" "$SITE" x x "$GAME_SITE" "$CONF_DIR/worlds.json" > "$WORK/Caddyfile"
# At the end: the first entry also names the sender of push notifications
awk -v new="$NEW_ORIGIN" '/^ALLOWED_ORIGINS=/ { n = split(substr($0, 17), list, ","); found = 0
  for (i = 1; i <= n; i++) if (list[i] == new) found = 1
  if (!found) $0 = $0 "," new } { print }' "$ENV_FILE" > "$WORK/env"
caddy validate --config "$WORK/Caddyfile" --adapter caddyfile > "$WORK/caddy.log" 2>&1 || { cat "$WORK/caddy.log" >&2; exit 1; }

changed=0
echo "==> Changes in $CADDYFILE"
diff "$CADDYFILE" "$WORK/Caddyfile" && echo "none" || changed=1
echo "==> Changes in $ENV_FILE"
# Only the lines about the address: the file can hold secrets
diff <(grep '^ALLOWED_ORIGINS=' "$ENV_FILE") <(grep '^ALLOWED_ORIGINS=' "$WORK/env") && echo "none" || changed=1
if grep -l '^ALLOWED_ORIGINS=' "$CONF_DIR"/worlds/*.env 2>/dev/null; then
  echo "These worlds have ALLOWED_ORIGINS of their own – add $NEW_ORIGIN there by hand first" >&2
  exit 1
fi
[ "$changed" = 1 ] || { echo "Nothing to do."; exit 0; }
echo
echo "The worlds restart, which takes a few seconds; players reconnect by themselves."
read -r -p "Apply? [y/N] " answer
[[ "$answer" =~ ^[yYjJ]$ ]] || { echo "Nothing changed."; exit 1; }

cp -p "$CADDYFILE" "$CADDYFILE.before-$STAMP"
cp -p "$ENV_FILE" "$ENV_FILE.before-$STAMP"

# "<unit> <port>" of every world
units() {
  node -e '
  for (const w of JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).worlds)
    console.log(w.path === "/" ? "quadrant-reign" : `quadrant-reign@${w.id}`, w.port);' "$CONF_DIR/worlds.json"
}
restart_worlds() {
  local unit port i
  while read -r unit port; do
    systemctl is-active --quiet "$unit" || { echo "$unit is not running, left alone"; continue; }
    systemctl restart "$unit" || return 1
    for ((i = 0; ; i++)); do
      curl -fsS "http://127.0.0.1:$port/health" > /dev/null 2>&1 && break
      [ "$i" -lt "$HEALTH_WAIT_SECONDS" ] || { echo "$unit does not answer" >&2; return 1; }
      sleep 1
    done
    echo "$unit runs"
  done < <(units)
}
# cat keeps owner and permissions of the file
go_back() {
  echo "Going back to the old files" >&2
  cat "$CADDYFILE.before-$STAMP" > "$CADDYFILE"
  cat "$ENV_FILE.before-$STAMP" > "$ENV_FILE"
  systemctl reload caddy || true
  restart_worlds || true
  exit 1
}

if ! cmp -s "$ENV_FILE" "$WORK/env"; then
  echo "==> Allow $NEW_ORIGIN"
  cat "$WORK/env" > "$ENV_FILE"
  restart_worlds || go_back
fi
echo "==> Caddy"
cat "$WORK/Caddyfile" > "$CADDYFILE"
systemctl reload caddy || go_back

echo
echo "Done. The game answers at $NEW_ORIGIN as soon as Caddy has its certificate, usually within a minute."
echo "Copies of the old files: $CADDYFILE.before-$STAMP, $ENV_FILE.before-$STAMP"
