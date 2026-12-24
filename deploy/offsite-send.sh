#!/usr/bin/env bash
# Hands encrypted backup sets to the PC that keeps the off-site copies (phase 168, docs/offsite-backup.md).
# Installed as /usr/local/bin/quadrant-reign-offsite by deploy/setup-offsite.sh. Two roles in one file:
#
#   1. forced command of the SSH user qr-offsite: takes the request from SSH_ORIGINAL_COMMAND, checks it and calls
#      itself again as the service user
#   2. as the service user (the only one who can read the backups): answers the request
#
#   list                  one line per finished set: <world> <set> (newest last)
#   get <world> <set>     the set as tar, encrypted with age for the public key(s) in offsite-recipients.txt
#
# Nothing leaves this script unencrypted except world and set names. The private key is never on the server.
set -euo pipefail

APP=quadrant-reign
SERVICE_USER=quadrant
# OFFSITE_TEST_ROOT: only for deploy/test-offsite.sh
ROOT=${OFFSITE_TEST_ROOT:-}
CONF_DIR=$ROOT/etc/$APP
RECIPIENTS=$CONF_DIR/offsite-recipients.txt

refuse() { echo "$APP-offsite: $*" >&2; exit 2; }

if [ -n "${SSH_CONNECTION:-}" ] || [ -n "${SSH_ORIGINAL_COMMAND:-}" ]; then
  # Only words of harmless characters; the request itself is checked below, after the change of user
  [[ "${SSH_ORIGINAL_COMMAND:-}" =~ ^[a-zA-Z0-9\ -]{1,200}$ ]] || refuse "request refused"
  read -ra request <<< "$SSH_ORIGINAL_COMMAND"
  exec env -u SSH_CONNECTION -u SSH_ORIGINAL_COMMAND sudo -n -u "$SERVICE_USER" "/usr/local/bin/$APP-offsite" "${request[@]}"
fi

# Same names as backup.ts; sets from before a restore and unfinished .tmp folders are not handed out
SET_NAME='^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}-[0-9]{2}-[0-9]{2}Z-tick[0-9]+(-[0-9]+)?$'
WORLD_NAME='^[a-z][a-z0-9-]{0,31}$'

value_of() { # value_of <env file> <name>
  sed -n "s/^$2=//p" "$1" | tail -n 1
}

main_world() { local id; id=$(value_of "$CONF_DIR/env" WORLD_ID); echo "${id:-main}"; }

backup_dir() { # backup_dir <world>: BACKUP_DIR from the configuration of that world
  if [ "$1" = "$(main_world)" ]; then value_of "$CONF_DIR/env" BACKUP_DIR
  elif [ -f "$CONF_DIR/worlds/$1.env" ]; then value_of "$CONF_DIR/worlds/$1.env" BACKUP_DIR
  fi
}

list_world() { # list_world <world>
  local dir name
  dir=$(backup_dir "$1")
  [ -n "$dir" ] && [ -d "$dir" ] || return 0
  for name in $(ls -1 "$dir" | sort); do
    [[ "$name" =~ $SET_NAME ]] && [ -d "$dir/$name" ] && echo "$1 $name"
  done
  return 0
}

case "${1:-}" in
  list)
    [ $# -eq 1 ] || refuse "usage: list | get <world> <set>"
    list_world "$(main_world)"
    for file in "$CONF_DIR"/worlds/*.env; do
      [ -f "$file" ] && list_world "$(basename "$file" .env)"
    done
    exit 0
    ;;
  get)
    [ $# -eq 3 ] && [[ "$2" =~ $WORLD_NAME ]] && [[ "$3" =~ $SET_NAME ]] || refuse "usage: list | get <world> <set>"
    dir=$(backup_dir "$2")
    [ -n "$dir" ] && [ -d "$dir/$3" ] || refuse "no set $3 in world $2"
    [ -s "$RECIPIENTS" ] || refuse "$RECIPIENTS is missing or empty"
    # pipefail: a set that disappears while it is read ends with an error, and the PC discards the file
    tar -C "$dir" -cf - "$3" | age --encrypt --recipients-file "$RECIPIENTS"
    ;;
  *) refuse "usage: list | get <world> <set>" ;;
esac
