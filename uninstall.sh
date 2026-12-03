#!/usr/bin/env bash
# Remove the pi-open:// handler, its desktop entry and the extension symlink.
# Leaves pi's settings.json untouched.
set -euo pipefail

PREFIX="${PREFIX:-$HOME/.local}"
BIN_DIR="$PREFIX/bin"
APPS_DIR="$HOME/.local/share/applications"

rm -f "$BIN_DIR/pi-open"
rm -f "$APPS_DIR/pi-open.desktop"
[ -L "$HOME/.pi/agent/extensions/open-links.ts" ] && rm -f "$HOME/.pi/agent/extensions/open-links.ts"

command -v update-desktop-database >/dev/null && update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
echo "Removed handler and desktop entry."
echo "If you installed the extension with 'pi install', remove it with: pi remove <source>"
