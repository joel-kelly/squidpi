# 🦑 squidpi

A squid-themed game launcher for a Raspberry Pi 4 with the official 7" touchscreen (v1.1). It boots straight into a grid of big game tiles. Tapping a tile opens the game full screen, and the little squid button in the corner goes back home. Kids can't reach a browser, a desktop or anything else.

Everything the Pi runs comes from this repo. Push a change to GitHub and the Pi picks it up within about 10 minutes, without anyone touching it.

```
squidpi/
  games.json        ← the list of tiles. This is the file you'll edit most.
  launcher/         the home screen (HTML/CSS/JS, no build step)
  server/           tiny local web server + volume/brightness/PIN API
  bin/              squidpi-update, squidpi-kiosk, and the `squidpi` helper
  system/           systemd units, auto-login, permissions
  install.sh        sets the whole thing up; safe to re-run
  .github/          a check that runs on GitHub every time you push
```

## How it works

- **The screen:** the Pi auto-logs in a `kids` account that has no password and no admin rights. That account starts Chromium in kiosk mode inside [cage](https://github.com/cage-kiosk/cage), a window manager that can only show one app. There's no desktop, taskbar or other window to switch to.
- **The games:** each game in `games.json` is cloned from GitHub onto the Pi and served from the Pi itself (port 8080), so the games work offline and only change when their repo changes.
- **Players:** the launcher starts on "Who's playing?". Each kid makes a player (squid or unicorn, body colour, background) and the whole launcher takes on that look. Every player's games load from their own address (`p1.squidpi.localhost`, `p2.squidpi.localhost`, ...). Chromium treats each one as a separate website, so each kid has their own saves in every game. The games don't need to know about it. Web games (`url` in `games.json`) are shared, because they load from the internet.
- **Play time:** after picking a player, the kid picks 15, 30, 45 or 60 minutes. A pie clock counts down: next to ⚙️ on the home screen, and as a ring around the home button in a game. A friendly nudge pops up at 5 and 1 minutes left. At zero, "Time's up!" covers the screen, the game closes (its save is kept) and that player rests for 15 minutes; the other kid can still play. The clock keeps running if they switch players or the Pi restarts. Coming back before time's up carries on where the timer was.
- **The lockdown:** Chromium settings that the kids' account can't change block every website except the launcher, the games, and any extra hosts a game needs (listed under `allow`). Dev tools, incognito and printing are off too.
- **Updates:** a timer runs `squidpi-update` every 10 minutes. It `git pull`s this repo and each game, rebuilds what's served, and bumps `version.json`. The launcher notices and reloads itself, but only on the home screen, never in the middle of a game. If GitHub can't be reached, nothing changes.

GitHub never connects to the Pi. The Pi just checks GitHub. You don't need to open router ports, set up accounts or store secrets.

## Setting it up

You'll need the SD card, a computer with [Raspberry Pi Imager](https://www.raspberrypi.com/software/), and about 20 minutes.

### 1. Put this repo on GitHub

Create a **public** repo called `squidpi` under your account and push this folder to it. If it's private, the Pi can't pull from it without extra setup, and the games are public anyway.

### 2. Flash the SD card

In Raspberry Pi Imager:

- **Device:** Raspberry Pi 4. **OS:** *Raspberry Pi OS Lite (64-bit)* (under "Raspberry Pi OS (other)"). Lite has no desktop, so there's less to lock down and it boots faster.
- **Edit settings:**
  - Hostname `squidpi`.
  - Your own username and password. Write the password down this time 🙂.
  - Wi-Fi, if it's not on ethernet.
  - Time zone and keyboard layout.
  - **Services → Enable SSH**, ideally with your laptop's public key.

Your router hands out the static IP based on the Pi's network hardware, so it should come back as `192.168.50.249` after reflashing.

### 3. Install squidpi

From your laptop:

```bash
ssh you@192.168.50.249
sudo apt install -y git
sudo git clone https://github.com/joel-kelly/squidpi.git /opt/squidpi/repo
sudo /opt/squidpi/repo/install.sh
```

It asks you to choose a **4-digit grown-ups PIN** for the launcher's settings menu, then installs everything and downloads the games. When it's done:

```bash
sudo reboot
```

### 4. Pair the Pebble keyboard and mouse

Over SSH, run `bluetoothctl`. Put the keyboard in pairing mode (usually: hold its Easy-Switch or connect button until the light blinks fast), then:

```
scan on
# wait for a line like:  [NEW] Device F1:23:45:67:89:AB Pebble Keys 2 K380s
pair F1:23:45:67:89:AB
trust F1:23:45:67:89:AB
connect F1:23:45:67:89:AB
scan off
```

If it shows a 6-digit code while pairing the keyboard, type it on the Pebble keyboard and press Enter. Do the same for the mouse. `trust` makes them reconnect by themselves after a reboot.

## Day-to-day

### Adding a game

Add an entry to `games.json`, commit and push. That's it.

```json
{
  "id": "squid_math",
  "title": "Squid Math",
  "repo": "https://github.com/joel-kelly/squid_math.git",
  "ref": "main",
  "icon": "🐙",
  "color": "#9b5de5",
  "home": "bottom-left"
}
```

| field | what it does |
|---|---|
| `id` | folder name on the Pi: lowercase letters, digits, `-`, `_` |
| `title` | text on the tile |
| `repo` + `ref` | a GitHub repo with an `index.html` at the top level, and the branch to use. Any plain HTML/JS game works; a game that needs a build step should commit its built files to a branch and use that as `ref`. |
| `path` | optional: page to open if it isn't `index.html` at the top, e.g. `"dist/index.html"` |
| `url` | instead of `repo`: load a game straight from the web. Its site gets added to the allowlist automatically. Some sites refuse to be shown inside another page, in which case this won't work. |
| `icon` | an emoji, or an image in `launcher/icons/` (e.g. `"icons/squid_math.svg"`) |
| `color` | tile color |
| `home` | which corner the squid home button sits in, so it doesn't cover the game's own buttons |
| `allow` | other web addresses the game talks to (high score servers, sync), so Chromium doesn't block them |

Eight tiles fit on screen. When you push, GitHub runs a quick check (the **Actions** tab, or a ✓/✗ next to the commit). A ✗ means something in `games.json` is off. Fix it before the Pi pulls it.

To update a game, just push to the game's own repo. The Pi checks each game's `ref` every 10 minutes too.

### Grown-up stuff

- **On the touchscreen:** tap ⚙️ for volume, brightness, switching player (⇄), changing your player's look (🎨) and turning off (🌙: press and hold until the ring fills, about 2 seconds; the screen goes black while the Pi shuts down safely). **Grown-ups** asks for the PIN and has *Check for updates*, *Graphics check*, *Restart*, *Shut down* and *Remove a player* (this also deletes that player's saves in every game). Five wrong PINs lock it for 5 minutes.
- **Skipping a rest:** tap the sleeping player on "Who's playing?", then **Grown-ups** and the PIN. They can then pick a new time straight away.
- **From your laptop (the main way):** `ssh you@192.168.50.249`, then:

