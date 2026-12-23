#!/usr/bin/env bash
# Installs a release on the server and switches the chosen worlds to it. Runs as the deploy user, called by
# .github/workflows/deploy-server.yml:
#
#   ssh deploy@host bash -s -- <version> <archive> [edge|stable|all] < deploy/deploy.sh
#
# 1. unpack the archive (git archive, .tar.gz) to /opt/quadrant-reign/releases/<version>-<time>
# 2. npm ci without dev dependencies
# 3. choose the worlds: those whose "channel" in deploy/worlds.json matches the target (phase 157; default edge,
#    "all" = every world); a world without channel is edge
# 4. back up the running game of every chosen world (only if its service is running)
# 5. switch the chosen worlds' "current" links and restart their services
# 6. wait for /health with the new version in every chosen world; otherwise switch them back to their previous release and
#    check that they answer again. The same happens if the restart command itself fails (systemctl or sudo). A server never replaces a game state it cannot read (it refuses to start), so a world
#    whose state only fits the failed version stays down with its data untouched until the backup from step 4 is restored
# 7. keep the newest releases plus every release a world still runs, delete older ones and the archive
#
# Worlds (phase 153): the original service $APP plus one $APP@<id> per world that setup-server.sh installed
# (/etc/quadrant-reign/worlds/<id>.env). A world that is in deploy/worlds.json but not installed yet is skipped with a warning.
# Releases per world (phase 157): the original service runs from $APP_DIR/current, every other world from
# $APP_DIR/worlds/<id>/current, so stable worlds can stay on an older release. Until setup-server.sh has installed
# that unit (the $APP@ unit still uses $APP_DIR/current), all worlds share one link and move together.
#
# Protocol guard: there is only one web interface (deploy-web.yml, newest tag). If an edge deployment changes
# PROTOCOL_VERSION, stable worlds on the old protocol lock their players out until they get the version too. They are not
# switched here (that needs the approval of the environment game-server-stable): the last line "STABLE_BEHIND=<ids>"
# names them, and deploy-server.yml then starts a stable deployment that waits for the approval.
# Other changes in packages/game-core (costs, rules the client computes itself) are only reported as a warning.
set -euo pipefail

VERSION=${1:?usage: deploy.sh <version> <archive> [edge|stable|all]}
ARCHIVE=${2:?missing archive}
TARGET=${3:-edge}
APP=quadrant-reign
# DEPLOY_TEST_ROOT: only for a local dry run with stubbed commands (planning/phase-157-stable-worlds.md)
ROOT=${DEPLOY_TEST_ROOT:-}
APP_DIR=$ROOT/opt/$APP
CURRENT=$APP_DIR/current
WORLDS_DIR=$APP_DIR/worlds
CONF_DIR=$ROOT/etc/$APP
WORLD_UNIT=$ROOT/etc/systemd/system/$APP@.service
MAIN_PORT=8787
HEALTH_WAIT_SECONDS=${DEPLOY_TEST_HEALTH_WAIT:-60}
KEEP_RELEASES=3

step() { echo; echo "==> $*"; }
fail() { echo "::error::$*" >&2; exit 1; }
warn() { echo "::warning::$*"; }

[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "invalid version $VERSION"
[[ "$TARGET" =~ ^(edge|stable|all)$ ]] || fail "invalid target $TARGET (edge, stable or all)"
[ -f "$ARCHIVE" ] || fail "archive $ARCHIVE not found"

RELEASE=$APP_DIR/releases/$VERSION-$(date -u +%Y%m%dT%H%M%SZ)

step "Unpack $VERSION to $RELEASE"
mkdir -p "$RELEASE"
tar -xzf "$ARCHIVE" -C "$RELEASE"

step "Install dependencies"
(cd "$RELEASE" && npm ci --omit=dev --no-audit --no-fund --loglevel=error)
# Fails early if the server cannot even load (e.g. a missing dependency) – before anything is switched
(cd "$RELEASE/apps/server" && node --import tsx --input-type=module -e "await import('./src/server.ts')")

switch_to() { # switch_to <link> <release>
  mkdir -p "$(dirname "$1")"
  ln -sfn "$2" "$1.new"
  mv -T "$1.new" "$1"
}

health_field() { # health_field <port> <field>: the field of /health if the status is ok
  curl -fsS --max-time 5 "http://127.0.0.1:$1/health" 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const h=JSON.parse(s);console.log(h.status==="ok"?(h[process.argv[1]]??""):"")}catch{}})' "$2"
}

wait_for_health() { # wait_for_health <version> <port>
  local deadline=$((SECONDS + HEALTH_WAIT_SECONDS))
  while [ $SECONDS -lt $deadline ]; do
    [ "$(health_field "$2" version)" = "$1" ] && return 0
    sleep 2
  done
  return 1
}

