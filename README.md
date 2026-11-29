# SW5e Character Builder

A web app for creating and leveling characters (levels 1–20) for [Star Wars 5e (SW5e)](https://sw5e.com), the Star Wars adaptation of D&D 5th edition.

It walks you through each step of building a character:

- **Species**: all 30 core species, including droids
- **Class**: all 10 classes, with level-1 choices such as skills, fighting style, expertise and maneuvers
- **Ability scores**: entered by hand, with species and feat bonuses applied automatically
- **Background**: the 20 core backgrounds
- **Feat**: any feat, with the background's suggestions highlighted and prerequisites flagged
- **Levels**: level up to 20, with hit points (average or your roll), ability score improvements or feats, your class's options (Fighter Strategies, Operative Exploits, ...), and an archetype at level 3 with its features and choices
- **Powers**: Force and tech power picker for casting classes and archetypes, sized to your level
- **Details**: name, personality, appearance and backstory

Single-class characters only; multiclassing isn't supported.

The finished character is shown as a character sheet that you can print or save as a PDF. Characters are saved in your browser, and you can export or import them as JSON files.

## Features

- Alias Sets: Run a game in a non-StarWars setting by defining alias for franchise-specific names
- Campaign Management: Group your characters into campaigns. Define a default Alias Set per Campaign to take advantage of naming defaults

## Running it

Requires [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

## Install as a Linux service

Run the builder as a background service and open it in your browser. The release tarball contains a single self-contained server binary with the app built in. The target machine needs only **systemd**: no Node, web server or Docker.

Download the tarball for your machine from the **[latest release](https://github.com/jrtex/swcgen/releases/latest)**: `amd64` for most PCs, `arm64` for a Raspberry Pi or other ARM device. Then:

```bash
tar xzf swcgen-<version>-linux-amd64.tar.gz      # or -arm64 for a Raspberry Pi
cd swcgen-<version>-linux-amd64
./install.sh                                      # just for you, no sudo; starts at login
```

Then open **http://localhost:8737/** and bookmark it.

| Option | Effect |
|---|---|
| `./install.sh --linger` | Per-user, but starts at boot without logging in |
| `sudo ./install.sh --system` | System-wide service in `/opt/swcgen`, running as a locked-down `swcgen` user |
| `--listen 0.0.0.0:8737` | Let other devices on your network connect (open the port in the firewall too; there is no password) |

- **Upgrade**: run the new version's `install.sh` with the same options. Settings are kept.
- **Settings**: `~/.config/swcgen/swcgen.env` (or `/etc/swcgen/swcgen.env`), then `systemctl --user restart swcgen` (or `sudo systemctl restart swcgen`).
- **Logs**: `journalctl --user -u swcgen` (or `sudo journalctl -u swcgen`).
- **Uninstall**: `~/.local/lib/swcgen/uninstall.sh` (or `sudo /opt/swcgen/uninstall.sh --system`). Add `--purge` to remove settings too.

> Characters are saved in the browser **per address**. `localhost:8737`, `127.0.0.1:8737` and a different port each have their own list, so keep using the same URL and port. Export characters as JSON before moving them.

### Building the release

No release for your platform, or want to build it yourself? Run `npm run package:linux`, then extract the tarball from `release/` and run `install.sh` from inside it. `packaging/linux/install.sh` won't work on its own, because it needs the built `swcgen` binary next to it.

`npm run package:linux` builds `release/swcgen-<version>-linux-{amd64,arm64}.tar.gz` and `SHA256SUMS`. It needs Node 18+ plus Go 1.22+, or podman/docker if Go isn't installed (it then builds in a `golang` container). The server lives in `server/` (Go standard library only) and the install scripts and systemd units live in `packaging/linux/`.

## Other commands

| Command | What it does |
|---|---|
| `npm test` | Run the rules tests |
| `npm run build` | Build a static site into `dist/` |
| `npm run preview` | Serve the built site locally |
| `npm run fetch-data` | Refresh the rules data from the SW5e API |
| `npm run package:linux` | Build the Linux service tarballs into `release/` |

## Credits

Rules content comes from [SW5e.com](https://sw5e.com), a fan-made, non-commercial project. Star Wars is a trademark of Lucasfilm Ltd. This project is not affiliated with either.
