#!/usr/bin/env bash
# One-time setup of a fresh Ubuntu server for the Quadrant Reign game server. Safe to run again.
#
#   sudo bash setup-server.sh <site> <allowed-origin> <deploy-public-key-file> [<game-site>]
#   sudo bash setup-server.sh 5-222-85-223.sslip.io https://enr-beck.github.io deploy_key.pub
#
# <site> carries the game server (WebSocket, /health) and sends browsers on to <game-site>, which serves the
# web interface (default quadrant-reign.<site>). Other projects get their own subdomain, never a path below the game:
# browsers separate storage by origin, not by path (phase 138).
#
# Installs Node.js, Caddy (TLS, WebSocket proxy and the web interface), a systemd service and two users:
#   quadrant  runs the service and owns the data in /var/lib/quadrant-reign
#   deploy    SSH user for GitHub Actions, owns the releases in /opt/quadrant-reign and /var/www/quadrant-reign
# The configuration lives in /etc/quadrant-reign/env (created once, never overwritten).
# Imprint data (operator name, address, contact) is not in the repository: put it into
# /etc/quadrant-reign/public/imprint.json by hand; Caddy serves it as /imprint.json (phase 138). Format:
#   { "name": "First Last", "address": ["Street 1", "12345 Town", "Germany"], "email": "contact@example.org" }
# Without it the imprint and privacy pages say that the operator details are missing.
set -euo pipefail

SITE=${1:?usage: setup-server.sh <site> <allowed-origin> <deploy-public-key-file>}
ORIGIN=${2:?missing allowed origin, e.g. https://user.github.io}
DEPLOY_KEY_FILE=${3:?missing deploy public key file}
GAME_SITE=${4:-quadrant-reign.$SITE}
NODE_MAJOR=24
SWAP_SIZE=1G

APP=quadrant-reign
APP_DIR=/opt/$APP
DATA_DIR=/var/lib/$APP
CONF_DIR=/etc/$APP
PUBLIC_CONF_DIR=$CONF_DIR/public
WEB_DIR=/var/www/$APP
SERVICE_USER=quadrant
DEPLOY_USER=deploy
PORT=8787

[ "$(id -u)" -eq 0 ] || { echo "run as root" >&2; exit 1; }
[ -s "$DEPLOY_KEY_FILE" ] || { echo "deploy key file $DEPLOY_KEY_FILE is empty or missing" >&2; exit 1; }
step() { echo; echo "==> $*"; }

step "System packages and automatic security updates"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get upgrade -y -q
apt-get install -y -q ca-certificates curl xz-utils unattended-upgrades sqlite3
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
EOF

step "Swap ($SWAP_SIZE) as a safety margin for the 1 GB server"
if ! swapon --show=NAME --noheadings | grep -qx /swapfile; then
  [ -f /swapfile ] || { fallocate -l "$SWAP_SIZE" /swapfile; chmod 600 /swapfile; mkswap /swapfile; }
  swapon /swapfile
fi
grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
echo 'vm.swappiness=10' > /etc/sysctl.d/90-$APP-swap.conf
sysctl -q -p /etc/sysctl.d/90-$APP-swap.conf

step "Node.js $NODE_MAJOR (official binaries, checksum verified)"
case "$(uname -m)" in
  x86_64) NODE_ARCH=x64 ;;
  aarch64) NODE_ARCH=arm64 ;;
  *) echo "unsupported architecture $(uname -m)" >&2; exit 1 ;;
esac
NODE_BASE=https://nodejs.org/dist/latest-v$NODE_MAJOR.x
NODE_TAR=$(curl -fsSL "$NODE_BASE/SHASUMS256.txt" | awk -v a="linux-$NODE_ARCH.tar.xz" '$2 ~ a"$" {print $2}')
[ -n "$NODE_TAR" ] || { echo "no Node.js $NODE_MAJOR build for linux-$NODE_ARCH" >&2; exit 1; }
NODE_DIR=/usr/local/lib/nodejs/${NODE_TAR%.tar.xz}
if [ ! -x "$NODE_DIR/bin/node" ]; then
  tmp=$(mktemp -d)
  curl -fsSL -o "$tmp/$NODE_TAR" "$NODE_BASE/$NODE_TAR"
  curl -fsSL "$NODE_BASE/SHASUMS256.txt" | grep " $NODE_TAR\$" > "$tmp/SHASUMS256.txt"
  (cd "$tmp" && sha256sum -c SHASUMS256.txt)
  mkdir -p /usr/local/lib/nodejs
  tar -xJf "$tmp/$NODE_TAR" -C /usr/local/lib/nodejs
  rm -rf "$tmp"
