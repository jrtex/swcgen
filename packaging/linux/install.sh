#!/bin/sh
# Installs (or upgrades) the SW5e Character Builder as a systemd service.
#
#   ./install.sh                  per-user service, no sudo needed (default)
#   sudo ./install.sh --system    system-wide service, runs at boot
#
# Options:
#   --listen ADDR   address to listen on, e.g. 0.0.0.0:8737 for LAN access
#                   (default 127.0.0.1:8737, this computer only)
#   --linger        per-user only: start at boot, without logging in
#   -h, --help      show this help
set -eu

usage() { sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'; }
die() { echo "error: $*" >&2; exit 1; }
say() { echo "==> $*"; }

HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
MODE=user
LISTEN=
LINGER=0
DEFAULT_LISTEN=127.0.0.1:8737

while [ $# -gt 0 ]; do
	case "$1" in
		--user) MODE=user ;;
		--system) MODE=system ;;
		--listen) [ $# -ge 2 ] || die "--listen needs an address"; LISTEN=$2; shift ;;
		--listen=*) LISTEN=${1#--listen=} ;;
		--linger) LINGER=1 ;;
		-h|--help) usage; exit 0 ;;
		*) usage >&2; die "unknown option: $1" ;;
	esac
	shift
done

# --- checks ------------------------------------------------------------------

[ -f "$HERE/swcgen" ] || die "swcgen binary not found next to install.sh"
command -v systemctl >/dev/null 2>&1 && [ -d /run/systemd/system ] ||
	die "systemd is required but doesn't seem to be running"

case "$(uname -m)" in
	x86_64|amd64) HOST_ARCH=amd64 ;;
	aarch64|arm64) HOST_ARCH=arm64 ;;
	*) HOST_ARCH=$(uname -m) ;;
esac
if [ -f "$HERE/ARCH" ]; then
	PKG_ARCH=$(cat "$HERE/ARCH")
	[ "$PKG_ARCH" = "$HOST_ARCH" ] ||
		die "this package is for $PKG_ARCH but this computer is $HOST_ARCH; download the $HOST_ARCH package"
fi

case "$LISTEN" in
	''|*:[0-9]*) ;;
	*) die "--listen must look like HOST:PORT, e.g. 0.0.0.0:8737" ;;
esac

if [ "$MODE" = system ]; then
	[ "$(id -u)" -eq 0 ] || die "--system needs root: sudo $0 --system"
	[ "$LINGER" -eq 0 ] || die "--linger only applies to per-user installs"
	BIN_DIR=/opt/swcgen
	CONF_DIR=/etc/swcgen
	UNIT_DIR=/etc/systemd/system
	UNIT_SRC=swcgen-system.service
	sctl() { systemctl "$@"; }
	JOURNAL="sudo journalctl -u swcgen"
	RESTART="sudo systemctl restart swcgen"
else
	[ "$(id -u)" -ne 0 ] || die "per-user install shouldn't run as root; run it as yourself, or use --system"
	: "${HOME:?HOME is not set}"
	BIN_DIR=$HOME/.local/lib/swcgen
	# Fixed paths: the unit file refers to %h/.config/swcgen and %h/.local/lib/swcgen.
	CONF_DIR=$HOME/.config/swcgen
	UNIT_DIR=$HOME/.config/systemd/user
	UNIT_SRC=swcgen-user.service
	sctl() { systemctl --user "$@"; }
	JOURNAL="journalctl --user -u swcgen"
	RESTART="systemctl --user restart swcgen"
	systemctl --user show-environment >/dev/null 2>&1 ||
		die "can't reach your systemd user session (log in normally rather than via 'su', or use --system)"
fi
ENV_FILE=$CONF_DIR/swcgen.env

port_of() { echo "${1##*:}"; }
current_listen() {
	[ -f "$ENV_FILE" ] || { echo "$DEFAULT_LISTEN"; return; }
	v=$(sed -n 's/^[[:space:]]*SWCGEN_LISTEN=//p' "$ENV_FILE" | tail -n 1 | tr -d '"'"'"' ')
	echo "${v:-$DEFAULT_LISTEN}"
}

# --- install -----------------------------------------------------------------

UPGRADE=0
[ -f "$BIN_DIR/swcgen" ] && UPGRADE=1
OLD_LISTEN=$(current_listen)

say "Installing to $BIN_DIR"
mkdir -p "$BIN_DIR" "$CONF_DIR" "$UNIT_DIR"
# Copy then rename, so a running binary is replaced atomically.
cp "$HERE/swcgen" "$BIN_DIR/swcgen.new"
chmod 0755 "$BIN_DIR/swcgen.new"
mv -f "$BIN_DIR/swcgen.new" "$BIN_DIR/swcgen"
cp "$HERE/README.txt" "$BIN_DIR/README.txt" 2>/dev/null || :
for f in uninstall.sh swcgen.env.example swcgen.sysusers; do
	[ -f "$HERE/$f" ] && cp "$HERE/$f" "$BIN_DIR/$f"
