#!/usr/bin/env bash
# Publishes a built web interface (apps/web/dist plus worlds.json as tar.gz) on the Hetzner server (phase 138).
# Runs as the deploy user over SSH, called by .github/workflows/deploy-web.yml:
#
#   ssh deploy@host bash -s -- <version> <archive> <protocol> < deploy/deploy-web.sh
#
# Phase 165 – every area of the site has its own link (Caddy: deploy/setup-server.sh):
#   $WEB_DIR/current               overview (/) and single player (/solo/), always the version published last
#   $WEB_DIR/worlds/<id>/current   the world under /w/<id>/, the web build of the version its game server runs
#   $WEB_DIR/public/worlds.json    list of the worlds for every build (deploy/worlds-json.mjs)
# This script switches the first and the third. A world's link normally moves with its server (deploy/deploy.sh); patch
# versions deploy no server, so this script also moves the edge worlds, but only if their server runs the same minor
# version with the same protocol. Stable worlds are never touched here.
#
# Links switch atomically, so visitors never see half a release. Manual rollback of the overview:
# ln -sfn <release> /var/www/quadrant-reign/current
set -euo pipefail

VERSION=${1:?usage: deploy-web.sh <version> <archive> <protocol>}
ARCHIVE=${2:?missing archive}
PROTOCOL=${3:?missing protocol version}
APP=quadrant-reign
# DEPLOY_TEST_ROOT: only for deploy/test-deploy.sh
ROOT=${DEPLOY_TEST_ROOT:-}
APP_DIR=$ROOT/opt/$APP
WEB_DIR=$ROOT/var/www/$APP
CURRENT=$WEB_DIR/current
KEEP_RELEASES=3
LOCK_WAIT_SECONDS=900

step() { echo; echo "==> $*"; }
fail() { echo "::error::$*" >&2; exit 1; }
warn() { echo "::warning::$*"; }

[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "invalid version $VERSION"
[[ "$PROTOCOL" =~ ^[0-9]+$ ]] || fail "invalid protocol $PROTOCOL"
[ -f "$ARCHIVE" ] || fail "archive $ARCHIVE not found"
[ -d "$WEB_DIR/releases" ] && [ -w "$WEB_DIR/releases" ] || fail "$WEB_DIR/releases is missing or not writable – re-run deploy/setup-server.sh on the server as root"

# deploy.sh switches web links too; one of them at a time
exec 9> "$WEB_DIR/.deploy.lock"
flock -w "$LOCK_WAIT_SECONDS" 9 || fail "another deployment has been running for ${LOCK_WAIT_SECONDS}s"

RELEASE=$WEB_DIR/releases/$VERSION-$(date -u +%Y%m%dT%H%M%SZ)

switch_to() { # switch_to <link> <target>
  ln -sfn "$2" "$1.new"
  mv -T "$1.new" "$1"
}

step "Unpack web $VERSION to $RELEASE"
mkdir -p "$RELEASE"
tar -xzf "$ARCHIVE" -C "$RELEASE"
for file in index.html sw.js version.json worlds.json; do
  [ -f "$RELEASE/$file" ] || { rm -rf "$RELEASE"; fail "$file missing in the web archive"; }
done
grep -q "\"$VERSION\"" "$RELEASE/version.json" || { rm -rf "$RELEASE"; fail "version.json does not name $VERSION"; }
# "<id> <path>" of every edge world; fails on a broken list before anything is switched
EDGE_WORLDS=$(node -e '
  const file = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
  if (typeof file.formatVersion !== "number" || !file.worlds.length) throw new Error("no worlds");
  for (const w of file.worlds) if (w.channel === "edge") console.log(w.id, w.path);' "$RELEASE/worlds.json") || { rm -rf "$RELEASE"; fail "worlds.json in the web archive is broken"; }
# Caddy runs as its own user and only needs to read
chmod -R u=rwX,go=rX "$RELEASE"
touch "$RELEASE"

step "Switch overview and single player to web $VERSION"
if [ -d "$WEB_DIR/public" ]; then
  # Not part of the build: every version of the interface reads the same list
  mv "$RELEASE/worlds.json" "$WEB_DIR/public/worlds.json.new"
  mv "$WEB_DIR/public/worlds.json.new" "$WEB_DIR/public/worlds.json"
else
  warn "$WEB_DIR/public is missing – re-run deploy/setup-server.sh on the server as root (phase 165: worlds under /w/<id>/)"
fi
switch_to "$CURRENT" "$RELEASE"

while read -r id path; do
  [ -n "$id" ] || continue
  link=$WEB_DIR/worlds/$id/current
  [ -d "$WEB_DIR/worlds/$id" ] || { warn "$id has no web folder – re-run deploy/setup-server.sh on the server as root"; continue; }
  # The original service (path /) runs from $APP_DIR/current, every other world from its own link (phase 157)
  if [ "$path" = / ]; then server=$APP_DIR/current; else server=$APP_DIR/worlds/$id/current; fi
  server_version=$(basename "$(readlink -f "$server")"); server_version=${server_version%%-*}
  server_protocol=$(sed -n 's/^export const PROTOCOL_VERSION = \([0-9]*\);.*/\1/p' "$server/packages/game-core/src/protocol.ts" 2>/dev/null || true)
  if [ "${server_version%.*}" = "${VERSION%.*}" ] && [ "$server_protocol" = "$PROTOCOL" ]; then
    switch_to "$link" "$RELEASE"
    echo "$id (server $server_version) gets web $VERSION"
  elif [ "${VERSION##*.}" = 0 ]; then
    echo "$id (server $server_version) keeps its web interface until the server deployment of $VERSION"
  else
    warn "$id keeps its web interface: its server runs $server_version (protocol ${server_protocol:-?}), web $VERSION needs ${VERSION%.*}.x with protocol $PROTOCOL"
  fi
done <<< "$EDGE_WORLDS"

step "Clean up"
rm -f "$ARCHIVE"
IN_USE=$(for link in "$CURRENT" "$WEB_DIR"/worlds/*/current; do if [ -e "$link" ]; then readlink -f "$link"; fi; done | sort -u)
ls -1dt "$WEB_DIR"/releases/*/ | tail -n +$((KEEP_RELEASES + 1)) | while read -r old; do
  echo "$IN_USE" | grep -qxF "$(readlink -f "$old")" || rm -rf "$old"
done
ls -1t "$WEB_DIR/releases"
