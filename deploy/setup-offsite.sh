#!/usr/bin/env bash
# Prepares the game server for the off-site copies of its backups (phase 168, docs/offsite-backup.md).
# Runs once by hand as root, after deploy/setup-server.sh; running it again replaces the keys:
#
#   bash setup-offsite.sh <ssh-public-key-file> <age-public-key-file>
#
# - user qr-offsite: its SSH key may run one command only (deploy/offsite-send.sh), no shell, no forwarding
# - sudo rule: that user may run exactly this command as the service user, who can read the backups
# - age encrypts for the given public key(s); the private key must never be copied to the server
set -euo pipefail

SSH_KEY_FILE=${1:?usage: setup-offsite.sh <ssh-public-key-file> <age-public-key-file>}
AGE_KEY_FILE=${2:?usage: setup-offsite.sh <ssh-public-key-file> <age-public-key-file>}
APP=quadrant-reign
SERVICE_USER=quadrant
PULL_USER=qr-offsite
CONF_DIR=/etc/$APP
COMMAND=/usr/local/bin/$APP-offsite
HERE=$(cd "$(dirname "$0")" && pwd)

[ "$(id -u)" = 0 ] || { echo "run as root" >&2; exit 1; }
[ -f "$CONF_DIR/env" ] || { echo "$CONF_DIR/env not found – run setup-server.sh first" >&2; exit 1; }
if grep -q 'AGE-SECRET-KEY' "$AGE_KEY_FILE" || grep -q 'PRIVATE KEY' "$SSH_KEY_FILE"; then
  echo "this is a private key – only the public keys belong on the server" >&2; exit 1
fi
grep -Eq '^age1[a-z0-9]+$' "$AGE_KEY_FILE" || { echo "$AGE_KEY_FILE contains no age public key (age1…)" >&2; exit 1; }
[ "$(grep -c . "$SSH_KEY_FILE")" = 1 ] && ssh-keygen -l -f "$SSH_KEY_FILE" > /dev/null || { echo "$SSH_KEY_FILE must hold exactly one SSH public key" >&2; exit 1; }

command -v age > /dev/null || { apt-get update -q; apt-get install -y -q age; }

install -o root -g root -m 755 "$HERE/offsite-send.sh" "$COMMAND"
grep -E '^age1[a-z0-9]+$' "$AGE_KEY_FILE" > "$CONF_DIR/offsite-recipients.txt"
chown root:"$SERVICE_USER" "$CONF_DIR/offsite-recipients.txt"
chmod 640 "$CONF_DIR/offsite-recipients.txt"

id "$PULL_USER" > /dev/null 2>&1 || useradd --system --create-home --home-dir "/var/lib/$PULL_USER" --shell /bin/bash "$PULL_USER"
PULL_HOME=$(getent passwd "$PULL_USER" | cut -d: -f6)
# The key list belongs to root, so the user cannot loosen its own restrictions
install -d -o root -g "$PULL_USER" -m 750 "$PULL_HOME/.ssh"
printf 'restrict,command="%s" %s\n' "$COMMAND" "$(cat "$SSH_KEY_FILE")" > "$PULL_HOME/.ssh/authorized_keys"
chown root:"$PULL_USER" "$PULL_HOME/.ssh/authorized_keys"
chmod 640 "$PULL_HOME/.ssh/authorized_keys"

SUDOERS_TMP=$(mktemp)
echo "$PULL_USER ALL=($SERVICE_USER) NOPASSWD: $COMMAND" > "$SUDOERS_TMP"
visudo -cf "$SUDOERS_TMP"
install -o root -g root -m 440 "$SUDOERS_TMP" "/etc/sudoers.d/$APP-offsite"
rm -f "$SUDOERS_TMP"

echo "Done. Test from the PC: ssh -i <key> $PULL_USER@<server> list"