fi
for bin in node npm npx; do ln -sfn "$NODE_DIR/bin/$bin" /usr/local/bin/$bin; done
node --version

step "Users and directories"
id "$SERVICE_USER" >/dev/null 2>&1 || useradd --system --home-dir "$DATA_DIR" --shell /usr/sbin/nologin "$SERVICE_USER"
id "$DEPLOY_USER" >/dev/null 2>&1 || useradd --create-home --shell /bin/bash "$DEPLOY_USER"
usermod -aG systemd-journal "$DEPLOY_USER" # read the service log during deployments
install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" -m 755 "$APP_DIR" "$APP_DIR/releases"
install -d -o "$SERVICE_USER" -g "$SERVICE_USER" -m 750 "$DATA_DIR"
install -d -o root -g root -m 755 "$CONF_DIR" "$PUBLIC_CONF_DIR"
# Web interface (phase 138): deploy-web.sh unpacks each version into releases/ and points current at it
install -d -o root -g root -m 755 /var/www
install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" -m 755 "$WEB_DIR" "$WEB_DIR/releases"
DEPLOY_HOME=$(getent passwd "$DEPLOY_USER" | cut -d: -f6)
install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" -m 700 "$DEPLOY_HOME/.ssh" "$DEPLOY_HOME/incoming"
# restrict: no port forwarding, agent or X11 forwarding, no terminal – commands and scp only
sed 's/^/restrict /' "$DEPLOY_KEY_FILE" > "$DEPLOY_HOME/.ssh/authorized_keys"
chown "$DEPLOY_USER:$DEPLOY_USER" "$DEPLOY_HOME/.ssh/authorized_keys"
chmod 600 "$DEPLOY_HOME/.ssh/authorized_keys"

step "Configuration $CONF_DIR/env"
if [ ! -f "$CONF_DIR/env" ]; then
  cat > "$CONF_DIR/env" <<EOF
# Quadrant Reign game server – all variables: apps/server/src/config.ts and README.md
HOST=127.0.0.1
PORT=$PORT
TRUST_PROXY=true
ALLOWED_ORIGINS=$ORIGIN,https://$GAME_SITE
DATA_FILE=$DATA_DIR/game.json
ACCOUNTS_FILE=$DATA_DIR/accounts.db
CHAT_FILE=$DATA_DIR/chat.db
FEEDBACK_FILE=$DATA_DIR/feedback.db
HOSTILITY_FILE=$DATA_DIR/hostility.db
SEASONS_FILE=$DATA_DIR/seasons.db
BACKUP_DIR=$DATA_DIR/backups
# Usernames with admin rights, comma-separated; restart the service after a change
#ADMIN_ACCOUNTS=
EOF
fi
chown root:"$SERVICE_USER" "$CONF_DIR/env"
chmod 640 "$CONF_DIR/env"

step "Backup command (runs as $SERVICE_USER with the server configuration)"
cat > /usr/local/bin/$APP-backup <<EOF
#!/bin/sh
# Backup CLI of the active release: $APP-backup [list | restore <name> ...]
set -e
set -a
. $CONF_DIR/env
set +a
cd $APP_DIR/current/apps/server
exec /usr/local/bin/node --import tsx src/backupCli.ts "\$@"
EOF
chmod 755 /usr/local/bin/$APP-backup

step "Season command (runs as $SERVICE_USER with the server configuration)"
cat > /usr/local/bin/$APP-season <<EOF
#!/bin/sh
# Season archive CLI of the active release: $APP-season [archive | end [--keep-reports] | drop-reports [matchId] | races [matchId] | list]
set -e
set -a
. $CONF_DIR/env
set +a
cd $APP_DIR/current/apps/server
exec /usr/local/bin/node --import tsx src/seasonCli.ts "\$@"
EOF
chmod 755 /usr/local/bin/$APP-season

step "systemd service"
cat > /etc/systemd/system/$APP.service <<EOF
[Unit]
Description=Quadrant Reign game server
After=network-online.target
Wants=network-online.target
ConditionPathExists=$APP_DIR/current

