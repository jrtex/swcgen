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

## Campaigns

Group characters into **campaigns** on the home page. Each campaign has a name, notes (GM, schedule, house rules, ...) and its own **alias set** (see below), so a Star Wars game and a re-skinned fantasy game can live side by side.

- A character is in at most one campaign. Use **Move to** on a character card, or **Add existing** on a campaign page, to change it. Characters not in any campaign are listed under **No campaign**.
- A campaign's alias set applies on its page and on its characters' builder and sheet. The header shows the set in use, e.g. `Generic · Outer Rim Run`.
- Deleting a campaign keeps its characters; they move to **No campaign**.
- **Export campaign** saves one JSON file with the campaign, its alias set and all its characters, which is handy for sharing a party. **Import JSON** on the home page accepts it and creates a new campaign, reusing an identical alias set if you already have one. Character files don't record a campaign; importing one on a campaign page puts it in that campaign.

## Using another setting

The rules work for any setting, not just Star Wars. Open **⚙ Settings** in the header to rename SW5e terms, for example **Force → Telekinetic** or **Species → Ancestry**. Each alias is applied everywhere text is shown: labels, the names of species, classes, powers and features, and the rules text.

Aliases are kept in named **alias sets**, so you can keep one per setting:

- **+ New set** starts an empty set; **New from example** starts from a generic set to edit. **Duplicate** copies a set to experiment with.
- Each campaign picks its own set. **Default (outside campaigns)** sets the one used everywhere else; choose **None (Star Wars defaults)** to turn aliases off there. The set in use is shown next to the Settings button.
- Deleting a set that campaigns use asks first and lists them; those campaigns go back to the Star Wars defaults.
- Changes are saved as you type. You can edit a set without using it; the preview shows what it does.

- Matching ignores case and keeps the original's capitalisation (force → telekinetic, Force → Telekinetic, FORCE → TELEKINETIC).
- Whole-word aliases also cover plurals ("Droids" → "Constructs"). Turn off **Whole word** for terms that appear inside longer words, like "forcecasting".
- Longer terms are replaced first, so "Force Points" can have its own alias alongside "Force".
- **Export** saves one set as a JSON file and **Import** adds it back as a new set (renamed if the name is taken):

```json
{
  "name": "Generic",
  "entries": [
    { "from": "Force", "to": "Telekinetic", "wholeWord": true },
    { "from": "forcecasting", "to": "telekinetic casting", "wholeWord": false }
  ]
}
```

Aliases only change what is displayed. Saved and exported characters keep the SW5e names, so you can switch settings or turn aliases off at any time.

## Running it

Requires [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

## Install as a Linux service

Run the builder as a background service and open it in your browser. The release tarball contains a single self-contained server binary with the app built in. The target machine needs only **systemd**: no Node, web server or Docker.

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
