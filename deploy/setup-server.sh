#!/usr/bin/env bash
# One-time setup of a fresh Ubuntu server for the Quadrant Reign game server. Safe to run again.
#
#   sudo bash setup-server.sh <site> <allowed-origin> <deploy-public-key-file> [<game-site>] [<worlds-file>]
#   sudo bash setup-server.sh 5-222-85-223.sslip.io https://enr-beck.github.io deploy_key.pub
#
# Worlds (phase 153): every game world is its own service with its own port, data and tick duration; all worlds share
# the accounts. <worlds-file> (default: worlds.json next to this script, i.e. deploy/worlds.json) lists them. The world
# on port $PORT (path /) is the original service $APP.service with the data in $DATA_DIR; every other world runs as
# $APP@<id>.service with its data in $DATA_DIR/worlds/<id> and its settings in $CONF_DIR/worlds/<id>.env (created
# once, never overwritten; the start tick duration comes from the worlds file, later the world's admin area changes it).
# A new world in the worlds file needs this script again (services, Caddy); deployments then update it like the others.
# Releases per world (phase 157): $APP.service runs from $APP_DIR/current, $APP@<id> from $APP_DIR/worlds/<id>/current,
# so a world with "channel": "stable" can stay on an older release (deploy/deploy.sh). A world without its own link
# starts on the release that $APP_DIR/current points to.
# Web interface per world (phase 165): /w/<id>/ shows $WEB_DIR/worlds/<id>/current, the web build of the version the world
# runs; / (overview) and /solo/ (single player) show $WEB_DIR/current. PRINT_CADDYFILE=1 only prints the Caddyfile.
#
# <site> carries the game server (WebSocket, /health) and sends browsers on to <game-site>, which serves the
# web interface (default quadrant-reign.<site>). With another <game-site>, quadrant-reign.<site> keeps serving the same files
# as the former address (phase 172); a running server gets a new address with deploy/change-address.sh. Other projects get their own subdomain, never a path below the game:
# browsers separate storage by origin, not by path (phase 138). Their Caddy sites are files in /etc/caddy/sites/*.caddy,
# which the Caddyfile imports; this script writes only the Caddyfile and leaves these files alone.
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
OLD_GAME_SITE=quadrant-reign.$SITE
GAME_SITE=${4:-$OLD_GAME_SITE}
WORLDS_SOURCE=${5:-$(dirname "$(readlink -f "$0")")/worlds.json}
NODE_MAJOR=24
SWAP_SIZE=1G

APP=quadrant-reign
APP_DIR=/opt/$APP
DATA_DIR=/var/lib/$APP
CONF_DIR=/etc/$APP
PUBLIC_CONF_DIR=${CADDY_TEST_CONF_DIR:-$CONF_DIR/public}
WEB_DIR=${CADDY_TEST_WEB_DIR:-/var/www/$APP}
SITES_DIR=${CADDY_TEST_SITES_DIR:-/etc/caddy/sites}
SERVICE_USER=quadrant
DEPLOY_USER=deploy
PORT=8787

# "<id> <port> <path> <tickSeconds or ->" per world, checked like the game server does (apps/server/src/worlds.ts)
world_lines() { # world_lines <worlds file>
  node -e '
  const list = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).worlds;
  if (!Array.isArray(list) || list.length === 0) throw new Error("no worlds");
  for (const w of list) {
    if (!/^[a-z][a-z0-9-]{0,31}$/.test(w.id) || !Number.isInteger(w.port) || typeof w.path !== "string") throw new Error("invalid world " + JSON.stringify(w));
    console.log([w.id, w.port, w.path, w.tickSeconds ?? "-"].join(" "));
  }' "$1"
}

