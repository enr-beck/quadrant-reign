#!/usr/bin/env bash
# Publishes a built web interface (apps/web/dist as tar.gz) on the Hetzner server (phase 138).
# Runs as the deploy user over SSH, called by .github/workflows/deploy-web.yml:
#
#   ssh deploy@host bash -s -- <version> <archive> < deploy/deploy-web.sh
#
# Caddy serves $WEB_DIR/current (see deploy/setup-server.sh). Each version gets its own release directory;
# the symlink switches atomically, so visitors never see half a release. Old releases are kept for a quick
# manual rollback: ln -sfn <release> /var/www/quadrant-reign/current
set -euo pipefail

VERSION=${1:?usage: deploy-web.sh <version> <archive>}
ARCHIVE=${2:?missing archive}
APP=quadrant-reign
WEB_DIR=/var/www/$APP
CURRENT=$WEB_DIR/current
KEEP_RELEASES=3

step() { echo; echo "==> $*"; }
fail() { echo "::error::$*" >&2; exit 1; }

[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "invalid version $VERSION"
[ -f "$ARCHIVE" ] || fail "archive $ARCHIVE not found"
[ -d "$WEB_DIR/releases" ] && [ -w "$WEB_DIR/releases" ] || fail "$WEB_DIR/releases is missing or not writable – re-run deploy/setup-server.sh on the server as root"

RELEASE=$WEB_DIR/releases/$VERSION-$(date -u +%Y%m%dT%H%M%SZ)

step "Unpack web $VERSION to $RELEASE"
mkdir -p "$RELEASE"
tar -xzf "$ARCHIVE" -C "$RELEASE"
for file in index.html sw.js version.json; do
  [ -f "$RELEASE/$file" ] || { rm -rf "$RELEASE"; fail "$file missing in the web archive"; }
done
grep -q "\"$VERSION\"" "$RELEASE/version.json" || { rm -rf "$RELEASE"; fail "version.json does not name $VERSION"; }
# Caddy runs as its own user and only needs to read
chmod -R u=rwX,go=rX "$RELEASE"

step "Switch to web $VERSION"
ln -sfn "$RELEASE" "$CURRENT.new"
mv -T "$CURRENT.new" "$CURRENT"

step "Clean up"
rm -f "$ARCHIVE"
ls -1dt "$WEB_DIR"/releases/*/ | tail -n +$((KEEP_RELEASES + 1)) | while read -r old; do
  [ "$(readlink -f "$old")" = "$(readlink -f "$CURRENT")" ] || rm -rf "$old"
done
ls -1t "$WEB_DIR/releases"
