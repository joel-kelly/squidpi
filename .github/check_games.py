#!/usr/bin/env python3
"""Checks games.json before it reaches the Pi. Run by GitHub Actions on every push."""
import json, re, sys
from pathlib import Path

errors = []
try:
    data = json.loads(Path("games.json").read_text())
except ValueError as e:
    sys.exit(f"games.json isn't valid JSON: {e}")

games = data.get("games", [])
seen = set()
for i, g in enumerate(games, 1):
    name = g.get("id", f"game #{i}")
    if not re.match(r"^[a-z0-9][a-z0-9_-]{0,40}$", g.get("id", "")):
        errors.append(f"{name}: 'id' should be lowercase letters, digits, - or _")
    if g.get("id") in seen:
        errors.append(f"{name}: two games have the same id")
    seen.add(g.get("id"))
    if not g.get("title"):
        errors.append(f"{name}: needs a 'title'")
    kinds = [k for k in ("repo", "url", "dos") if g.get(k)]
    if len(kinds) != 1:
        errors.append(f"{name}: needs exactly one of 'repo' (downloaded to the Pi), 'url' (loaded from the web) "
                      f"or 'dos' (a DOS game copied to the Pi by hand)")
    if g.get("dos") and not re.match(r"^[a-z0-9][a-z0-9_-]{0,40}$", str(g["dos"])):
        errors.append(f"{name}: 'dos' is a folder name in /var/lib/squidpi/dos: lowercase letters, digits, - or _")
    if g.get("home", "bottom-left") not in ("bottom-left", "bottom-right", "top-left", "top-right"):
        errors.append(f"{name}: 'home' should be bottom-left, bottom-right, top-left or top-right")
    icon = g.get("icon", "")
    if icon.startswith("icons/") and not Path("launcher", icon).exists():
        errors.append(f"{name}: icon file launcher/{icon} doesn't exist")
if len(games) > 8:
    errors.append(f"there are {len(games)} games but only 8 fit on the screen")

if errors:
    print("\n".join("✗ " + e for e in errors))
    sys.exit(1)
print(f"✓ games.json looks good ({len(games)} games)")
