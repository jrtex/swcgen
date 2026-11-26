SW5e Character Builder: Linux service
======================================

This package runs the character builder as a small background service on your
computer. You open it in your web browser. It needs only a Linux system with
systemd (Fedora, Ubuntu, Debian, Arch, Raspberry Pi OS, ...). Nothing else to
install.

INSTALL

  Just for you (no sudo; starts when you log in):

      ./install.sh

  Then open http://localhost:8737/ and bookmark it.

  To have it start at boot without logging in:

      ./install.sh --linger

  For the whole computer (starts at boot, runs as a locked-down system user):

      sudo ./install.sh --system

USE IT FROM OTHER DEVICES (phones, tablets, other PCs)

  By default only this computer can connect. To allow your local network:

      ./install.sh --listen 0.0.0.0:8737            (or: sudo ./install.sh --system --listen 0.0.0.0:8737)

  Then open http://<this computer's IP>:8737/ on the other device. If it can't
  connect, open port 8737 in the firewall (the installer prints the command).
  There's no password, so only do this on a network you trust.

YOUR CHARACTERS

  Characters, campaigns and settings are saved in each browser, per address.
  http://localhost:8737/, http://127.0.0.1:8737/ and a different port are all
  separate "addresses", each with its own list. Always use the same bookmark,
  and keep the port the same. Use Export in the app to back up or move
  characters as JSON files.

UPGRADE

  Unpack the new version and run its install.sh with the same options. Your
  settings are kept.

SETTINGS

  ~/.config/swcgen/swcgen.env     (per-user install)
  /etc/swcgen/swcgen.env          (system install)

  After editing: systemctl --user restart swcgen   (or: sudo systemctl restart swcgen)

LOGS

  journalctl --user -u swcgen      (or: sudo journalctl -u swcgen)

UNINSTALL

  ~/.local/lib/swcgen/uninstall.sh                    (per-user)
  sudo /opt/swcgen/uninstall.sh --system              (system)

  Add --purge to remove the settings file too. Characters in your browser are
  not affected.
