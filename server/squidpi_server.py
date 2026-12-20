#!/usr/bin/env python3
"""squidpi local web server.

Serves the launcher and games from /opt/squidpi/www on http://127.0.0.1:8080
(only reachable from the Pi itself) plus a tiny API the launcher uses for
volume, brightness and the PIN-protected grown-ups menu.

Standard library only, so there is nothing to pip install.
"""
import glob
import hashlib
import hmac
import json
import os
import platform
import re
import secrets
import socket
import struct
import subprocess
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

WWW = os.environ.get("SQUIDPI_WWW", "/opt/squidpi/www")
PORT = int(os.environ.get("SQUIDPI_PORT", "8080"))
PIN_FILE = os.environ.get("SQUIDPI_PIN_FILE", "/etc/squidpi/pin")
STATE_DIR = os.environ.get("SQUIDPI_STATE", "/var/lib/squidpi")

tokens = {}            # token -> expiry time
failures = []          # timestamps of wrong PINs
browser_gpu = {}       # what Chromium last told us: renderer, last game's frame rate
lock = threading.Lock()


# ---------------------------------------------------------------- helpers

def run(*cmd, timeout=5):
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    except (OSError, subprocess.TimeoutExpired):
        return None


def get_volume():
    r = run("wpctl", "get-volume", "@DEFAULT_AUDIO_SINK@")
    if r and r.returncode == 0:
        m = re.search(r"Volume:\s*([\d.]+)", r.stdout)
        if m:
            return round(float(m.group(1)) * 100)
    return None


def set_volume(pct):
    pct = max(0, min(100, int(pct)))
    run("wpctl", "set-volume", "@DEFAULT_AUDIO_SINK@", f"{pct / 100:.2f}")
    run("wpctl", "set-mute", "@DEFAULT_AUDIO_SINK@", "0")


def backlight():
    paths = sorted(glob.glob("/sys/class/backlight/*"))
    return paths[0] if paths else None


def get_brightness():
    bl = backlight()
    if not bl:
        return None
    try:
        cur = int(open(f"{bl}/brightness").read())
        mx = int(open(f"{bl}/max_brightness").read())
        return round(cur * 100 / mx)
    except (OSError, ValueError):
        return None


def set_brightness(pct):
    bl = backlight()
    if not bl:
        return
    pct = max(10, min(100, int(pct)))   # never fully dark: kids would think it's broken
    try:
        mx = int(open(f"{bl}/max_brightness").read())
        with open(f"{bl}/brightness", "w") as f:
            f.write(str(max(1, round(mx * pct / 100))))
    except (OSError, ValueError):
        pass


def ip_address():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("192.0.2.1", 9))      # no packets are sent; just picks the LAN interface
        return s.getsockname()[0]
    except OSError:
        return None


def read_json(path):
    try:
        with open(path) as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def read_text(path):
    try:
        with open(path) as f:
            return f.read().strip("\0\n ")
    except OSError:
        return ""


def command(*cmd):
    r = run(*cmd)
    return r.stdout.strip() if r and r.returncode == 0 else ""


def save_browser_gpu(body):
    """Remember what the launcher reports. Games can reach this too, so trust nothing."""
    if isinstance(body.get("renderer"), str):
        browser_gpu["renderer"] = body["renderer"][:200]
    fps, low = body.get("fps"), body.get("low")
    if isinstance(fps, (int, float)) and isinstance(low, (int, float)):
        browser_gpu.update(fps=fps, low=low, game=str(body.get("game", "?"))[:40])


def gpu_report():
    """Rows for the Graphics check page and `squidpi gpu`.
    ok: True = good, False = a problem, None = just information."""
    rows = []

    def add(label, value, ok=None):
        rows.append({"label": label, "value": value or "unknown", "ok": ok if value else None})

    name = browser_gpu.get("renderer")
    if name is None:
        add("Games drawn by", "not reported yet (open the launcher first)")
    elif not name:
        add("Games drawn by", "nothing: 3D (WebGL) is not working", False)
    elif re.search(r"swiftshader|llvmpipe|softpipe|software", name, re.I):
        add("Games drawn by", "the CPU, which is slow: " + name, False)
    else:
        v3d = re.search(r"V3D [\d.]*\d", name)
        add("Games drawn by", f"the Pi's GPU ({v3d.group(0)})" if v3d else name, True if v3d else None)

    if "fps" in browser_gpu:
        fps, low = round(browser_gpu["fps"]), round(browser_gpu["low"])
        add("Last game", f"{browser_gpu['game']}: {fps} frames/s (slowest second {low})", fps >= 25)
    else:
        add("Last game", "play one for 15 seconds, then come back")

    m = re.search(r'^PRETTY_NAME="?([^"\n]*)', read_text("/etc/os-release"), re.M)
    bits = struct.calcsize("P") * 8
    add("System", f"{m.group(1)}, {bits}-bit" if m else platform.system(), bits == 64 if m else None)
    add("Mesa driver", command("dpkg-query", "-W", "-f=${Version}", "libgl1-mesa-dri").split("-")[0])

    cpu = "/sys/devices/system/cpu/cpu0/cpufreq/"
    now, top = read_text(cpu + "scaling_cur_freq"), read_text(cpu + "cpuinfo_max_freq")
    if now.isdigit() and top.isdigit():
        add("CPU speed", f"{int(now) // 1000} of {int(top) // 1000} MHz ({read_text(cpu + 'scaling_governor')})")
    hz = command("vcgencmd", "measure_clock", "v3d").rpartition("=")[2]
    if hz.isdigit():
        add("GPU speed", f"{int(hz) // 1_000_000} MHz right now")

    temp = read_text("/sys/class/thermal/thermal_zone0/temp")
    if temp.isdigit():
        c = int(temp) / 1000
        add("Temperature", f"{c:.0f} °C", c < 80)

    try:
        bits = int(command("vcgencmd", "get_throttled").rpartition("=")[2], 16)
    except ValueError:
        pass
    else:
        # Bits 0-3 are happening now, bits 16-19 happened at some point since boot.
        for label, mask in (("Power supply", 0x1), ("Heat", 0xC)):
            if bits & mask:
                add(label, "too weak right now" if mask == 1 else "too hot: slowed down right now", False)
            elif bits & (mask << 16):
                add(label, "was too weak since starting up" if mask == 1 else "got too hot since starting up", False)
            else:
                add(label, "fine", True)
    return rows


