# pi-clickable-links

**English** · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md)

Clickable **file paths**, **URLs** and **image paths** in [pi](https://pi.dev) transcripts.

- **Path** → opens the containing folder in your file manager with the file selected
  (never guesses which application should open it).
- **URL** → opens in your default browser.
- **Image path** (`.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.bmp`, `.tif`, `.tiff`) →
  the transcript still shows only the path text; clicking it pops up a native window
  showing the real image (click / `Esc` closes, `Ctrl+C` or right-click copies it).

Nothing is sent anywhere; the extension only rewrites Markdown for display, so the
session and the model context stay untouched.

```
see /home/you/projects/api/src/server.ts:42   ← click: file manager at src/, server.ts selected
docs: https://example.com/guide               ← click: default browser
```

## Why an extension and a URI handler

A terminal can only "click" URLs that pi emits as [OSC 8](https://gist.github.com/egmontkob/eb114294efbcd5adb1944c9f3cb5feda)
hyperlinks, and the terminal hands those URIs to the desktop's default handler.
So there are two halves:

| Half | File | Job |
|---|---|---|
| pi extension | `src/open-links.ts` | rewrites `[text](url)` links into the transcript: local paths become `pi-open://open?p=…`, URLs stay `http(s)` |
| URI handler | `bin/pi-open` | receives the click, resolves the path, reveals it in the file manager (`nautilus --select`), or calls `xdg-open` for URLs |

## Requirements

- pi 1.7 or newer
- A terminal with OSC 8 hyperlink support (GNOME Terminal / VTE, kitty, foot,
  WezTerm, iTerm2, …)
- `python3` (the handler is a small stdlib-only script; required on all platforms)
- Optional, for the image popup: `tkinter` + Pillow (falls back to the OS image
  viewer when unavailable)
- Clipboard: `xclip`/`wl-copy` (Linux), built-in `pbcopy`/`osascript` (macOS),
  PowerShell (Windows)
- Optional media/document helpers: `mpv`/`vlc`, `evince`, `file-roller`, `code`,
  `gedit` (missing tools fall back to the OS default application)

### Platform support

| Platform | Handler | `pi-open://` registration | Paths detected |
|---|---|---|---|
| Linux | `~/.local/bin/pi-open` | `.desktop` + `xdg-mime` (`install.sh`) | `/abs`, `~/…` |
| macOS | `~/.local/bin/pi-open` | `~/Applications/PiOpen.app` + LaunchServices (`--install-protocol`) | `/abs`, `~/…` |
| Windows | `%LOCALAPPDATA%\pi-clickable-links\pi-open.py` | `HKCU\Software\Classes\pi-open` (`--install-protocol`) | `C:\…`, `C:/…`, `\\server\share\…`, `/abs`, `~/…` |

On macOS/Windows the extension installs the handler, finds Python (`python3`,
`python`, or `py -3`), and registers the protocol automatically on the first
session — no `install.sh` needed. Windows uses `pythonw.exe` for the image popup
so no console window appears.

## Install

### 1. The extension

```bash
# from GitHub
pi install git:github.com/bbjson/pi-clickable-links

# or from npm
pi install npm:pi-clickable-links

# or from a local checkout
git clone https://github.com/bbjson/pi-clickable-links
cd pi-clickable-links
./install.sh --link-extension
```

### 2. The URI handler

On the first session after installing, the extension installs/updates the handler
and registers the `pi-open://` scheme itself on **Linux, macOS, and Windows** and
tells you in the status area — no manual step needed.
On Linux you can also run the installer up front (or redo it after moving files):

```bash
./install.sh
```

It will:

1. copy `bin/pi-open` to `~/.local/bin/pi-open`
2. Linux: write `~/.local/share/applications/pi-open.desktop` and register the
   `pi-open://` scheme with `xdg-mime`; macOS: create `~/Applications/PiOpen.app`
   and register it with LaunchServices
3. set `terminal.hyperlinks: true` in `~/.pi/agent/settings.json` (a timestamped
   backup is written first; skip with `--no-settings`)

Manual protocol registration on macOS/Windows (after copying the handler):

```bash
python3 ~/.local/bin/pi-open --install-protocol          # macOS
python "%LOCALAPPDATA%\pi-clickable-links\pi-open.py" --install-protocol  # Windows
```

Doing the same steps by hand is fine too:

```bash
install -m 0755 bin/pi-open ~/.local/bin/pi-open
sed "s|@PI_OPEN_BIN@|$HOME/.local/bin/pi-open|" share/pi-open.desktop.in \
  > ~/.local/share/applications/pi-open.desktop
update-desktop-database ~/.local/share/applications
xdg-mime default pi-open.desktop x-scheme-handler/pi-open
```

### 3. Restart pi

Extensions and settings are read at startup. Run `/reload` or restart pi.

> ### Why `terminal.hyperlinks: true` is required
> pi decides whether it may emit OSC 8 links from `TERM_PROGRAM`. GNOME Terminal
> (VTE) does not set that variable, so pi disables hyperlinks by default and the
> transcript contains no links at all — even for plain `https://` URLs. Forcing
> the setting on fixes both. If your terminal sets `TERM_PROGRAM` (kitty, WezTerm,
> iTerm2, …), the setting is redundant but harmless.

## Usage

Click any path or URL in the transcript.

Also available from the keyboard, which works even without OSC 8 support:

```
/open /home/you/projects/api/src/server.ts
/open https://example.com/guide
/open ~/Downloads
/copyimg                          # copy the last image path seen to the clipboard
/copyimg /home/you/Desktop/shot.png
```

## Image popup

The transcript shows only the clickable path text — nothing is drawn inline. Clicking
an existing image path opens a native popup window:

- The real image is shown at pixel-accurate size (downscaled to fit at most
  `1400×900` when larger).
- Left-click, `Return`, `q` or `Esc` closes it.
- `Ctrl+C` (or right-click) copies the image itself to the clipboard; non-PNG images
  are converted with Pillow. `xclip` is used on X11 and `wl-copy` on Wayland.
- The popup is centered near the mouse pointer; no terminal image protocol is needed.
- `/copyimg [path]` also copies from the keyboard without opening a window.

## Click actions by file type

`bin/pi-open` dispatches by extension, falling back down each chain when a tool is
not installed (an existing `~/.local/bin/<tool>` is also found):

| Type | Examples | Opens with |
|---|---|---|
| Directory | — | file manager (`nautilus`, else `xdg-open`) |
| Image (raster) | png jpg jpeg gif webp bmp tif tiff ico avif heic heif jxl jp2 psd xcf tga pcx ppm pgm dds hdr exr icns camera raw (cr2 cr3 nef arw dng orf raf rw2 pef srw) | native popup viewer (falls back to the system image viewer if Pillow cannot decode it) |
| Image (vector) | svg svgz | `eog` → `display` → `xdg-open` |
| Video / audio | mp4 mkv avi mov webm flv wmv m2ts mts vob mxf asf rmvb; mp3 flac wav ogg opus m4a aac ac3 dts wma ape wv dsf dff m3u m3u8 … | `mpv --force-window=yes` → `vlc` → `xdg-open` |
| PDF / document | pdf djvu djv ps eps xps oxps ai | `evince` → `xdg-open` |
| eBooks | epub mobi azw azw3 fb2 lit cbz cbr cb7 cbt | `ebook-viewer` → `calibre` → `foliate` → `okular` → `zathura` → default |
| Archive / package | zip tar gz tgz bz2 xz 7z rar zst lz4 lzma lzo br cpio rpm deb apk jar war whl iso img cab arj sit | `file-roller` → `xdg-open` |
| Fonts | ttf otf ttc otc woff woff2 eot pfb pfm bdf pcf | `gnome-font-viewer` → `fontforge` → default |
| 3D / CAD | blend obj stl ply fbx gltf glb dae 3ds 3mf usd usdz step stp iges x3d; dwg dxf | `blender` → `meshlab` → `prusaslicer` → `cura`; CAD: `librecad` → `qcad` → `freecad` → default |
| Databases | db sqlite sqlite3 db3 | `sqlitebrowser` → `dbbrowser` → default |
| Plain text | txt text log nfo rst srt ass ssa sub smi vtt sbv lrc out err ics vcf eml | `gedit` → `gnome-text-editor` → `code` → `xdg-open` |
| Code / config / Markdown | md mdx json jsonc yaml toml ini conf env py pyi ts tsx js jsx go rs java kt c cpp h hpp cs php rb swift dart lua r jl zig sol move sh bash zsh ps1 bat vim el lisp clj hs ml elm pas asm f90 v sv vhdl sql graphql proto tf hcl dockerfile css scss vue svelte astro glsl wgsl pem crt diff patch … | `code` → `gedit` → `gnome-text-editor` → `xdg-open` |
| Known filename (no extension) | Dockerfile Makefile CMakeLists.txt README LICENSE .gitignore .env .npmrc .bashrc .zshrc .vimrc … | `code` for configs/build files, `gedit` for README/LICENSE-style docs |
| HTML | html htm xhtml xht shtml mhtml webarchive | `xdg-open` (default browser) |
| Office / spreadsheet | doc docx docm dot xls xlsx xlsm xlt ppt pptx pptm pot pps odt ods odp odg odf rtf wps et wpp csv tsv vsd vsdx pub one mpp pages numbers key ofd dps | `xdg-open` (WPS on this machine) |
| Everything else | — | text MIME → editor; otherwise `xdg-open`, else file manager reveal |

`.ts` is treated as TypeScript source (not an MPEG transport stream). Shell scripts
and other code are opened in the editor, never executed.

## What gets linked

| Input in a transcript | Result |
|---|---|
| `/home/you/app/main.py` | clickable → opens in VS Code (`code`), fallback editor |
| `~/Downloads` | clickable → file manager opens `~/Downloads` |
| `/home/you/app/main.py:42` | clickable, `:42` kept in the label |
| `/home/you/My Documents/notes.md` | clickable (spaces handled) → VS Code |
| `/home/you/视频/第八集.mp4` | clickable (non-ASCII percent-encoded) → mpv |
| `https://example.com` | clickable by pi itself, pointing at the URL |
| `` `cat /home/you/file` `` / fenced code | **left as code**, not linked |
| `` `/home/you/shot.png` `` (code span is exactly an image path) | **linked** → image popup |
| `[docs](/home/you/file.md)` (already a link) | **left alone** |
| `/home/you/does-not-exist.txt` | not linked, stays plain text |
| `src/app.ts` (relative) | not linked — a relative path cannot be resolved at click time |

## Configuration

| Variable | Effect |
|---|---|
| `PI_OPEN_DRY=1` | make the handler print what it would run instead of opening anything |
| `PI_OPEN_BIN` | path to the handler, if you did not install it under `~/.local/bin` |

The file manager is chosen at the top of `bin/pi-open` (`nautilus` is used when
present, otherwise `xdg-open`). Change `FM` there for Thunar, Nemo, Dolphin, …

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| No link styling at all, not even on `https://` URLs | `terminal.hyperlinks` is off: rerun `./install.sh`, restart pi |
| Link is styled but clicking does nothing | the terminal cannot open the scheme: check `xdg-mime query default x-scheme-handler/pi-open` |
| Clicking opens a text editor instead of the folder | pi rendered its own `file://` link (tool output paths), which bypasses this handler; click the path in the assistant text instead |
| Nothing happens on paths with spaces | the path must exist at render time — the extension only links existing absolute paths |
| `pi-open: command not found` | run `./install.sh` (step 2) |
| Fullscreen mode swallows clicks | hold `Ctrl+Shift` while clicking to use the terminal's native link handling |

Run the handler directly to debug:

```bash
PI_OPEN_DRY=1 ~/.local/bin/pi-open 'pi-open://open?p=/home/you/Desktop'
```

## Tests

```bash
npm test          # node >= 22: TypeScript is stripped natively
```

- `test/linkify.mjs` — Markdown transformer (paths, code fences, spaces, CJK, `:line` suffixes)
- `test/setup.mjs` — self-install path, in a throwaway `$HOME`
- `test/images.mjs` — image path scanning, path-only transcript behaviour, `/copyimg` and popup dispatch
- `test/openers.mjs` — per-extension dispatch chains in `bin/pi-open` (fake binaries, dry-run)
- `test/platforms.mjs` — Windows/macOS paths, handler paths/installer, mac bundle, per-platform dispatch

## Uninstall

```bash
./uninstall.sh
pi remove git:github.com/bbjson/pi-clickable-links
# optionally revert terminal.hyperlinks in ~/.pi/agent/settings.json
```

## License

MIT — see [LICENSE](LICENSE).