[Service]
User=$SERVICE_USER
Group=$SERVICE_USER
EnvironmentFile=$CONF_DIR/env
WorkingDirectory=$APP_DIR/current/apps/server
ExecStart=/usr/local/bin/node --import tsx src/main.ts
Restart=on-failure
RestartSec=5
TimeoutStopSec=30
LimitNOFILE=65536
NoNewPrivileges=yes
ProtectSystem=strict
ReadWritePaths=$DATA_DIR
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
RestrictNamespaces=yes
LockPersonality=yes

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable $APP.service

step "Journal retention (phase 138: the service log holds IP addresses, the privacy policy promises 14 days)"
# System-wide, so the SSH log with its IP addresses is covered too. MaxFileSec rotates daily,
# otherwise MaxRetentionSec could only drop whole (possibly older) journal files.
mkdir -p /etc/systemd/journald.conf.d
cat > /etc/systemd/journald.conf.d/10-$APP-retention.conf <<'EOF'
[Journal]
MaxRetentionSec=14day
MaxFileSec=1day
EOF
systemctl restart systemd-journald

step "sudo rules for $DEPLOY_USER"
SYSTEMCTL=$(command -v systemctl)
cat > /etc/sudoers.d/$APP <<EOF
$DEPLOY_USER ALL=(root) NOPASSWD: $SYSTEMCTL restart $APP
$DEPLOY_USER ALL=($SERVICE_USER) NOPASSWD: /usr/local/bin/$APP-backup
EOF
chmod 440 /etc/sudoers.d/$APP
visudo -cf /etc/sudoers.d/$APP

step "Caddy for $SITE (TLS, WebSocket proxy, web interface)"
if ! apt-get install -y -q caddy; then
  apt-get install -y -q debian-keyring debian-archive-keyring apt-transport-https gnupg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q
  apt-get install -y -q caddy
fi
# Two addresses (phase 138). $GAME_SITE: the web interface from $WEB_DIR/current, WebSocket upgrades and /health to the
# game server, /imprint.json from $PUBLIC_CONF_DIR (kept out of the repository). $SITE: the game server for clients that
# still use the old address; browsers are sent on to $GAME_SITE.
# Security headers (phase 107) apply to both. The web interface keeps its Content-Security-Policy as a <meta> tag
# (apps/web/build/, also used by the E2E preview); the header only adds what a <meta> tag cannot do (frame-ancestors)
# and must not loosen anything, since browsers enforce both policies. Hashed files in /assets/ never change;
# everything else (index.html, sw.js, version.json, manifest) is revalidated so a new version shows up at once.
# Removing a header (-Server) defers the block.
cat > /etc/caddy/Caddyfile <<EOF
(security) {
	header {
		Strict-Transport-Security "max-age=31536000"
		Content-Security-Policy "frame-ancestors 'none'; object-src 'none'"
		X-Content-Type-Options "nosniff"
		X-Frame-Options "DENY"
		Referrer-Policy "no-referrer"
		Cross-Origin-Resource-Policy "same-origin"
		Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()"
		-Server
	}
}

(game_server) {
	@gameServer {
		header Connection *Upgrade*
		header Upgrade websocket
	}
	handle @gameServer {
		reverse_proxy 127.0.0.1:$PORT
	}
	handle /health {
		reverse_proxy 127.0.0.1:$PORT
	}
}

$GAME_SITE {
	import security
	import game_server
	handle /imprint.json {
		root * $PUBLIC_CONF_DIR
		header Cache-Control "no-cache"
		file_server
	}
	handle {
		root * $WEB_DIR/current
		encode zstd gzip
		@hashed path /assets/*
		header @hashed Cache-Control "public, max-age=31536000, immutable"
		@other not path /assets/*
		header @other Cache-Control "no-cache"
		file_server
	}
}

$SITE {
	import security
	import game_server
	handle {
		redir https://$GAME_SITE{uri} 302
	}
}
EOF
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
systemctl enable --now caddy
systemctl reload caddy

step "SSH: keys only"
cat > /etc/ssh/sshd_config.d/10-$APP.conf <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
EOF
sshd -t
systemctl reload ssh

echo
echo "Done. The service starts with the first deployment ($APP_DIR/current)."
echo "Configuration: $CONF_DIR/env  ·  Log: journalctl -u $APP  ·  Backups: sudo -u $SERVICE_USER $APP-backup list"
echo "Web interface: https://$GAME_SITE from $WEB_DIR/current (deploy-web.yml)  ·  Imprint data: $PUBLIC_CONF_DIR/imprint.json (by hand)"
