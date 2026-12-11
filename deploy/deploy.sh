#!/usr/bin/env bash
# Installs a release on the server and switches to it. Runs as the deploy user, called by
# .github/workflows/deploy-server.yml:
#
#   ssh deploy@host bash -s -- <version> <archive> < deploy/deploy.sh
#
# 1. unpack the archive (git archive, .tar.gz) to /opt/quadrant-reign/releases/<version>-<time>
# 2. npm ci without dev dependencies
# 3. back up the running game (only if the service is running)
# 4. switch the "current" symlink and restart the service
# 5. wait for /health with the new version; otherwise switch back to the previous release
# 6. keep the newest releases, delete older ones and the archive
set -euo pipefail

VERSION=${1:?usage: deploy.sh <version> <archive>}
ARCHIVE=${2:?missing archive}
APP=quadrant-reign
APP_DIR=/opt/$APP
CURRENT=$APP_DIR/current
HEALTH_URL=http://127.0.0.1:8787/health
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
  curl -fsS --max-time 5 "$HEALTH_URL" 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const h=JSON.parse(s);console.log(h.status==="ok"?h.version:"")}catch{}})'
}

wait_for_health() {
  local deadline=$((SECONDS + HEALTH_WAIT_SECONDS))
  while [ $SECONDS -lt $deadline ]; do
    [ "$(health_version)" = "$1" ] && return 0
    sleep 2
  done
  return 1
}

# Commands installed by setup-server.sh (needs root): a command added there later only exists after re-running it.
for cmd in backup season; do
  [ -x /usr/local/bin/$APP-$cmd ] || echo "::warning::/usr/local/bin/$APP-$cmd is missing – re-run deploy/setup-server.sh on the server as root"
done

if systemctl is-active --quiet $APP; then
  step "Back up the running game"
  sudo -n -u quadrant /usr/local/bin/$APP-backup
else
  echo "Service not running – no backup (first deployment)"
fi

step "Switch to $VERSION and restart"
switch_to "$RELEASE"
sudo -n systemctl restart $APP

if wait_for_health "$VERSION"; then
  echo "Server $VERSION is healthy"
else
  echo "Server $VERSION did not report healthy within ${HEALTH_WAIT_SECONDS}s – log:" >&2
  journalctl -u $APP -n 40 --no-pager >&2 || true
  if [ -n "$PREVIOUS" ] && [ -d "$PREVIOUS" ]; then
    step "Roll back to $(basename "$PREVIOUS")"
    switch_to "$PREVIOUS"
    sudo -n systemctl restart $APP
    rm -rf "$RELEASE"
  fi
  fail "deployment of $VERSION failed"
fi

step "Clean up"
rm -f "$ARCHIVE"
ls -1dt "$APP_DIR"/releases/*/ | tail -n +$((KEEP_RELEASES + 1)) | while read -r old; do
  [ "$(readlink -f "$old")" = "$(readlink -f "$CURRENT")" ] || rm -rf "$old"
done
ls -1t "$APP_DIR/releases"
