# squidpi: notes for Claude

A squid-themed, locked-down game launcher for a Raspberry Pi 4 + official 7" touchscreen v1.1 (800×480), used by two kids (ages 10 and 4) with a Logitech Pebble Bluetooth keyboard and mouse. The Pi boots into a 4×2 grid of game tiles. Tapping one opens the game full screen; a small squid "home" button in a corner goes back. Nothing else on the computer is reachable by the kids.

The owner (Joel) develops on **Windows** (PowerShell) and is new to CI/CD. Explain git/Linux steps plainly, and give PowerShell commands for anything run on his machine.

## How it works

- **Boot:** a `kids` account (no password, no sudo) auto-logs in on tty1. Its `~/.bash_profile` runs `squidpi-kiosk`, which runs Chromium `--kiosk` inside `cage` (a single-app Wayland compositor: no desktop, no window switching). If Chromium exits, the login loops and restarts it. `cage -s` keeps Ctrl+Alt+F2 working for a grown-up console login.
- **Serving:** `server/squidpi_server.py` (Python stdlib only, runs as `kids`, bound to 127.0.0.1:8080) serves `/opt/squidpi/www` plus a small API: `/api/status`, `/api/volume` (wpctl), `/api/brightness` (`/sys/class/backlight`), `/api/gpu` (GET: rows for the Graphics check page and `squidpi gpu`; POST: the launcher reports its WebGL renderer and the last game's frame rate, kept in memory), `/api/unlock` (4-digit PIN, sha256 in `/etc/squidpi/pin`, 5 wrong tries = 5-minute lockout), `/api/poweroff` (the kids' hold-to-turn-off 🌙 button; no PIN, but it needs an `X-Squidpi: 1` header so only the launcher's own page can send it), `/api/admin/{update,reboot,poweroff}` (token from unlock; permissions come from a polkit rule).
- **Lockdown:** `squidpi-update` writes a Chromium managed policy (`/etc/chromium/policies/managed/squidpi.json` and the `chromium-browser` equivalent) that blocks `*` and allows only localhost/127.0.0.1, `url` games' hosts, and each game's `allow` list. Dev tools, incognito, printing, etc. are off.
- **Players:** Chromium opens `http://squidpi.localhost:8080/` (every `*.localhost` name is loopback in Chromium; the policy's `localhost` entry covers subdomains). The launcher keeps up to 4 players in its own localStorage (`squidpi.players`: slot, name, theme `squid`|`unicorn`, color, bg, playUntil, playMins). The current player is in sessionStorage, so it survives update reloads but a restart asks "Who's playing?" again. Player N's games load in the iframe from `http://pN.squidpi.localhost:8080/games/<id>/`, a separate origin, so saves are per player. It's the same site as the launcher, so storage isn't third-party. Re-making a player in a freed slot finds that slot's old saves again, unless a grown-up removed it: removal loads `clear.html` on `pN.` in a hidden frame to wipe it. Each player has a name (typed when making the player; shown on their picker card and in the header instead of "squidpi"). Names live only in the Pi's browser storage: never put kids' names in the repo (it's public).
- **Play timer:** picking a free player asks 15/30/45/60 min. `playUntil` is wall-clock time: playing until then, resting for `REST_MINUTES` (15) after, then free. Switching players or rebooting doesn't pause it. At zero the launcher shows "Time's up!" and **closes the open game on purpose**; this is the one exception to "never interrupt a game". A grown-up PIN on a resting player skips the rest.
- **Games** are listed in `games.json`. `repo` games are shallow-cloned into `/opt/squidpi/www/games/<id>/` and run offline, inside an iframe in the launcher. `url` games load from the web. `dos` games run in js-dos (vendored in `launcher/vendor/js-dos/`, GPL-2.0) via `launcher/dos.html?id=<id>` on the player's `pN.` origin. Their files are copied by hand to `/var/lib/squidpi/dos/<folder>/` (dosbox.conf + whatever it mounts, tested with DOSBox on a PC first; never in git: copyrighted). `squidpi-update` zips that folder into `www/games/<id>/game.jsdos` (conf at `.jsdos/dosbox.conf`, folder entries included or js-dos can't create them) and leaves the tile out of `www/games.json` until the folder exists. js-dos keeps saves and a cached copy of the bundle in OPFS, and writes saves only when asked: `dos.html` saves every 2 min and when the launcher posts `squidpi-save` before closing a game (home button or time's up; it waits up to 4 s for `squidpi-saved`). `clear.html` wipes OPFS too. Saves are localStorage in the kids' Chromium profile (`~kids/.config/chromium`). **Never wipe that profile.**
- **Deployment is pull-based.** `squidpi-update.timer` runs `bin/squidpi-update` as root every ~10 min. It `git fetch`es this repo (`/opt/squidpi/repo`) and each game, `reset --hard`s to the remote, copies `launcher/` into www, rewrites the policy and bumps `www/version.json`. If files under `install.sh`, `system/`, `server/` or `bin/` changed, it re-runs `install.sh --from-update`, which skips apt but re-applies everything else. The launcher polls `version.json` every 60 s and reloads itself, but only on the home screen (never mid-game). GitHub never connects to the Pi; no secrets are involved.
- **CI:** `.github/workflows/check.yml` validates `games.json` (`.github/check_games.py`), compiles the Python, `bash -n` and shellchecks the scripts. The Pi deploys whatever is on `main`, so keep that check green.

## Repo map

| path | what |
|---|---|
| `games.json` | the tiles (max 8). Fields: id, title, repo+ref or url, path, icon (emoji or `icons/x.svg`), color, home corner, allow |
| `launcher/` | index.html / launcher.css / launcher.js, no build step, no network dependencies. Fredoka font vendored (OFL). `dos.html` + `vendor/js-dos/` run DOS games. |
| `server/squidpi_server.py` | local server + API |
| `bin/squidpi-update` | pull + build (Python) |
| `bin/squidpi-kiosk` | cage + Chromium launch |
| `bin/squidpi` | grown-up helper: status, update, logs, gpu, restart, pin, backup |
| `system/` | systemd units, getty autologin, polkit rule, backlight udev rule, kids' bash_profile; `@KIDS_USER@`/`@KIDS_UID@` are filled in by install.sh |
| `install.sh` | idempotent setup; clones itself to /opt/squidpi/repo if run elsewhere |

## Rules

- **Windows hazards:** `.gitattributes` forces LF. Scripts must keep their executable flag in git. For a new script run `git update-index --chmod=+x <file>`, because `squidpi-update`'s `reset --hard` would otherwise strip it on the Pi.
- The repo is **public**. No secrets, PINs, tokens or personal info in it.
- Keep the Pi side dependency-light: Python stdlib, bash, apt packages only. No npm/pip on the Pi, no build steps for the launcher.
- Anything kid-facing must work by touch with big targets, on 800×480, without reading. Don't let a 4-year-old reach anything destructive without the PIN. (Turning off is kid-reachable on purpose, behind a 2-second hold: a safe shutdown beats pulling the plug.)
- Never reload or restart the kiosk while a game is open. Updates wait for the home screen. (The play timer's "Time's up" closing the game is deliberate.)
- Game URLs must stay on the player's `pN.` address; never load a `repo` game from the launcher's own origin, or saves get shared between kids.
- Test launcher changes locally at 800×480 (see README "Testing the launcher on your laptop"; `SQUIDPI_DEV=1` skips the root-only policy write).
- Changes to `system/`, `server/`, `bin/` or `install.sh` re-run the installer on the Pi automatically, so make sure `install.sh` stays safe to re-run.

## Current status (Dec 19, 2026)

- Repo created and first commit pushed to github.com/joel-kelly/squidpi.
- Launcher, server and update script tested in headless Chrome at 800×480 with both games: tiles, ink transition, home button, settings, PIN and admin menu all work.
- **Not yet run on real hardware.** `install.sh`, cage/Chromium startup, autologin, polkit, backlight, PipeWire volume and Bluetooth are untested. Expect first-install fixes.
- The Pi (static IP 192.168.50.249, set on the router) still runs an old Raspbian whose password was forgotten. The plan is to reflash with Raspberry Pi OS Lite 64-bit (hostname `squidpi`, SSH on).

## Next steps

1. Reflash, then run the README "Setting it up" steps: clone to `/opt/squidpi/repo`, run `install.sh`, reboot, pair the Pebbles with `bluetoothctl`.
2. Hardware shakedown:
   - It boots straight to the launcher.
   - Touch and mouse both work.
   - Volume and brightness sliders work (the brightness row hides itself if no backlight is found).
   - The PIN menu's Restart and Shut down work.
   - Ctrl+Alt+F2 gives a login prompt.
   - The display isn't upside down (README has the `cmdline.txt` rotate fix).
   - Chromium can't reach other sites (try a link in a game).
   - Pushing a change to `games.json` shows up within about 10 minutes.
3. Check on the Pi that players work: `squidpi.localhost` loads, each player's games keep separate saves, the timer runs out properly, and the policy allows `pN.squidpi.localhost`. The Pi has no clock battery: if it boots offline, its clock may be off and the timer with it. Times more than an hour ahead are ignored, so nobody gets locked out.
4. Carmen Sandiego (DOS, Deluxe CD): Joel has the ISO. Next he sets it up in DOSBox Staging on Windows (README "Adding a DOS game"), then copies the folder to the Pi once it's reflashed. Check on the Pi: load time and memory for the ISO, touch/mouse in the game, sound, and that saves survive the home button.
5. Known issue to check: Pocket Goblin's first-run "A wild goblin appeared!" dialog is cut off on the right at 800 px wide in its desktop (fine-pointer) layout. Either fix it in the joel-kelly/pocket_goblin repo, or check whether the Pi reports `pointer: coarse` and gets the touch layout.
6. Pocket Gnome assumes a real keyboard (the Pebble covers it). Check that the 4-year-old can still get around it.
7. Check on the Pi: Hair Shop's frame rate (heavy 3D; if it's well under 30 fps, add a light mode to joel-kelly/bunnies_hairshop: smaller shadow map, no antialiasing, fewer strands), and that Time Machine loads. Time Machine is a `url` tile on the home server (192.168.50.250:3072), so it needs the server up, is shared between players, and has no login yet (Joel plans to add whitelisting in its own repo).
8. Later:
   - Port Joel's pygame project to a browser game and add it to `games.json`.
   - Find more kid-safe HTML games.
   - Maybe an idle screen dim.
   - Maybe let the launcher restore the last game after a reboot.
   - Players: per-kid max time, or a chime/sound for the time nudges.
   - **Power button.** A Pi 4 has no power button, so after the 🌙 shutdown the kids can't turn it back on. Fix: a momentary push button across header pins 5 (GPIO3) and 6 (GND), plus `dtoverlay=gpio-shutdown` in `/boot/firmware/config.txt` (add that to `install.sh`). One press shuts down safely; a press while off boots it (GPIO3 wake is built into the Pi 4). First check that the touchscreen adapter is only wired to the Pi's 5V/GND pins, not SDA/SCL (pins 3/5 would clash). The screen may stay lit after shutdown, so a switched power strip for both is handy.
   - **3D-print a new enclosure.** The current SmartiPi case leaves the Pi very exposed on the back. Design one that covers it (and has a spot for the power button above), printed on Joel's Prusa.

## Possible gotchas

- js-dos (8.5.4) looks its bundle cache up by URL and never revalidates, so `dos.html` adds `?v=<Last-Modified + size>`, deletes older cached copies, and pins the saves key with `fsChanges.urlToKey`. Don't drop any of those, or updated games never load / saves vanish on update. Keep `pathPrefix` pointing at the vendored emulators (its default is a CDN).

- The Chromium package is `chromium` on newer Raspberry Pi OS and `chromium-browser` on Bookworm. `install.sh` picks whichever exists, and `squidpi-kiosk` uses whichever binary is installed.
- Chromium's URLBlocklist applies to navigations (including iframes), not `fetch()`. The `allow` lists are there so a game's backend calls are explicitly allowed, not because they'd otherwise be blocked.
- The server sets `XDG_RUNTIME_DIR=/run/user/<kids uid>` so `wpctl` reaches the kids' PipeWire. `loginctl enable-linger kids` keeps that session alive.
- `www/` is rebuilt from git on every update. Never hand-edit files under `/opt/squidpi` on the Pi; change the repo and push.
