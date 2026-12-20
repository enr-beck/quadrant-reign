#!/usr/bin/env bash
# Installs a release on the server and switches to it. Runs as the deploy user, called by
# .github/workflows/deploy-server.yml:
#
#   ssh deploy@host bash -s -- <version> <archive> < deploy/deploy.sh
#
# 1. unpack the archive (git archive, .tar.gz) to /opt/quadrant-reign/releases/<version>-<time>
# 2. npm ci without dev dependencies
# 3. back up the running game of every world (only if its service is running)
# 4. switch the "current" symlink and restart the services
# 5. wait for /health with the new version in every world; otherwise switch back to the previous release
#
# Worlds (phase 153): the original service $APP plus one $APP@<id> per world that setup-server.sh installed
# (/etc/quadrant-reign/worlds/<id>.env). A world that is in deploy/worlds.json but not installed yet is skipped with a warning.
# 6. keep the newest releases, delete older ones and the archive
set -euo pipefail

VERSION=${1:?usage: deploy.sh <version> <archive>}
ARCHIVE=${2:?missing archive}
APP=quadrant-reign
APP_DIR=/opt/$APP
CURRENT=$APP_DIR/current
CONF_DIR=/etc/$APP
MAIN_PORT=8787
HEALTH_WAIT_SECONDS=60
KEEP_RELEASES=3

step() { echo; echo "==> $*"; }
fail() { echo "::error::$*" >&2; exit 1; }

[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "invalid version $VERSION"
[ -f "$ARCHIVE" ] || fail "archive $ARCHIVE not found"

RELEASE=$APP_DIR/releases/$VERSION-$(date -u +%Y%m%dT%H%M%SZ)
PREVIOUS=$(readlink -f "$CURRENT" 2>/dev/null || true)

step "Unpack $VERSION to $RELEASE"
mkdir -p "$RELEASE"
tar -xzf "$ARCHIVE" -C "$RELEASE"

step "Install dependencies"
(cd "$RELEASE" && npm ci --omit=dev --no-audit --no-fund --loglevel=error)
# Fails early if the server cannot even load (e.g. a missing dependency) – before anything is switched
(cd "$RELEASE/apps/server" && node --import tsx --input-type=module -e "await import('./src/server.ts')")

switch_to() {
  ln -sfn "$1" "$CURRENT.new"
  mv -T "$CURRENT.new" "$CURRENT"
}

health_version() {
  curl -fsS --max-time 5 "http://127.0.0.1:$2/health" 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const h=JSON.parse(s);console.log(h.status==="ok"?h.version:"")}catch{}})'
}

# wait_for_health <version> <port>
wait_for_health() {
  local deadline=$((SECONDS + HEALTH_WAIT_SECONDS))
  while [ $SECONDS -lt $deadline ]; do
    [ "$(health_version "$1" "$2")" = "$1" ] && return 0
    sleep 2
  done
  return 1
}

# Services of the installed worlds: "<unit> <port> <backup args>", the original service first
WORLDS="$APP $MAIN_PORT -"
while read -r id port path; do
  [ -n "$id" ] || continue
  [ "$port" = "$MAIN_PORT" ] && continue
  if [ -f "$CONF_DIR/worlds/$id.env" ]; then
    WORLDS="$WORLDS
$APP@$id $port --world=$id"
  else
    echo "::warning::world $id is in deploy/worlds.json but not installed – re-run deploy/setup-server.sh on the server as root"
  fi
done < <(node -e 'for (const w of JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).worlds) console.log(w.id, w.port, w.path)' "$RELEASE/deploy/worlds.json")

restart_all() {
  while read -r unit _port _args; do
    sudo -n systemctl restart "$unit"
  done <<< "$WORLDS"
}

# Commands installed by setup-server.sh (needs root): a command added there later only exists after re-running it.
for cmd in backup season; do
  [ -x /usr/local/bin/$APP-$cmd ] || echo "::warning::/usr/local/bin/$APP-$cmd is missing – re-run deploy/setup-server.sh on the server as root"
done

while read -r unit _port args; do
  if systemctl is-active --quiet "$unit"; then
    step "Back up the running game ($unit)"
    if [ "$args" = "-" ]; then
      sudo -n -u quadrant /usr/local/bin/$APP-backup
    else
      sudo -n -u quadrant /usr/local/bin/$APP-backup "${args%%=*}" "${args#*=}"
    fi
  else
    echo "$unit not running – no backup (first deployment)"
  fi
done <<< "$WORLDS"

step "Switch to $VERSION and restart"
switch_to "$RELEASE"
restart_all

FAILED=
while read -r unit port _args; do
  if wait_for_health "$VERSION" "$port"; then
    echo "$unit $VERSION is healthy"
  else
    echo "$unit $VERSION did not report healthy within ${HEALTH_WAIT_SECONDS}s – log:" >&2
    journalctl -u "$unit" -n 40 --no-pager >&2 || true
    FAILED="$FAILED $unit"
  fi
done <<< "$WORLDS"

if [ -n "$FAILED" ]; then
  if [ -n "$PREVIOUS" ] && [ -d "$PREVIOUS" ]; then
    step "Roll back to $(basename "$PREVIOUS")"
    switch_to "$PREVIOUS"
    restart_all
    rm -rf "$RELEASE"
  fi
  fail "deployment of $VERSION failed:$FAILED"
fi

step "Clean up"
rm -f "$ARCHIVE"
ls -1dt "$APP_DIR"/releases/*/ | tail -n +$((KEEP_RELEASES + 1)) | while read -r old; do
  [ "$(readlink -f "$old")" = "$(readlink -f "$CURRENT")" ] || rm -rf "$old"
done
ls -1t "$APP_DIR/releases"
