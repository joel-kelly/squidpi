#!/bin/bash
# squidpi installer. Run once on a fresh Raspberry Pi OS:
#
#   sudo apt install -y git
#   sudo git clone https://github.com/joel-kelly/squidpi.git /opt/squidpi/repo
#   sudo /opt/squidpi/repo/install.sh
#
# Safe to run again any time; it just puts everything back the way the repo says.
# squidpi-update also runs it automatically when files in system/, server/ or bin/ change.

set -euo pipefail

KIDS_USER="${SQUIDPI_KIDS_USER:-kids}"
ROOT=/opt/squidpi
REPO=$ROOT/repo
FROM_UPDATE=0
[ "${1:-}" = "--from-update" ] && FROM_UPDATE=1

say() { printf '\n\033[1;35m🦑 %s\033[0m\n' "$*"; }

if [ "$(id -u)" -ne 0 ]; then
  echo "Please run with sudo: sudo $0" >&2
  exit 1
fi

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ "$HERE" != "$REPO" ]; then
  say "Copying this repo to $REPO"
  mkdir -p "$ROOT"
  rm -rf "$REPO"
  git clone --quiet "$HERE" "$REPO"
  ORIGIN="$(git -C "$HERE" remote get-url origin 2>/dev/null || true)"
  [ -n "$ORIGIN" ] && git -C "$REPO" remote set-url origin "$ORIGIN"
  exec "$REPO/install.sh" "$@"
fi

# ---------------------------------------------------------------- packages
if [ "$FROM_UPDATE" = 0 ]; then
  say "Installing packages (this takes a few minutes the first time)"
  apt-get update -q
  if apt-cache show chromium >/dev/null 2>&1; then CHROMIUM_PKG=chromium; else CHROMIUM_PKG=chromium-browser; fi
  DEBIAN_FRONTEND=noninteractive apt-get install -y -q \
    git curl python3 cage "$CHROMIUM_PKG" \
    pipewire pipewire-pulse wireplumber \
    fonts-noto-color-emoji bluez
fi

# ---------------------------------------------------------------- kids account
if ! id "$KIDS_USER" >/dev/null 2>&1; then
  say "Creating the '$KIDS_USER' account (no password, no admin rights)"
  useradd --create-home --shell /bin/bash "$KIDS_USER"
  passwd --lock "$KIDS_USER" >/dev/null
fi
for grp in video render audio input; do
  getent group "$grp" >/dev/null && usermod -aG "$grp" "$KIDS_USER"
done
# Just in case: the kids' account must never be able to use sudo.
gpasswd -d "$KIDS_USER" sudo >/dev/null 2>&1 || true
KIDS_UID="$(id -u "$KIDS_USER")"
KIDS_HOME="$(getent passwd "$KIDS_USER" | cut -d: -f6)"
install -m 644 -o "$KIDS_USER" -g "$KIDS_USER" "$REPO/system/kids-bash_profile" "$KIDS_HOME/.bash_profile"
loginctl enable-linger "$KIDS_USER"

# ---------------------------------------------------------------- grown-ups PIN
mkdir -p /etc/squidpi /var/lib/squidpi /var/lib/squidpi/dos   # dos/: DOS game files, copied by hand
if [ ! -s /etc/squidpi/pin ]; then
  if [ -t 0 ]; then
    while true; do
      read -r -s -p "Choose a 4-digit grown-ups PIN for the launcher: " PIN; echo
      [[ "$PIN" =~ ^[0-9]{4}$ ]] && break
      echo "Needs to be exactly 4 digits."
    done
  else
    PIN=$(printf '%04d' $((RANDOM % 10000)))
    echo "No terminal to ask for a PIN, so it's $PIN. Change it with: sudo squidpi pin"
  fi
  printf 'sha256:%s\n' "$(printf '%s' "$PIN" | sha256sum | cut -d' ' -f1)" > /etc/squidpi/pin
fi
chown root:"$KIDS_USER" /etc/squidpi/pin
chmod 640 /etc/squidpi/pin

# ---------------------------------------------------------------- programs + services
say "Installing squidpi services"
chmod +x "$REPO"/bin/*
for f in "$REPO"/bin/*; do ln -sf "$f" "/usr/local/bin/$(basename "$f")"; done

tmpl() { sed -e "s/@KIDS_USER@/$KIDS_USER/g" -e "s/@KIDS_UID@/$KIDS_UID/g" "$1" > "$2"; }
tmpl "$REPO/system/squidpi-server.service" /etc/systemd/system/squidpi-server.service
cp "$REPO/system/squidpi-update.service" "$REPO/system/squidpi-update.timer" /etc/systemd/system/
mkdir -p /etc/systemd/system/getty@tty1.service.d
tmpl "$REPO/system/getty-autologin.conf" /etc/systemd/system/getty@tty1.service.d/autologin.conf
tmpl "$REPO/system/50-squidpi.rules" /etc/polkit-1/rules.d/50-squidpi.rules
cp "$REPO/system/99-squidpi-backlight.rules" /etc/udev/rules.d/
udevadm trigger --subsystem-match=backlight || true

# Boot to the console (where the kiosk starts), not a desktop.
systemctl set-default multi-user.target >/dev/null
systemctl daemon-reload
systemctl enable --quiet squidpi-server.service squidpi-update.timer
systemctl start squidpi-update.timer

# ---------------------------------------------------------------- build + start
say "Downloading games"
SQUIDPI_NO_SELF_UPDATE=1 "$REPO/bin/squidpi-update"
systemctl restart squidpi-server.service

if [ "$FROM_UPDATE" = 0 ]; then
  say "All done! Reboot to start the launcher:  sudo reboot"
  echo "   Grown-up help afterwards:  squidpi help"
fi
