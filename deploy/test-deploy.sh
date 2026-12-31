#!/usr/bin/env bash
# Dry run of deploy/deploy.sh (phase 157) and deploy/deploy-web.sh (phase 165) with stubbed sudo, systemctl, curl, npm and journalctl in a temporary folder:
# which worlds a target (edge, stable, all, a world id) switches, that server and web interface of a world move together,
# the protocol guard, the rollback, the cleanup and /worlds.json.
#
#   bash deploy/test-deploy.sh
#
# Needs real symbolic links (Linux, macOS); Git Bash on Windows without them skips the test. Runs in ci.yml.
set -euo pipefail

REPO=$(cd "$(dirname "$0")/.." && pwd)
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
if ! ln -s "$WORK" "$WORK/link-probe" 2>/dev/null || [ "$(readlink -f "$WORK/link-probe")" != "$(readlink -f "$WORK")" ]; then
  echo "SKIP: no symbolic links here (Git Bash on Windows) – the test runs in ci.yml"
  exit 0
fi

R=$WORK/root
A=$R/opt/quadrant-reign
W=$R/var/www/quadrant-reign
BIN=$WORK/bin
mkdir -p "$BIN" "$A/releases" "$W/releases" "$R/etc/quadrant-reign/worlds" "$R/etc/systemd/system" "$R/usr/local/bin" "$R/state"
export DEPLOY_TEST_ROOT=$R DEPLOY_TEST_HEALTH_WAIT=3