protocol_of() { # protocol_of <release dir>: PROTOCOL_VERSION of its game-core
  sed -n 's/^export const PROTOCOL_VERSION = \([0-9]*\);.*/\1/p' "$1/packages/game-core/src/protocol.ts" 2>/dev/null
}

PER_WORLD=
grep -q "$WORLDS_DIR/%i/current" "$WORLD_UNIT" 2>/dev/null && PER_WORLD=1
[ -n "$PER_WORLD" ] || warn "$WORLD_UNIT still runs every world from $CURRENT – all worlds move together until deploy/setup-server.sh is re-run on the server as root (phase 157)"

# All installed worlds: unit, port, backup args, release link, channel; the original service first
UNITS=(); PORTS=(); ARGS=(); LINKS=(); CHANNELS=(); IDS=()
while read -r id port channel; do
  [ -n "$id" ] || continue
  if [ "$port" = "$MAIN_PORT" ]; then
    UNITS=("$APP" "${UNITS[@]}"); PORTS=("$port" "${PORTS[@]}"); ARGS=("-" "${ARGS[@]}")
    LINKS=("$CURRENT" "${LINKS[@]}"); CHANNELS=("$channel" "${CHANNELS[@]}"); IDS=("$id" "${IDS[@]}")
  elif [ -f "$CONF_DIR/worlds/$id.env" ]; then
    UNITS+=("$APP@$id"); PORTS+=("$port"); ARGS+=("--world=$id"); CHANNELS+=("$channel"); IDS+=("$id")
    if [ -n "$PER_WORLD" ]; then LINKS+=("$WORLDS_DIR/$id/current"); else LINKS+=("$CURRENT"); fi
  else
    warn "world $id is in deploy/worlds.json but not installed – re-run deploy/setup-server.sh on the server as root"
  fi
done < <(node -e 'for (const w of JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).worlds) console.log(w.id, w.port, w.channel ?? "edge")' "$RELEASE/deploy/worlds.json")

# Chosen worlds (indexes into the lists above)
SELECTED=()
is_selected() { local i; for i in "${SELECTED[@]}"; do [ "$i" = "$1" ] && return 0; done; return 1; }
for i in "${!UNITS[@]}"; do
  if [ "$TARGET" = all ] || [ "${CHANNELS[$i]}" = "$TARGET" ]; then SELECTED+=("$i"); fi
done

NEW_PROTOCOL=$(protocol_of "$RELEASE")
BEHIND=() # stable worlds on another protocol after an edge deployment
for i in "${!UNITS[@]}"; do
  is_selected "$i" && continue
  running=$(readlink -f "${LINKS[$i]}" 2>/dev/null || true)
  # A shared link (before the migration) moves the world anyway
  for j in "${SELECTED[@]}"; do
    if [ "${LINKS[$j]}" = "${LINKS[$i]}" ]; then
      warn "${IDS[$i]} (${CHANNELS[$i]}) shares $CURRENT with ${IDS[$j]} and comes along"
      SELECTED+=("$i"); continue 2
    fi
  done
  [ -n "$running" ] && [ -d "$running" ] || continue
  old_protocol=$(protocol_of "$running")
  if [ "$TARGET" = edge ] && [ -n "$old_protocol" ] && [ "$old_protocol" != "$NEW_PROTOCOL" ]; then
    warn "${IDS[$i]} (stable) runs protocol $old_protocol, $VERSION has $NEW_PROTOCOL – the web interface of this version locks its players out until a stable deployment follows"
    BEHIND+=("${IDS[$i]}"); continue
  fi
  # diff exits with 1 when the folders differ; only the number of lines counts
  changed=$( (diff -rq "$running/packages/game-core/src" "$RELEASE/packages/game-core/src" 2>/dev/null || true) | wc -l)
  if [ -n "$old_protocol" ] && [ "$old_protocol" != "$NEW_PROTOCOL" ]; then
    warn "${IDS[$i]} stays on $(basename "$running") with protocol $old_protocol, $VERSION has $NEW_PROTOCOL – it only works with a matching web interface"
  elif [ "$changed" -gt 0 ]; then
    warn "${IDS[$i]} stays on $(basename "$running"); game-core differs from $VERSION in $changed file(s) – the web interface may show costs or rules the world does not use"
  else
    echo "${IDS[$i]} stays on $(basename "$running")"
  fi
done
[ "${#SELECTED[@]}" -gt 0 ] || fail "no installed world has channel $TARGET"

step "Worlds for $VERSION (target $TARGET): $(for i in "${SELECTED[@]}"; do printf '%s ' "${IDS[$i]}"; done)"

