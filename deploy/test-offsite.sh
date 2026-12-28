#!/usr/bin/env bash
# Rehearses the off-site copies (phase 168) with a real local game server and test data: back up two worlds, fetch the
# encrypted sets with deploy/offsite-pull.mjs, decrypt them, restore them into an empty folder and start the server on it.
# age, tar, the backup command and the server are real; ssh and sudo are stubbed, nothing leaves this machine.
#
#   npm ci && bash deploy/test-offsite.sh        needs age (apt install age); runs in ci.yml
set -euo pipefail

REPO=$(cd "$(dirname "$0")/.." && pwd)
command -v age > /dev/null || { echo "age is missing (apt install age)" >&2; exit 1; }
WORK=$(mktemp -d)
SERVER_PID=
cleanup() { [ -z "$SERVER_PID" ] || kill "$SERVER_PID" 2>/dev/null || true; rm -rf "$WORK"; }
trap cleanup EXIT

R=$WORK/root; DATA=$R/data; PC=$WORK/pc; BIN=$WORK/bin
mkdir -p "$R/etc/quadrant-reign/worlds" "$DATA/worlds/vega" "$BIN"
export OFFSITE_TEST_ROOT=$R OFFSITE_TEST_SSH=$BIN/ssh REPO
export PORT; PORT=$(node -e 'const s=require("net").createServer().listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')

FAILURES=0
check() { # check <description> <command…>
  local what=$1; shift
  if "$@"; then echo "  ok   $what"; else echo "  FAIL $what"; FAILURES=$((FAILURES + 1)); fi
}
not() { ! "$@"; }