# node: the load check of the server (node --import tsx …) passes, everything else is the real node
REAL_NODE=$(command -v node)
printf '#!/usr/bin/env bash\nfor a in "$@"; do [ "$a" = --import ] && exit 0; done\nexec "%s" "$@"\n' "$REAL_NODE" > "$BIN/node"
printf '#!/bin/sh\nexit 0\n' > "$BIN/npm"
printf '#!/bin/sh\necho "(log)"\n' > "$BIN/journalctl"
cat > "$BIN/sudo" <<'EOF'
#!/usr/bin/env bash
while [ "${1:-}" = -n ] || [ "${1:-}" = -u ]; do [ "$1" = -u ] && shift; shift; done
if [ "$(basename "$1")" = quadrant-reign-backup ]; then shift; echo "backup $*" >> "$DEPLOY_TEST_ROOT/state/log"; exit 0; fi
exec "$@"
EOF
# systemctl restart <unit>: reads the unit's release like systemd would and writes its /health answer to state/<port>
cat > "$BIN/systemctl" <<'EOF'
#!/usr/bin/env bash
R=$DEPLOY_TEST_ROOT; A=$R/opt/quadrant-reign
if [ "$1" = is-active ]; then [ -f "$R/state/active-$3" ]; exit; fi
unit=$2; id=${unit#quadrant-reign@}
# state/restart-fails-<unit>: number of restart commands that fail from now on
if [ -f "$R/state/restart-fails-$unit" ]; then
  n=$(cat "$R/state/restart-fails-$unit")
  if [ "$n" -gt 0 ]; then echo $((n - 1)) > "$R/state/restart-fails-$unit"; echo "Failed to restart $unit" >&2; exit 1; fi
fi
if [ "$unit" = quadrant-reign ]; then link=$A/current; port=8787
else
  port=$(sed -n 's/^PORT=//p' "$R/etc/quadrant-reign/worlds/$id.env")
  if grep -q 'worlds/%i/current' "$R/etc/systemd/system/quadrant-reign@.service"; then link=$A/worlds/$id/current; else link=$A/current; fi
fi
rel=$(readlink -f "$link"); v=$(basename "$rel"); v=${v%%-*}
status=ok; [ -f "$R/state/broken-$unit-$v" ] && status=broken
echo "{\"status\":\"$status\",\"version\":\"$v\"}" > "$R/state/$port"
touch "$R/state/active-$unit"; echo "restart $unit $v" >> "$R/state/log"
EOF
cat > "$BIN/curl" <<'EOF'
#!/usr/bin/env bash
url=${*: -1}; port=${url#http://127.0.0.1:}; port=${port%%/*}
cat "$DEPLOY_TEST_ROOT/state/$port" 2>/dev/null || exit 7
EOF
chmod +x "$BIN"/*
export PATH=$BIN:$PATH

printf '#!/bin/sh\n' | tee "$R/usr/local/bin/quadrant-reign-backup" > "$R/usr/local/bin/quadrant-reign-season"
chmod +x "$R/usr/local/bin/"*
echo "PORT=8790" > "$R/etc/quadrant-reign/worlds/vega.env"
echo "PORT=8791" > "$R/etc/quadrant-reign/worlds/altair.env"
# Unit before phase 157: every world runs from the shared link
echo "WorkingDirectory=$A/current/apps/server" > "$R/etc/systemd/system/quadrant-reign@.service"

FAILURES=0
check() { # check <description> <command…>
  local what=$1; shift
  if "$@"; then echo "  ok   $what"; else echo "  FAIL $what"; FAILURES=$((FAILURES + 1)); fi
}
runs() { # runs <world> <version>: the world's link points to a release of that version
  local link=$A/current
  [ "$1" = prisma ] || { grep -q 'worlds/%i/current' "$R/etc/systemd/system/quadrant-reign@.service" && link=$A/worlds/$1/current; }
  local v; v=$(basename "$(readlink -f "$link")"); [ "${v%%-*}" = "$2" ]
}
# result <world> <before> <server> <result>: the line of the world in the table of deploy-summary.sh, web interface aside
result() { bash "$REPO/deploy/deploy-summary.sh" "$WORK/out" 1.2.3 test | grep -E "^\| $1 \| (edge|stable) \| $2 \| $3 \| [^|]* \| .*$4" > /dev/null; }
logged() { grep -qxF "$1" "$R/state/log"; }
not_logged() { ! grep -qxF "$1" "$R/state/log"; }
web_is() { grep -q "\"$2\"" "$W/worlds/$1/current/version.json" 2>/dev/null; }
overview_is() { grep -q "\"$1\"" "$W/current/version.json"; }
web_kept() { compgen -G "$W/releases/$1-*" > /dev/null; }
release_kept() { compgen -G "$A/releases/$1-*" > /dev/null; }

web_files() { # web_files <folder> <version>
  mkdir -p "$1"
  touch "$1/index.html" "$1/sw.js"
  echo "{\"version\":\"$2\",\"build\":\"test\"}" > "$1/version.json"
}
STATUS=0
deploy_web() { # deploy_web <version> <protocol>
  echo; echo "deploy web $1 (protocol $2)"
  web_files "$WORK/web-$1" "$1"
  node "$REPO/deploy/worlds-json.mjs" > "$WORK/web-$1/worlds.json"
  tar -czf "$WORK/web-$1.tgz" -C "$WORK/web-$1" .
  STATUS=0
  bash "$REPO/deploy/deploy-web.sh" "$1" "$WORK/web-$1.tgz" "$2" > "$WORK/out" 2>&1 || STATUS=$?
  grep -E '::(warning|error)::' "$WORK/out" | sed -E 's/^::(warning|error)::/       \1: /' || true
  sleep 1
}
deploy() { # deploy <version> <protocol> <game-core content> [target]
  echo; echo "deploy $1 (protocol $2, target ${4:-edge})"
  local src=$WORK/src-$1
  mkdir -p "$src/web-dist" "$src/deploy" "$src/packages/game-core/src" "$src/apps/server/src"
  cp "$REPO/deploy/worlds.json" "$src/deploy/"
  echo "export const PROTOCOL_VERSION = $2;" > "$src/packages/game-core/src/protocol.ts"
  echo "$3" > "$src/packages/game-core/src/costs.ts"
  web_files "$src/web-dist" "$1"
  tar -czf "$WORK/release-$1.tgz" -C "$src" .
  : > "$R/state/log"
  STATUS=0
  bash "$REPO/deploy/deploy.sh" "$1" "$WORK/release-$1.tgz" ${4:+"$4"} > "$WORK/out" 2>&1 || STATUS=$?
  # shown without the workflow command, so GitHub does not turn the expected warnings into annotations of the CI run
  cp "$WORK/out" "$WORK/out-$1"
  grep -E '::(warning|error)::' "$WORK/out" | sed -E 's/^::(warning|error)::/       \1: /' || true
  sleep 1 # release folders are named by the second
}

deploy 0.1.0 56 a
check "before the migration all worlds move together" runs vega 0.1.0
check "  (deployment succeeded)" test "$STATUS" = 0
check "  warns that setup-server.sh is missing" grep -q 'still runs every world' "$WORK/out"

# Migration as setup-server.sh does it: own unit links, starting on the release they ran
echo "WorkingDirectory=$A/worlds/%i/current/apps/server" > "$R/etc/systemd/system/quadrant-reign@.service"
for id in vega altair; do mkdir -p "$A/worlds/$id"; ln -sfn "$(readlink -f "$A/current")" "$A/worlds/$id/current"; done

deploy 0.2.0 56 b
check "edge: Prisma gets 0.2.0" runs prisma 0.2.0
check "edge: Vega and Altair stay on 0.1.0" runs vega 0.1.0
check "  Altair too" runs altair 0.1.0
check "  only Prisma is backed up and restarted" not_logged "restart quadrant-reign@vega 0.2.0"
check "  warns that game-core differs" grep -q 'game-core differs from 0.2.0' "$WORK/out"
check "  the summary shows Prisma as updated" result prisma 0.1.0 0.2.0 updated
check "  and Vega as unchanged" result vega 0.1.0 0.1.0 unchanged

deploy 0.3.0 56 c
deploy 0.4.0 56 d
check "a release a stable world still runs is never cleaned up" release_kept 0.1.0

deploy 0.4.0 56 d stable
check "stable: Vega gets 0.4.0" runs vega 0.4.0
check "  Altair too" runs altair 0.4.0
check "  backed up before" logged "backup --world vega"
check "  Prisma untouched" not_logged "restart quadrant-reign 0.4.0"
check "  releases nobody runs any more are cleaned up" bash -c '! compgen -G "$0/releases/0.1.0-*" > /dev/null && ! compgen -G "$0/releases/0.2.0-*" > /dev/null' "$A"

deploy 0.5.0 57 e
check "protocol change: Prisma gets 0.5.0" runs prisma 0.5.0
check "  the stable worlds wait for their own (approved) deployment" runs vega 0.4.0
check "  with a warning" grep -q 'runs protocol 56, 0.5.0 has 57' "$WORK/out"
check "  and named for deploy-server.yml" grep -qx 'STABLE_BEHIND=vega altair' "$WORK/out"
check "an edge deployment without protocol change names none" bash -c 'grep -qx "STABLE_BEHIND=" "$0"' "$WORK/out-0.3.0"

touch "$R/state/broken-quadrant-reign@vega-0.6.0"
deploy 0.6.0 57 f all
check "a failing world fails the deployment" test "$STATUS" != 0
check "  and every chosen world goes back" runs prisma 0.5.0
check "  Vega too" runs vega 0.4.0
check "  the failed release is removed" bash -c '! compgen -G "$0/releases/0.6.0-*" > /dev/null' "$A"

check "  and answers again" grep -q "quadrant-reign@vega is back on 0.4.0" "$WORK/out"
check "  the summary shows it as rolled back" result vega 0.4.0 0.4.0 'rolled back'
check "  Prisma too" result prisma 0.5.0 0.5.0 'rolled back'

touch "$R/state/broken-quadrant-reign-0.6.1" "$R/state/broken-quadrant-reign-0.5.0"
deploy 0.6.1 57 f
check "a world that does not come back after the rollback is reported" grep -q 'quadrant-reign is still down on 0.5.0' "$WORK/out"
check "  with the way to the backup" grep -q 'quadrant-reign-backup list' "$WORK/out"
check "  and stays on its previous release" runs prisma 0.5.0
check "  the summary shows that it does not answer" result prisma 0.5.0 – 'does not answer'
check "  and the others as unchanged" result vega 0.4.0 0.4.0 unchanged
rm "$R/state/broken-quadrant-reign-0.5.0"

echo 1 > "$R/state/restart-fails-quadrant-reign@vega"
deploy 0.6.2 57 f all
check "a failing restart command fails the deployment" test "$STATUS" != 0
check "  and is named" grep -q 'the restart command for quadrant-reign@vega failed' "$WORK/out"
check "  Vega goes back" runs vega 0.4.0
check "  every other chosen world too" bash -c '[ "$(basename "$(readlink -f "$0/worlds/altair/current")" | cut -d- -f1)" = 0.4.0 ] && [ "$(basename "$(readlink -f "$0/current")" | cut -d- -f1)" = 0.5.0 ]' "$A"
check "  they are restarted on their previous release" logged "restart quadrant-reign@vega 0.4.0"
check "  and answer again" grep -q 'quadrant-reign@vega is back on 0.4.0' "$WORK/out"
check "  the failed release is removed" bash -c '! compgen -G "$0/releases/0.6.2-*" > /dev/null' "$A"

echo 99 > "$R/state/restart-fails-quadrant-reign"
deploy 0.6.3 57 f
check "a restart that also fails in the rollback is reported" grep -q 'quadrant-reign failed again during the rollback' "$WORK/out"
check "  the script still finishes the rollback" grep -q 'deployment of 0.6.3 failed: quadrant-reign' "$WORK/out"
check "  and the link points to the previous release" runs prisma 0.5.0
rm "$R/state/restart-fails-quadrant-reign"

deploy 0.7.0 57 g nightly
check "an unknown target is refused" test "$STATUS" != 0
check "  and moves nothing" runs prisma 0.5.0
check "  the summary says that there is no result" bash -c 'bash "$0" "$1" 0.7.0 nightly | grep -q "^No result for the worlds"' "$REPO/deploy/deploy-summary.sh" "$WORK/out"

echo; echo "Phase 165: web interface per world"
deploy_web 0.7.0 57
check "before setup-server.sh: the overview is published" overview_is 0.7.0
check "  with a warning" grep -q 'public is missing' "$WORK/out"
# As setup-server.sh does it: every world starts on the interface published last
mkdir -p "$W/public"
for id in vega altair prisma; do mkdir -p "$W/worlds/$id"; ln -sfn "$W/current" "$W/worlds/$id/current"; done
check "worlds start on the interface published last" web_is vega 0.7.0

deploy_web 0.8.0 58
check "web: overview gets 0.8.0" overview_is 0.8.0
check "  /worlds.json lists every world and the single player" node -e 'const f=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));process.exit(f.formatVersion===1&&f.worlds.map(w=>w.webPath).join()==="/w/vega/,/w/altair/,/w/prisma/"&&f.solo.webPath==="/solo/"?0:1)' "$W/public/worlds.json"
check "  and does not stay in the build" test ! -e "$W/current/worlds.json"

deploy 0.8.0 58 h
check "edge: Prisma's server gets 0.8.0" runs prisma 0.8.0
check "  and its web interface with it" test "$(basename "$(readlink -f "$W/worlds/prisma/current")")" = "$(basename "$(readlink -f "$A/current")")-world"
check "  worlds without their own web build are still named for stable-follow" grep -qx 'STABLE_BEHIND=vega altair' "$WORK/out"

deploy 0.7.0 57 g vega
check "one world: Vega gets 0.7.0" runs vega 0.7.0
check "  with its web interface" web_is vega 0.7.0
check "  Altair stays on 0.4.0" runs altair 0.4.0
check "  the summary shows the web interface" bash -c 'grep -qx "WORLD=vega|stable|0.4.0|0.7.0|0.7.0|updated" "$0"' "$WORK/out"
deploy 0.4.0 56 d altair
check "every world on its own version and protocol: Altair 0.4.0" web_is altair 0.4.0
check "  Vega 0.7.0" web_is vega 0.7.0
check "  Prisma 0.8.0" web_is prisma 0.8.0
check "  overview untouched" overview_is 0.8.0

deploy_web 0.8.1 58
check "patch tag: overview gets 0.8.1" overview_is 0.8.1
check "  Prisma's interface too" web_is prisma 0.8.1
check "  its server does not" runs prisma 0.8.0
check "  the stable worlds keep theirs" web_is vega 0.7.0

deploy 0.9.0 59 i
check "protocol change: worlds with their own web build are not behind" grep -qx 'STABLE_BEHIND=' "$WORK/out"
check "  and keep working on theirs" web_is altair 0.4.0

deploy_web 0.8.2 58
check "a patch for another protocol leaves Prisma alone" web_is prisma 0.9.0
check "  with a warning" grep -q 'prisma keeps its web interface' "$WORK/out"
deploy_web 0.10.0 59
check "a minor tag leaves Prisma to the server deployment" web_is prisma 0.9.0
check "  without a warning" bash -c '! grep -q "::warning::" "$0"' "$WORK/out"
check "web builds a world still uses are never cleaned up" web_kept 0.4.0
check "  others are" bash -c '! compgen -G "$0/releases/0.8.1-*" > /dev/null' "$W"

touch "$R/state/broken-quadrant-reign@altair-0.10.0"
deploy 0.10.0 59 j stable
check "rollback: server and web interface go back together" runs altair 0.4.0
check "  Altair's interface" web_is altair 0.4.0
check "  Vega's server" runs vega 0.7.0
check "  Vega's interface" web_is vega 0.7.0
check "  the failed web build is removed" bash -c '! compgen -G "$0/releases/0.10.0-*-world" > /dev/null' "$W"

echo
if [ "$FAILURES" -gt 0 ]; then echo "$FAILURES check(s) failed"; exit 1; fi
echo "all checks passed"
