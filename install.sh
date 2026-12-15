#!/usr/bin/env bash
# pi-clickable-links installer
#
# Installs the pi-open:// URI handler and (optionally) enables OSC 8
# hyperlinks in pi's settings.
#
#   ./install.sh                     # handler + desktop entry + settings
#   ./install.sh --no-settings       # skip settings.json patch
#   ./install.sh --link-extension    # also symlink the extension into ~/.pi/agent/extensions
#   ./install.sh --prefix "$HOME/.local"
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PREFIX="${PREFIX:-$HOME/.local}"
EXT_DIR="$HOME/.pi/agent/extensions"
SETTINGS="$HOME/.pi/agent/settings.json"
PATCH_SETTINGS=1
LINK_EXTENSION=0

while [ $# -gt 0 ]; do
  case "$1" in
    --prefix) PREFIX="$2"; shift 2 ;;
    --no-settings) PATCH_SETTINGS=0; shift ;;
    --link-extension) LINK_EXTENSION=1; shift ;;
    -h|--help) sed -n '2,12p' "$0"; exit 0 ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
done

BIN_DIR="$PREFIX/bin"
APPS_DIR="$HOME/.local/share/applications"
HANDLER="$BIN_DIR/pi-open"
OS_NAME="$(uname -s 2>/dev/null || echo Linux)"

command -v python3 >/dev/null || { echo "python3 is required" >&2; exit 1; }

echo "==> Installing handler to $HANDLER"
mkdir -p "$BIN_DIR"
install -m 0755 "$REPO_DIR/bin/pi-open" "$HANDLER"

if [ "$OS_NAME" = "Darwin" ]; then
  APP_VERSION="$(python3 -c "import json;print(json.load(open('$REPO_DIR/package.json'))['version'])" 2>/dev/null || echo 1.0.0)"
  echo "==> Registering pi-open:// via ~/Applications/PiOpen.app"
  python3 "$HANDLER" --install-protocol "--app-version=$APP_VERSION"
else
  echo "==> Registering pi-open:// scheme handler"
  mkdir -p "$APPS_DIR"
  sed "s|@PI_OPEN_BIN@|$HANDLER|" "$REPO_DIR/share/pi-open.desktop.in" \
    > "$APPS_DIR/pi-open.desktop"
  chmod 0644 "$APPS_DIR/pi-open.desktop"
  if command -v update-desktop-database >/dev/null; then
    update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
  fi
  if command -v xdg-mime >/dev/null; then
    xdg-mime default pi-open.desktop x-scheme-handler/pi-open
  fi
fi

if [ "$PATCH_SETTINGS" = 1 ]; then
  echo "==> Enabling OSC 8 hyperlinks in $SETTINGS"
  mkdir -p "$(dirname "$SETTINGS")"
  [ -f "$SETTINGS" ] || echo '{}' > "$SETTINGS"
  cp "$SETTINGS" "$SETTINGS.bak-$(date +%Y%m%d-%H%M%S)"
  python3 - "$SETTINGS" <<'PY'
import json, sys
path = sys.argv[1]
with open(path) as fh:
    data = json.load(fh)
data.setdefault("terminal", {})["hyperlinks"] = True
with open(path, "w") as fh:
    json.dump(data, fh, indent=2, ensure_ascii=False)
    fh.write("\n")
print("    terminal.hyperlinks = true")
PY
else
  echo "==> Skipping settings.json (set terminal.hyperlinks: true yourself)"
fi

if [ "$LINK_EXTENSION" = 1 ]; then
  echo "==> Linking extension into $EXT_DIR"
  mkdir -p "$EXT_DIR"
  ln -sfn "$REPO_DIR/src/open-links.ts" "$EXT_DIR/open-links.ts"
fi

cat <<EOF

Done.

Next steps:
  1. Install the extension (pick one):
       pi install git:github.com/bbjson/pi-clickable-links     # from GitHub
       ./install.sh --link-extension                            # from this checkout
  2. Restart pi (or run /reload) so the extension and the hyperlink
     setting are picked up.
  3. Click a path in a transcript, or use /open <path or URL>.

Verify the handler without clicking:
  PI_OPEN_DRY=1 "$HANDLER" 'pi-open://open?p=$HOME/Desktop/README.md'

EOF