done
chmod 0755 "$BIN_DIR/uninstall.sh" 2>/dev/null || :
cp "$HERE/$UNIT_SRC" "$UNIT_DIR/swcgen.service"
chmod 0644 "$UNIT_DIR/swcgen.service"

if [ ! -f "$ENV_FILE" ]; then
	cp "$HERE/swcgen.env.example" "$ENV_FILE"
	chmod 0644 "$ENV_FILE"
fi
if [ -n "$LISTEN" ]; then
	if grep -q '^[[:space:]]*SWCGEN_LISTEN=' "$ENV_FILE"; then
		tmp=$ENV_FILE.tmp
		sed "s|^[[:space:]]*SWCGEN_LISTEN=.*|SWCGEN_LISTEN=$LISTEN|" "$ENV_FILE" >"$tmp" && mv -f "$tmp" "$ENV_FILE"
	else
		echo "SWCGEN_LISTEN=$LISTEN" >>"$ENV_FILE"
	fi
fi
NEW_LISTEN=$(current_listen)

if [ "$MODE" = system ]; then
	# Unprivileged account for the service (a no-op if it already exists).
	mkdir -p /etc/sysusers.d
	cp "$HERE/swcgen.sysusers" /etc/sysusers.d/swcgen.conf
	systemd-sysusers /etc/sysusers.d/swcgen.conf
fi

if [ "$MODE" = system ] && command -v restorecon >/dev/null 2>&1 &&
	command -v selinuxenabled >/dev/null 2>&1 && selinuxenabled; then
	restorecon -R "$BIN_DIR" "$CONF_DIR" "$UNIT_DIR/swcgen.service" || :
fi

say "Starting the service"
sctl daemon-reload
sctl enable swcgen >/dev/null 2>&1 || sctl enable swcgen
sctl restart swcgen

if [ "$LINGER" -eq 1 ]; then
	loginctl enable-linger "$(id -un)" && say "Enabled start at boot (linger)"
fi

# --- check it came up ----------------------------------------------------------

PORT=$(port_of "$NEW_LISTEN")
HOST=${NEW_LISTEN%:*}
case "$HOST" in
	''|0.0.0.0|'[::]'|'::') CHECK_HOST=127.0.0.1; URL_HOST=localhost; LAN=1 ;;
	localhost|127.*) CHECK_HOST=127.0.0.1; URL_HOST=localhost; LAN=0 ;;
	'[::1]') CHECK_HOST='[::1]'; URL_HOST=localhost; LAN=0 ;;
	*) CHECK_HOST=$HOST; URL_HOST=$HOST; LAN=1 ;;
esac

ok=0
i=0
while [ $i -lt 20 ]; do
	if command -v curl >/dev/null 2>&1; then
		curl -fsS -o /dev/null "http://$CHECK_HOST:$PORT/healthz" 2>/dev/null && { ok=1; break; }
	elif command -v wget >/dev/null 2>&1; then
		wget -q -O /dev/null "http://$CHECK_HOST:$PORT/healthz" 2>/dev/null && { ok=1; break; }
	else
		sctl is-active --quiet swcgen && { ok=1; break; }
	fi
	i=$((i + 1))
	sleep 0.5
done
[ "$ok" -eq 1 ] || die "the service didn't start; see: $JOURNAL"

# --- tell the user -------------------------------------------------------------

echo
if [ "$UPGRADE" -eq 1 ]; then
	say "Upgraded swcgen ($("$BIN_DIR/swcgen" -version))"
else
	say "Installed swcgen ($("$BIN_DIR/swcgen" -version))"
fi
echo
echo "    Open: http://$URL_HOST:$PORT/"
echo
echo "    Bookmark that exact address. Characters are saved in your browser for that"
echo "    address only, so 127.0.0.1 or a different port would show an empty list."

if [ "$(port_of "$OLD_LISTEN")" != "$PORT" ] && [ "$UPGRADE" -eq 1 ]; then
	echo
	echo "    NOTE: the port changed from $(port_of "$OLD_LISTEN") to $PORT. Characters saved at the old"
	echo "    address stay there. To move them, set the old port back, export them as JSON"
	echo "    from the app, then switch ports and import them."
fi

if [ "$LAN" -eq 1 ]; then
	echo
	echo "    Other devices on your network can connect on port $PORT. If they can't,"
	echo "    open the port in your firewall, for example:"
	echo "      sudo firewall-cmd --add-port=$PORT/tcp --permanent && sudo firewall-cmd --reload"
	echo "      sudo ufw allow $PORT/tcp"
fi

echo
echo "    Settings: $ENV_FILE (then: $RESTART)"
echo "    Logs:     $JOURNAL"
echo "    Remove:   $BIN_DIR/uninstall.sh$([ "$MODE" = system ] && echo ' --system')"
if [ "$MODE" = user ] && [ "$LINGER" -eq 0 ]; then
	echo
	echo "    The app starts when you log in. To start it at boot instead, re-run with --linger."
fi