```
squidpi status    what version is running, when it last checked GitHub
squidpi update    check GitHub right now
squidpi logs      recent logs, if something looks wrong
squidpi gpu       is the GPU being used? frame rate, speed, heat, power
squidpi restart   restart the launcher on the touchscreen
squidpi pin       change the grown-ups PIN
squidpi backup    save a copy of the kids' game progress
```

- **At the Pi with the keyboard:** press **Ctrl+Alt+F2** for a login prompt and log in as yourself. **Ctrl+Alt+F1** goes back to the launcher.

### Game saves

Pocket Goblin and Pocket Gnome save progress in the browser, so the Pi keeps its own saves in the kids' Chromium profile, separately for each player. Updates never touch them, but reflashing the SD card wipes them. Run `squidpi backup` now and then.

To bring over a goblin or gnome they already have on github.io:

1. On the computer where they've been playing, use **Grown-ups → Download backup** in the game.
2. Copy the file to the Pi: `scp backup.json you@192.168.50.249:/tmp/`, then `sudo install -o kids -g kids -D /tmp/backup.json /home/kids/Downloads/backup.json`.
3. On the Pi, pick the player who should get it, open the game, use **Grown-ups → Load backup** and pick it from Downloads.

## Troubleshooting

- **The screen is upside down** (it depends on the case): add `video=DSI-1:800x480@60,rotate=180` to the start of the single line in `/boot/firmware/cmdline.txt`, then reboot.
- **Black screen after boot:** SSH in and run `squidpi logs`. The kiosk section shows what Chromium/cage said.
- **Games are slow:** play one for at least 15 seconds, go back home, then open ⚙️ → **Grown-ups** → **Graphics check** (or run `squidpi gpu` over SSH). "Games drawn by" should say the Pi's GPU (V3D). If it says the CPU, graphics acceleration isn't working. It also shows the last game's frame rate and warns about a weak power supply or overheating.
- **A game can't reach its server:** add the server's hostname to the game's `allow` list.
- **Testing the launcher on your laptop:** `SQUIDPI_DEV=1 SQUIDPI_ROOT=/tmp/sq SQUIDPI_STATE=/tmp/sq/state python3 bin/squidpi-update` (with this repo cloned to `/tmp/sq/repo`), then `SQUIDPI_WWW=/tmp/sq/www python3 server/squidpi_server.py` and open http://squidpi.localhost:8080 (not 127.0.0.1, so players work as they do on the Pi) in a window sized to 800×480.

Fonts: [Fredoka](https://github.com/hafontia/Fredoka-One), SIL Open Font License (`launcher/fonts/OFL.txt`).
