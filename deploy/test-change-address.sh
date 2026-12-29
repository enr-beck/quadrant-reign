#!/usr/bin/env bash
# Dry run of deploy/change-address.sh (phase 172) with stubbed systemctl, curl and caddy in a temporary folder.
#
#   bash deploy/test-change-address.sh
set -euo pipefail

REPO=$(cd "$(dirname "$0")/.." && pwd)
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
R=$WORK/root
BIN=$WORK/bin
SITE=example.org
NEW=game.example.net
mkdir -p "$BIN"
printf '#!/bin/sh\nexit 0\n' > "$BIN/caddy"
printf '#!/bin/sh\necho "$*" >> "%s/log"\n' "$WORK" > "$BIN/systemctl"
printf '#!/bin/sh\n[ ! -f "%s/broken" ]\n' "$WORK" > "$BIN/curl"
chmod +x "$BIN"/*
export PATH=$BIN:$PATH CHANGE_ADDRESS_TEST_ROOT=$R CHANGE_ADDRESS_TEST_WAIT=0

fresh() {
  rm -rf "$R" "$WORK/log" "$WORK/broken"
  mkdir -p "$R/etc/quadrant-reign/worlds" "$R/etc/caddy"
  cp "$REPO/deploy/worlds.json" "$R/etc/quadrant-reign/"
  printf 'PORT=8787\nALLOWED_ORIGINS=https://old.example.org,https://%s.example.org\nSECRET=hidden\n' quadrant-reign > "$R/etc/quadrant-reign/env"
  echo "PORT=8790" > "$R/etc/quadrant-reign/worlds/vega.env"
  PRINT_CADDYFILE=1 bash "$REPO/deploy/setup-server.sh" "$SITE" x x > "$R/etc/caddy/Caddyfile"
  : > "$WORK/log"
}
run() { bash "$REPO/deploy/change-address.sh" "$SITE" "$NEW" <<< "$1" > "$WORK/out" 2>&1; }
check() { # check <what> <command…>
  local what=$1; shift
  if "$@"; then echo "  ok   $what"; else echo "  FAIL $what"; cat "$WORK/out"; exit 1; fi
}
not() { ! "$@"; }
state() { cat "$R/etc/quadrant-reign/env" "$R/etc/caddy/Caddyfile" | sha256sum; }

fresh; before=$(state)
check "no answer changes nothing" not run n
check "… files are the same" [ "$(state)" = "$before" ]
check "… nothing restarted" not grep -q restart "$WORK/log"
check "shows no secrets" not grep -q hidden "$WORK/out"

check "applies" run y
check "new origin is last" grep -qx "ALLOWED_ORIGINS=https://old.example.org,https://quadrant-reign.example.org,https://$NEW" "$R/etc/quadrant-reign/env"
check "the rest of the settings stays" grep -qx SECRET=hidden "$R/etc/quadrant-reign/env"
check "both addresses in the Caddyfile" grep -qx "$NEW, quadrant-reign.$SITE {" "$R/etc/caddy/Caddyfile"
for unit in quadrant-reign quadrant-reign@vega quadrant-reign@altair; do check "$unit restarted" grep -qx "restart $unit" "$WORK/log"; done
check "Caddy reloaded" grep -qx "reload caddy" "$WORK/log"

: > "$WORK/log"
check "a second run has nothing to do" run ""
check "… and restarts nothing" not grep -q . "$WORK/log"

fresh; touch "$WORK/broken"
check "a world that does not answer stops it" not run y
check "… and the old files are back" [ "$(state)" = "$before" ]

fresh; echo "ALLOWED_ORIGINS=https://old.example.org" >> "$R/etc/quadrant-reign/worlds/vega.env"
check "a world with origins of its own stops it" not run y
check "… before any change" [ "$(state)" = "$before" ]
echo "all checks passed"