# The Caddyfile for $WORLD_LINES and $MAIN_WORLD (checked with a real Caddy by deploy/test-caddy.mjs).
# Two addresses (phase 138). $GAME_SITE: the web interface, WebSocket upgrades and /health to the game servers,
# /imprint.json from $PUBLIC_CONF_DIR (kept out of the repository). $SITE: the game servers for clients that still use
# the old address; browsers are sent on to $GAME_SITE.
# Security headers (phase 107) apply to both. The web interface keeps its Content-Security-Policy as a <meta> tag
# (apps/web/build/, also used by the E2E preview); the header only adds what a <meta> tag cannot do (frame-ancestors)
# and must not loosen anything, since browsers enforce both policies. Hashed files in /assets/ never change;
# everything else (index.html, sw.js, version.json, manifest) is revalidated so a new version shows up at once.
# Removing a header (-Server) defers the block.
# Phase 153: every world except $MAIN_WORLD has its server under its path (WebSocket and /health), prefix removed.
# Phase 165: the same path /w/<id>/ carries the web interface of the world (every world, $MAIN_WORLD too) from its own link,
# /solo/ the single player and / the overview, both from $WEB_DIR/current; /worlds.json from $WEB_DIR/public.
# "route" keeps the order written here: Caddy would otherwise sort by path length and send upgrades to the web interface.
caddyfile() {
  local server_routes web_routes
  server_routes=$(echo "$WORLD_LINES" | awk -v m="$MAIN_WORLD" '$1 != m {
    printf "\t@upgrade_%s {\n\t\tpath %s %s/*\n\t\theader Connection *Upgrade*\n\t\theader Upgrade websocket\n\t}\n", $1, $3, $3
    printf "\thandle @upgrade_%s {\n\t\turi strip_prefix %s\n\t\treverse_proxy 127.0.0.1:%s\n\t}\n", $1, $3, $2
    printf "\thandle %s/health {\n\t\turi strip_prefix %s\n\t\treverse_proxy 127.0.0.1:%s\n\t}\n", $3, $3, $2
  }')
  web_routes=$(echo "$WORLD_LINES" | awk -v dir="$WEB_DIR" '{
    printf "\t\thandle /w/%s {\n\t\t\tredir * /w/%s/ 302\n\t\t}\n", $1, $1
    printf "\t\thandle_path /w/%s/* {\n\t\t\troot * %s/worlds/%s/current\n\t\t\timport web_files\n\t\t}\n", $1, dir, $1
  }')
  local web_sites=$GAME_SITE
  [ "$GAME_SITE" = "$OLD_GAME_SITE" ] || web_sites="$GAME_SITE, $OLD_GAME_SITE"
  cat <<EOF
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
$server_routes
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

(web_files) {
	encode zstd gzip
	@hashed path /assets/*
	header @hashed Cache-Control "public, max-age=31536000, immutable"
	@other not path /assets/*
	header @other Cache-Control "no-cache"
	file_server
}

$web_sites {
	import security
	route {
		import game_server
$web_routes
		handle /w/* {
			redir * /#worlds 302
		}
		handle /solo {
			redir * /solo/ 302
		}
		handle_path /solo/* {
			root * $WEB_DIR/current
			import web_files
		}
		handle /worlds.json {
			root * $WEB_DIR/public
			header Cache-Control "no-cache"
			file_server
		}
		handle /imprint.json {
			root * $PUBLIC_CONF_DIR
			header Cache-Control "no-cache"
			file_server
		}
		handle {
			root * $WEB_DIR/current
			import web_files
		}
	}
}

$SITE {
	import security
	route {
		import game_server
		handle {
			redir https://$GAME_SITE{uri} 302
		}
	}
}

# Other projects on this server, one file each; no file is fine
import $SITES_DIR/*.caddy
EOF
}

# Only prints the Caddyfile, needs no root and changes nothing (deploy/test-caddy.mjs, or to compare before a change)
if [ -n "${PRINT_CADDYFILE:-}" ]; then
  WORLD_LINES=$(world_lines "$WORLDS_SOURCE")
  MAIN_WORLD=$(echo "$WORLD_LINES" | awk -v p="$PORT" '$2 == p && $3 == "/" {print $1}')
  caddyfile
  exit 0
fi

[ "$(id -u)" -eq 0 ] || { echo "run as root" >&2; exit 1; }
[ -s "$DEPLOY_KEY_FILE" ] || { echo "deploy key file $DEPLOY_KEY_FILE is empty or missing" >&2; exit 1; }
[ -s "$WORLDS_SOURCE" ] || { echo "worlds file $WORLDS_SOURCE is empty or missing (deploy/worlds.json)" >&2; exit 1; }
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
install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" -m 755 "$APP_DIR" "$APP_DIR/releases" "$APP_DIR/worlds"
install -d -o "$SERVICE_USER" -g "$SERVICE_USER" -m 750 "$DATA_DIR"
install -d -o root -g root -m 755 "$CONF_DIR" "$PUBLIC_CONF_DIR"
# Web interface (phase 138): deploy-web.sh unpacks each version into releases/ and points current at it
install -d -o root -g root -m 755 /var/www
install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" -m 755 "$WEB_DIR" "$WEB_DIR/releases" "$WEB_DIR/worlds" "$WEB_DIR/public"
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
ALLOWED_ORIGINS=$ORIGIN,https://$GAME_SITE$([ "$GAME_SITE" = "$OLD_GAME_SITE" ] || echo ",https://$OLD_GAME_SITE")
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

step "Worlds (phase 153) from $WORLDS_SOURCE"
# The servers read the list of the active release (names, paths); this copy only decides which services exist.
install -o root -g root -m 644 "$WORLDS_SOURCE" "$CONF_DIR/worlds.json"
WORLD_LINES=$(world_lines "$CONF_DIR/worlds.json")
MAIN_WORLD=$(echo "$WORLD_LINES" | awk -v p="$PORT" '$2 == p && $3 == "/" {print $1}')
[ -n "$MAIN_WORLD" ] || { echo "the worlds file needs a world on port $PORT with path / (the original service)" >&2; exit 1; }
# The original service learns its world; WORLDS_FILE points into the active release so names follow deployments.
grep -q '^WORLDS_FILE=' "$CONF_DIR/env" || echo "WORLDS_FILE=$APP_DIR/current/deploy/worlds.json" >> "$CONF_DIR/env"
grep -q '^WORLD_ID=' "$CONF_DIR/env" || echo "WORLD_ID=$MAIN_WORLD" >> "$CONF_DIR/env"
install -d -o root -g root -m 755 "$CONF_DIR/worlds"
install -d -o "$SERVICE_USER" -g "$SERVICE_USER" -m 750 "$DATA_DIR/worlds"
while read -r id port path tick; do
  # Own web interface per world (phase 165), also for $MAIN_WORLD; follows the version published last until deploy.sh
  # brings the build that belongs to the world's server
  install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" -m 755 "$WEB_DIR/worlds/$id"
  if [ ! -L "$WEB_DIR/worlds/$id/current" ]; then
    ln -s "$WEB_DIR/current" "$WEB_DIR/worlds/$id/current"
    chown -h "$DEPLOY_USER:$DEPLOY_USER" "$WEB_DIR/worlds/$id/current"
  fi
  [ "$id" = "$MAIN_WORLD" ] && continue
  dir=$DATA_DIR/worlds/$id
  install -d -o "$SERVICE_USER" -g "$SERVICE_USER" -m 750 "$dir"
  if [ ! -f "$CONF_DIR/worlds/$id.env" ]; then
    # Overrides $CONF_DIR/env for this world; ACCOUNTS_FILE and ADMIN_ACCOUNTS stay shared
    {
      echo "# World $id (phase 153) – overrides $CONF_DIR/env; restart $APP@$id after a change"
      echo "WORLD_ID=$id"
      echo "PORT=$port"
      echo "DATA_FILE=$dir/game.json"
      echo "CHAT_FILE=$dir/chat.db"
      echo "FEEDBACK_FILE=$dir/feedback.db"
      echo "HOSTILITY_FILE=$dir/hostility.db"
      echo "SEASONS_FILE=$dir/seasons.db"
      echo "BACKUP_DIR=$dir/backups"
      echo "# the shared accounts are backed up (and restored) by world $MAIN_WORLD"
      echo "BACKUP_ACCOUNTS=false"
      [ "$tick" != "-" ] && echo "TICK_SECONDS=$tick"
    } > "$CONF_DIR/worlds/$id.env"
  fi
  chown root:"$SERVICE_USER" "$CONF_DIR/worlds/$id.env"
  chmod 640 "$CONF_DIR/worlds/$id.env"
  # Own release link (phase 157), first on the release of the original service; deploy.sh moves it later
  install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" -m 755 "$APP_DIR/worlds/$id"
  if [ ! -e "$APP_DIR/worlds/$id/current" ] && [ -e "$APP_DIR/current" ]; then
    ln -sfn "$(readlink -f "$APP_DIR/current")" "$APP_DIR/worlds/$id/current"
    chown -h "$DEPLOY_USER:$DEPLOY_USER" "$APP_DIR/worlds/$id/current"
  fi
done <<< "$WORLD_LINES"

step "Backup command (runs as $SERVICE_USER with the server configuration)"
cat > /usr/local/bin/$APP-backup <<EOF
#!/bin/sh
# Backup CLI of the active release: $APP-backup [--world <id>] [list | restore <name> ...]
set -e
# --world <id> (phase 153): another world than $MAIN_WORLD
WORLD=
if [ "\${1:-}" = "--world" ]; then WORLD=\${2:?missing world}; shift 2; fi
RELEASE_DIR=$APP_DIR/current
set -a
. $CONF_DIR/env
if [ -n "\$WORLD" ] && [ "\$WORLD" != "$MAIN_WORLD" ]; then
  [ -f "$CONF_DIR/worlds/\$WORLD.env" ] || { echo "unknown world \$WORLD" >&2; exit 2; }
  . "$CONF_DIR/worlds/\$WORLD.env"
  # the release this world runs (phase 157)
  RELEASE_DIR=$APP_DIR/worlds/\$WORLD/current
fi
set +a
cd "\$RELEASE_DIR/apps/server"
exec /usr/local/bin/node --import tsx src/backupCli.ts "\$@"
EOF
chmod 755 /usr/local/bin/$APP-backup

step "Season command (runs as $SERVICE_USER with the server configuration)"
cat > /usr/local/bin/$APP-season <<EOF
#!/bin/sh
# Season archive CLI of the active release: $APP-season [--world <id>] [archive | end [--keep-reports] | discard | drop-reports [matchId] | races [matchId] | list]
set -e
# --world <id> (phase 153): another world than $MAIN_WORLD
WORLD=
if [ "\${1:-}" = "--world" ]; then WORLD=\${2:?missing world}; shift 2; fi
RELEASE_DIR=$APP_DIR/current
set -a
. $CONF_DIR/env
if [ -n "\$WORLD" ] && [ "\$WORLD" != "$MAIN_WORLD" ]; then
  [ -f "$CONF_DIR/worlds/\$WORLD.env" ] || { echo "unknown world \$WORLD" >&2; exit 2; }
  . "$CONF_DIR/worlds/\$WORLD.env"
  # the release this world runs (phase 157)
  RELEASE_DIR=$APP_DIR/worlds/\$WORLD/current
fi
set +a
cd "\$RELEASE_DIR/apps/server"
exec /usr/local/bin/node --import tsx src/seasonCli.ts "\$@"
EOF
chmod 755 /usr/local/bin/$APP-season

step "systemd services ($APP for world $MAIN_WORLD, $APP@<id> for the other worlds)"
# unit <description> <extra EnvironmentFile line> <release link>: the same hardened service for every world
unit() {
cat <<EOF
[Unit]
Description=$1
After=network-online.target
Wants=network-online.target
ConditionPathExists=$3

[Service]
User=$SERVICE_USER
Group=$SERVICE_USER
EnvironmentFile=$CONF_DIR/env
$2
WorkingDirectory=$3/apps/server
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
}
unit "Quadrant Reign game server (world $MAIN_WORLD)" "" "$APP_DIR/current" > /etc/systemd/system/$APP.service
# %i = world id; its env file overrides port, data files and the start tick duration
unit "Quadrant Reign game server (world %i)" "EnvironmentFile=$CONF_DIR/worlds/%i.env" "$APP_DIR/worlds/%i/current" > /etc/systemd/system/$APP@.service
systemctl daemon-reload
systemctl enable $APP.service
OTHER_WORLDS=$(echo "$WORLD_LINES" | awk -v m="$MAIN_WORLD" '$1 != m {print $1}')
for id in $OTHER_WORLDS; do
  systemctl enable "$APP@$id.service"
  # start at once if a release is installed (otherwise the first deployment starts it)
  if [ -e "$APP_DIR/worlds/$id/current" ]; then systemctl restart "$APP@$id.service"; fi
done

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
# One rule per world: sudo-rs (default since Ubuntu 25.10) rejects wildcards in command arguments.
# Checked before it is installed, an invalid file would lock the deploy user out.
SUDOERS_TMP=$(mktemp)
{
  echo "$DEPLOY_USER ALL=(root) NOPASSWD: $SYSTEMCTL restart $APP"
  for id in $OTHER_WORLDS; do echo "$DEPLOY_USER ALL=(root) NOPASSWD: $SYSTEMCTL restart $APP@$id"; done
  echo "$DEPLOY_USER ALL=($SERVICE_USER) NOPASSWD: /usr/local/bin/$APP-backup"
} > "$SUDOERS_TMP"
visudo -cf "$SUDOERS_TMP"
install -o root -g root -m 440 "$SUDOERS_TMP" /etc/sudoers.d/$APP
rm -f "$SUDOERS_TMP"

step "Caddy for $SITE (TLS, WebSocket proxy, web interface)"
if ! apt-get install -y -q caddy; then
  apt-get install -y -q debian-keyring debian-archive-keyring apt-transport-https gnupg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q
  apt-get install -y -q caddy
fi
install -d -o root -g root -m 755 "$SITES_DIR"
caddyfile > /etc/caddy/Caddyfile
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
echo "If $APP was already running: systemctl restart $APP, it reads a changed configuration (worlds) only at the start."
echo "Configuration: $CONF_DIR/env  ·  Log: journalctl -u $APP  ·  Backups: sudo -u $SERVICE_USER $APP-backup list"
echo "Worlds: $(echo "$WORLD_LINES" | awk '{print $1}' | tr '\n' ' ')·  other worlds: $APP@<id>, $CONF_DIR/worlds/<id>.env, $APP-backup --world <id> list"
echo "Web interface: https://$GAME_SITE from $WEB_DIR/current (deploy-web.yml), worlds from $WEB_DIR/worlds/<id>/current (deploy-server.yml)  ·  Imprint data: $PUBLIC_CONF_DIR/imprint.json (by hand)"