# Commands installed by setup-server.sh (needs root): a command added there later only exists after re-running it.
for cmd in backup season; do
  [ -x $ROOT/usr/local/bin/$APP-$cmd ] || warn "/usr/local/bin/$APP-$cmd is missing – re-run deploy/setup-server.sh on the server as root"
done

for i in "${SELECTED[@]}"; do
  unit=${UNITS[$i]}; args=${ARGS[$i]}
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
done

# Previous release per link (a link is switched once, even if worlds share it)
declare -A PREVIOUS=()
for i in "${SELECTED[@]}"; do
  link=${LINKS[$i]}
  [ -n "${PREVIOUS[$link]+x}" ] || PREVIOUS[$link]=$(readlink -f "$link" 2>/dev/null || true)
done

# restart_selected: restarts every chosen world, also after a failed command; RESTART_FAILED names the units whose
# restart command failed (the caller decides – set -e must not end the script between the switch and the rollback)
RESTART_FAILED=
restart_selected() {
  local i
  RESTART_FAILED=
  for i in "${SELECTED[@]}"; do
    sudo -n systemctl restart "${UNITS[$i]}" || RESTART_FAILED="$RESTART_FAILED ${UNITS[$i]}"
  done
}
restart_failed() { case " $RESTART_FAILED " in *" $1 "*) return 0;; *) return 1;; esac; }

step "Switch to $VERSION and restart"
for link in "${!PREVIOUS[@]}"; do switch_to "$link" "$RELEASE"; done
restart_selected

FAILED=
for i in "${SELECTED[@]}"; do
  unit=${UNITS[$i]}
  if restart_failed "$unit"; then
    echo "::error::the restart command for $unit failed – rolling back" >&2
    journalctl -u "$unit" -n 40 --no-pager >&2 || true
    FAILED="$FAILED $unit"
  elif wait_for_health "$VERSION" "${PORTS[$i]}"; then
    echo "$unit $VERSION is healthy"
  else
    echo "$unit $VERSION did not report healthy within ${HEALTH_WAIT_SECONDS}s – log:" >&2
    journalctl -u "$unit" -n 40 --no-pager >&2 || true
    FAILED="$FAILED $unit"
  fi
done

if [ -n "$FAILED" ]; then
  step "Roll back"
  for link in "${!PREVIOUS[@]}"; do
    previous=${PREVIOUS[$link]}
    if [ -n "$previous" ] && [ -d "$previous" ]; then
      echo "$link -> $(basename "$previous")"
      switch_to "$link" "$previous"
    else
      rm -f "$link"
    fi
  done
  restart_selected
  for i in "${SELECTED[@]}"; do
    unit=${UNITS[$i]}; previous=${PREVIOUS[${LINKS[$i]}]}
    [ -n "$previous" ] && [ -d "$previous" ] || continue
    old=$(basename "$previous"); old=${old%%-*}
    if restart_failed "$unit"; then
      echo "::error::the restart command for $unit failed again during the rollback. Its link points to $old, but the running process may still be another version. Check it on the server as root: systemctl status $unit; systemctl restart $unit" >&2
    fi
    if wait_for_health "$old" "${PORTS[$i]}"; then
      echo "$unit is back on $old"
    else
      echo "$unit is still down on $old – log:" >&2
      journalctl -u "$unit" -n 20 --no-pager >&2 || true
      world=; [ "${ARGS[$i]}" = "-" ] || world="--world ${IDS[$i]} "
      echo "::error::$unit is still down on $old. Its data is unchanged. If the log says the game state is unreadable, restore the backup made before this deployment: systemctl stop $unit; sudo -u quadrant $APP-backup ${world}list; sudo -u quadrant $APP-backup ${world}restore <name> --game-only; systemctl start $unit" >&2
    fi
  done
  rm -rf "$RELEASE"
  fail "deployment of $VERSION failed:$FAILED"
fi

step "Versions of all worlds"
for i in "${!UNITS[@]}"; do
  printf '%-10s %-7s %s\n' "${IDS[$i]}" "${CHANNELS[$i]}" "$(health_field "${PORTS[$i]}" version || true)"
done

step "Clean up"
rm -f "$ARCHIVE"
IN_USE=$(for link in "$CURRENT" "$WORLDS_DIR"/*/current; do if [ -e "$link" ]; then readlink -f "$link"; fi; done | sort -u)
ls -1dt "$APP_DIR"/releases/*/ | tail -n +$((KEEP_RELEASES + 1)) | while read -r old; do
  echo "$IN_USE" | grep -qxF "$(readlink -f "$old")" || rm -rf "$old"
done
ls -1t "$APP_DIR/releases"
# Read by deploy-server.yml: stable worlds that need the version (protocol) – empty if none
echo "STABLE_BEHIND=${BEHIND[*]}"
