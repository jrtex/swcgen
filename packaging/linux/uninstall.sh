#!/bin/sh
# Removes the SW5e Character Builder service.
#
#   ./uninstall.sh                  remove the per-user install (default)
#   sudo ./uninstall.sh --system    remove the system-wide install
#
# Options:
#   --purge     also delete the settings file (swcgen.env)
#   -h, --help  show this help
#
# Your characters are saved in your browser, not by this service, so they are
# not deleted. Export them from the app as JSON if you want a copy.
set -eu

usage() { sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'; }
die() { echo "error: $*" >&2; exit 1; }
say() { echo "==> $*"; }

MODE=user
PURGE=0
while [ $# -gt 0 ]; do
	case "$1" in
		--user) MODE=user ;;
		--system) MODE=system ;;
		--purge) PURGE=1 ;;
		-h|--help) usage; exit 0 ;;
		*) usage >&2; die "unknown option: $1" ;;
	esac
	shift
done

if [ "$MODE" = system ]; then
	[ "$(id -u)" -eq 0 ] || die "--system needs root: sudo $0 --system"
	BIN_DIR=/opt/swcgen
	CONF_DIR=/etc/swcgen
	UNIT=/etc/systemd/system/swcgen.service
	sctl() { systemctl "$@"; }
else
	[ "$(id -u)" -ne 0 ] || die "run as yourself to remove a per-user install, or use --system"
	: "${HOME:?HOME is not set}"
	BIN_DIR=$HOME/.local/lib/swcgen
	CONF_DIR=$HOME/.config/swcgen
	UNIT=$HOME/.config/systemd/user/swcgen.service
	sctl() { systemctl --user "$@"; }
fi

[ -f "$UNIT" ] || [ -d "$BIN_DIR" ] || die "no $MODE install of swcgen found"

say "Stopping the service"
sctl disable --now swcgen 2>/dev/null || :
rm -f "$UNIT"
sctl daemon-reload 2>/dev/null || :
sctl reset-failed swcgen 2>/dev/null || :

say "Removing $BIN_DIR"
rm -f "$BIN_DIR/swcgen" "$BIN_DIR/README.txt" "$BIN_DIR/uninstall.sh" "$BIN_DIR/swcgen.env.example" "$BIN_DIR/swcgen.sysusers"
rmdir "$BIN_DIR" 2>/dev/null || :

if [ "$PURGE" -eq 1 ]; then
	say "Removing settings in $CONF_DIR"
	rm -f "$CONF_DIR/swcgen.env"
	rmdir "$CONF_DIR" 2>/dev/null || :
	if [ "$MODE" = system ]; then
		rm -f /etc/sysusers.d/swcgen.conf
		if id swcgen >/dev/null 2>&1; then
			userdel swcgen 2>/dev/null || :
			getent group swcgen >/dev/null 2>&1 && groupdel swcgen 2>/dev/null || :
		fi
	fi
else
	echo "    Kept your settings in $CONF_DIR (use --purge to remove them, and the swcgen system user)."
fi

echo
say "swcgen is uninstalled."
echo "    Your characters are still saved in your browser; they weren't touched."