def check_pin(pin):
    """Returns (ok, locked). 5 wrong tries locks the pad for 5 minutes."""
    now = time.time()
    with lock:
        failures[:] = [t for t in failures if now - t < 300]
        if len(failures) >= 5:
            return False, True
    try:
        stored = open(PIN_FILE).read().strip()
    except OSError:
        return False, False
    if stored.startswith("sha256:"):
        ok = hmac.compare_digest(stored[7:], hashlib.sha256(pin.encode()).hexdigest())
    else:
        ok = hmac.compare_digest(stored, pin)
    if not ok:
        with lock:
            failures.append(now)
    return ok, False


def valid_token(tok):
    now = time.time()
    with lock:
        for t in [t for t, exp in tokens.items() if exp < now]:
            del tokens[t]
        return bool(tok) and tok in tokens


# ---------------------------------------------------------------- handler

class Handler(SimpleHTTPRequestHandler):
    server_version = "squidpi"
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      ".wasm": "application/wasm",          # DOS emulator (js-dos)
                      ".jsdos": "application/zip"}          # a packaged DOS game

    def log_message(self, fmt, *args):   # keep the journal quiet
        pass

    def end_headers(self):
        # Always revalidate, so updated games show up without clearing caches.
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def send_json(self, obj, code=200):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > 10_000:
            return {}
        try:
            return json.loads(self.rfile.read(n) or b"{}")
        except ValueError:
            return {}

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if "/." in path:                  # never serve .git and friends
            return self.send_error(404)
        if path == "/api/status":
            state = read_json(os.path.join(STATE_DIR, "status.json"))
            return self.send_json({
                "volume": get_volume(),
                "brightness": get_brightness(),
                "version": read_json(os.path.join(WWW, "version.json")).get("short"),
                "ip": ip_address(),
                "last_update": state.get("last_check"),
            })
        if path == "/api/gpu":
            return self.send_json({"rows": gpu_report()})
        if path.startswith("/api/"):
            return self.send_error(404)
        return super().do_GET()

    def do_POST(self):
        path = self.path.split("?", 1)[0]
        body = self.read_body()
        if path == "/api/volume":
            set_volume(body.get("value", 50))
            return self.send_json({"ok": True})
        if path == "/api/brightness":
            set_brightness(body.get("value", 100))
            return self.send_json({"ok": True})
        if path == "/api/gpu":
            if isinstance(body, dict):
                save_browser_gpu(body)
            return self.send_json({"ok": True})
        if path == "/api/unlock":
            ok, locked = check_pin(str(body.get("pin", "")))
            if not ok:
                return self.send_json({"ok": False, "locked": locked})
            tok = secrets.token_hex(16)
            with lock:
                tokens[tok] = time.time() + 600
            return self.send_json({"ok": True, "token": tok})
        if path == "/api/poweroff":
            # The kids' "turn off" button (press and hold in settings). No PIN:
            # shutting down safely is always better than pulling the plug.
            # The custom header means only the launcher's own page can send
            # this; a cross-site page would need a preflight we never answer.
            if self.headers.get("X-Squidpi") != "1":
                return self.send_json({"ok": False}, 403)
            r = run("systemctl", "poweroff")
            return self.send_json({"ok": bool(r and r.returncode == 0)})
        if path.startswith("/api/admin/"):
            if not valid_token(body.get("token")):
                return self.send_json({"ok": False}, 403)
            action = path.rsplit("/", 1)[1]
            if action == "update":
                r = run("systemctl", "start", "--no-block", "squidpi-update.service")
                return self.send_json({"ok": bool(r and r.returncode == 0),
                                       "message": "Checking GitHub now. The launcher reloads by itself if anything changed."})
            if action in ("reboot", "poweroff"):
                r = run("systemctl", action)
                return self.send_json({"ok": bool(r and r.returncode == 0), "message": "Bye!"})
            return self.send_error(404)
        return self.send_error(404)


def main():
    handler = partial(Handler, directory=WWW)
    httpd = ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    print(f"squidpi serving {WWW} on http://127.0.0.1:{PORT}", flush=True)
    httpd.serve_forever()


if __name__ == "__main__":
    main()