# ssh: only the words after user@host reach the server, as SSH_ORIGINAL_COMMAND of the forced command
cat > "$BIN/ssh" <<'EOS'
#!/usr/bin/env bash
while [ $# -gt 0 ] && [[ "$1" != *@* ]]; do shift; done
shift
[ ! -f "$OFFSITE_TEST_ROOT/unreachable" ] || { echo "connection timed out" >&2; exit 255; }
if [ -f "$OFFSITE_TEST_ROOT/cut" ] && [ "$1" = get ]; then
  SSH_ORIGINAL_COMMAND="$*" bash "$REPO/deploy/offsite-send.sh" | head -c 300; exit 255
fi
SSH_ORIGINAL_COMMAND="$*" exec bash "$REPO/deploy/offsite-send.sh"
EOS
cat > "$BIN/sudo" <<'EOS'
#!/usr/bin/env bash
[ "$1 $2 $3 $4" = "-n -u quadrant /usr/local/bin/quadrant-reign-offsite" ] || { echo "sudo: not allowed: $*" >&2; exit 1; }
shift 4; exec bash "$REPO/deploy/offsite-send.sh" "$@"
EOS
chmod +x "$BIN"/*
export PATH=$BIN:$PATH NODE_NO_WARNINGS=1

env_file() { # env_file <file> <world> <data folder>
  { echo "WORLD_ID=$2"; echo "DATA_FILE=$3/game.json"; echo "BACKUP_DIR=$3/backups"
    for db in CHAT ACCOUNTS FEEDBACK HOSTILITY SEASONS PUSH ACHIEVEMENTS; do echo "${db}_FILE=$3/$(echo "$db" | tr '[:upper:]' '[:lower:]').db"; done
    echo "SETTINGS_FILE=$3/settings.json"; } > "$1"
}
env_file "$R/etc/quadrant-reign/env" prisma "$DATA"
env_file "$R/etc/quadrant-reign/worlds/vega.env" vega "$DATA/worlds/vega"

server_cmd() { # server_cmd <env file> <script> [args]: like the installed commands, with the configuration of a world
  (set -a; . "$1"; set +a; unset WORLD_ID; cd "$REPO/apps/server"; exec node --import tsx "src/$2" "${@:3}")
}
start_server() { # start_server <env file>: waits for /health
  (set -a; . "$1"; set +a; unset WORLD_ID; cd "$REPO/apps/server"
   HOST=127.0.0.1 TICK_SECONDS=3600 TEST_TICK_ENDPOINT=true AI_OPPONENTS=2 AI_PER_RACE=0 PUSH_ENABLED=false BACKUP_INTERVAL_MINUTES=0 exec node --import tsx src/main.ts) > "$WORK/server.log" 2>&1 &
  SERVER_PID=$!
  for _ in $(seq 60); do curl -fsS --noproxy '*' "http://127.0.0.1:$PORT/health" > "$WORK/health" 2>/dev/null && return 0; sleep 0.5; done
  cat "$WORK/server.log" >&2; return 1
}
stop_server() { kill "$SERVER_PID"; wait "$SERVER_PID" 2>/dev/null || true; SERVER_PID=; }
tick_of() { node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).tick)' "$WORK/health"; }
account() { # account <env file> <create|find>: test account "Kapitaen"
  (set -a; . "$1"; set +a; cd "$REPO/apps/server"; node --import tsx --input-type=module -e '
    const { AccountStore } = await import("./src/accounts.ts");
    const store = AccountStore.open(process.env.ACCOUNTS_FILE);
    if (process.argv[1] === "create") store.create("Kapitaen", "test-hash", Date.now());
    console.log(store.findByUsername("Kapitaen") ? "found" : "missing"); store.close();' "$2")
}
pull() { node "$REPO/deploy/offsite-pull.mjs" --host qr-offsite@test --key "$WORK/no-key" --dir "$PC" "$@" > "$WORK/out" 2>&1; }

echo "Test data: a game with five ticks and an account"
start_server "$R/etc/quadrant-reign/env"
for _ in 1 2 3 4 5; do curl -fsS --noproxy '*' -X POST "http://127.0.0.1:$PORT/test/tick" > /dev/null; done
curl -fsS --noproxy '*' "http://127.0.0.1:$PORT/health" > "$WORK/health"; TICK=$(tick_of)
stop_server
account "$R/etc/quadrant-reign/env" create > /dev/null
cp "$DATA/game.json" "$DATA/worlds/vega/game.json"
server_cmd "$R/etc/quadrant-reign/env" backupCli.ts > /dev/null
server_cmd "$R/etc/quadrant-reign/worlds/vega.env" backupCli.ts > /dev/null
SET=$(ls "$DATA/backups"); VEGA_SET=$(ls "$DATA/worlds/vega/backups")
cp -r "$DATA/backups/$SET" "$DATA/backups/$SET-before-restore"; mkdir "$DATA/backups/$SET.tmp"

age-keygen -o "$WORK/key.txt" 2> /dev/null; age-keygen -o "$WORK/other-key.txt" 2> /dev/null

echo "Fetch"
check "without a public key on the server nothing is sent" not pull
check "  and no file stays behind" test -z "$(find "$PC" -type f 2>/dev/null)"
age-keygen -y "$WORK/key.txt" > "$R/etc/quadrant-reign/offsite-recipients.txt"
touch "$R/cut"
check "a connection that breaks off is an error" not pull
check "  and no half file stays behind" test -z "$(find "$PC" -type f)"
rm "$R/cut"
check "both worlds are fetched" pull
FILE=$PC/prisma/$SET.tar.age
check "  Prisma" test -s "$FILE"
check "  Vega" test -s "$PC/vega/$VEGA_SET.tar.age"
check "  only finished sets, none from before a restore" test "$(find "$PC" -type f | wc -l)" = 2
check "  encrypted, no file name of the set readable" not grep -aq 'game.json' "$FILE"
BEFORE=$(stat -c %Y%i "$FILE")
check "a second run on the same day fetches nothing again" pull
check "  the copy is untouched" test "$(stat -c %Y%i "$FILE")" = "$BEFORE"

echo "Retention"
day() { date -u -d "$1 days ago" +%Y-%m-%d; }
mkdir -p "$PC/notes"
for n in 13 15; do echo age > "$PC/prisma/$(day $n)T04-00-00Z-tick1.tar.age"; done
echo mine > "$PC/prisma/notes.txt"
touch "$R/unreachable"
check "an unreachable server is reported" not pull
check "  copies older than 14 days are deleted anyway" test ! -e "$PC/prisma/$(day 15)T04-00-00Z-tick1.tar.age"
check "  younger ones stay" test -e "$PC/prisma/$(day 13)T04-00-00Z-tick1.tar.age"
check "  other files stay" test -e "$PC/prisma/notes.txt"
rm "$R/unreachable"

echo "Requests"
refused() { ! SSH_CONNECTION=x SSH_ORIGINAL_COMMAND="$1" bash "$REPO/deploy/offsite-send.sh" > "$WORK/bad" 2>&1 && [ "$(wc -l < "$WORK/bad")" = 1 ]; }
# shellcheck disable=SC2016
for bad in '' 'restore latest' 'get prisma ../../etc' 'get ../x '"$SET" 'get prisma '"$SET"'-before-restore' 'list; id' 'get prisma $(id)' 'get prisma'; do
  check "refused: '$bad'" refused "$bad"
done

echo "Restore into an empty folder, as described in docs/offsite-backup.md"
check "another key does not open the copy" not age -d -i "$WORK/other-key.txt" -o "$WORK/wrong.tar" "$FILE" 2> /dev/null
check "the private key opens it" age -d -i "$WORK/key.txt" -o "$WORK/set.tar" "$FILE"
NEW=$WORK/new; mkdir -p "$NEW/backups"
env_file "$WORK/new.env" prisma "$NEW"
tar -xf "$WORK/set.tar" -C "$NEW/backups"
check "the set is identical to the one on the server" diff -r "$DATA/backups/$SET" "$NEW/backups/$SET"
restore() { server_cmd "$WORK/new.env" backupCli.ts restore "$SET" > "$WORK/restore.log" 2>&1; }
check "the backup command restores it" restore
check "  the game state is identical" cmp "$DATA/game.json" "$NEW/game.json"
check "  the account is there" test "$(account "$WORK/new.env" find)" = found
start_server "$WORK/new.env"
check "the server starts on it at the same tick ($TICK)" test "$(tick_of)" = "$TICK"
stop_server

echo
if [ "$FAILURES" -gt 0 ]; then echo "$FAILURES check(s) failed"; exit 1; fi
echo "all checks passed"
