# pi-clickable-links

**English** · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md)

Clickable **file paths**, **URLs** and **image paths** in [pi](https://pi.dev) transcripts.

- **Path** → opens with the right app for its type (200+ formats); `:42[:col]` / `#L42C3`
  jumps to that line in VS Code (`code --goto`).
- **Relative paths** (`src/main.ts`, `./README.md`) resolve against pi's cwd; existing
  local Markdown links (`[doc](/abs/path)`, `[doc](file:///abs/path)`) and `file://` URLs
  are rewritten to clickable links too.
- **URL** → opens in your default browser.
- **Image path** → the transcript stays path-only; a click opens a native popup with
  the real image: zoom/pan, GIF/WebP animation, prev/next image, recent history,
  `Ctrl+C` copy image, `Ctrl+Shift+C`/`p` copy path, `e` open externally, `r` reveal.
- **Smart detection** for no-extension files (shebang → editor, text → editor) and
  unknown extensions (PDF/PNG/ZIP magic bytes → matching opener; `.ts` is distinguished
  from MPEG-TS video by content).

Nothing is sent anywhere; the extension only rewrites Markdown for display, so the
session and the model context stay untouched.

```
see /home/you/projects/api/src/server.ts:42   ← click: opens VS Code at line 42
docs: https://example.com/guide               ← click: default browser
shots/banner.png                              ← click: native image popup (relative path)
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

On Windows you can also run `./install.ps1` (PowerShell) instead of the extension's
automatic setup. GitHub Actions runs the test suite on Linux and smoke tests on
macOS and Windows (`.github/workflows/ci.yml`).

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
/open /home/you/projects/api/src/server.ts:42   # type-aware open (Tab completes paths)
/open https://example.com/guide
/open ~/Downloads
/reveal sub/folder                              # reveal in file manager only
/open-with "code --reuse-window" src/app.ts     # explicit app (placeholders: {path} {line} {col})
/copypath src/app.ts                            # copy absolute path
/copyfile README.md                             # copy file content
/copypaths "src/app.ts" "README.md"             # copy multiple paths (one per line)
/copyimg                                        # copy the last image path seen
/copyimg /home/you/Desktop/shot.png
```

## Image popup

The transcript shows only the clickable path text — nothing is drawn inline. Clicking
an existing image path opens a native popup window:

- The real image opens in a native window (fit to `1400×900` max; upscaling allowed with
  zoom). Mouse wheel or `+`/`-` zooms around the pointer; drag to pan; `0`/`f` fit,
  `1` = 100%; click without dragging, `Return`, `q` or `Esc` closes.
- Animated GIF/WebP play automatically (`▶` in the title while animated).
- `Left`/`Right` navigate images in the same folder; `BackSpace`/`u` opens the previous
  recent image (`~/.cache/pi-clickable-links/recent-images.txt`, last 100).
- `Ctrl+C` or right-click copies the image; `Ctrl+Shift+C` or `p` copies the path;
  `e`/`Ctrl+O` opens with the system default app; `r`/`Ctrl+E` reveals it in the file
  manager. Non-PNG formats are converted with Pillow for clipboard copy.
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

`.ts` defaults to TypeScript source, but files that look like an MPEG transport
stream (sync bytes 0x47 + binary) go to the media player. Shell scripts and other
code are opened in the editor, never executed. Extensionless files are sniffed:
shebang/text → editor; unknown extensions fall back to magic-byte detection
(PDF, PNG/JPEG/GIF/WebP/BMP/TIFF, ZIP/7z/RAR/gzip/xz/zstd → matching opener; ELF/MZ
binaries → revealed in the file manager, not executed).

## What gets linked

| Input in a transcript | Result |
|---|---|
| `/home/you/app/main.py` | clickable → opens in VS Code (`code`), fallback editor |
| `~/Downloads` | clickable → file manager opens `~/Downloads` |
| `/home/you/app/main.py:42` | clickable → `code --goto …:42:1`; `:42:7` and `#L42C7` supported |
| `/home/you/My Documents/foo (1).md` | clickable (spaces and parentheses handled) → VS Code |
| `src/app.ts` (relative) | clickable if it exists under pi's cwd → `code` |
| `file:///home/you/file.txt` | clickable → local opener |
| `[docs](/home/you/file.md)` / `[f](file:///home/you/f.md)` | rewritten to pi-open (label kept) |
| `![alt](/home/you/shot.png)` (local image markdown) | rewritten to a clickable image link |
| `https://example.com` | clickable by pi itself, pointing at the URL |
| `` `cat /home/you/file` `` / fenced code | **left as code**, not linked |
| `` `/home/you/shot.png` `` (code span is exactly an image path) | **linked** → image popup |
| `/home/you/does-not-exist.txt` | not linked, stays plain text |

## Configuration

Custom openers (optional JSON at `~/.pi/agent/pi-clickable-links.json`, overriding
`~/.config/pi-clickable-links/config.json` / `%APPDATA%\pi-clickable-links\config.json`):

```json
{
  "openers": {
    ".csv": "libreoffice --calc",
    ".png": "eog",
    ".myext": "myapp --flag {path} {line}:{col}"
  },
  "categories": {
    "video": "vlc",
    "archive": "myarchive"
  },
  "unknown": "reveal"
}
```

- `openers` keys can be extensions (`.csv`) or full filenames (`Dockerfile`).
- `categories` keys: `image vector video audio document ebook archive font model cad database office html plain code`.
- Values: a command line with optional `{path}` / `{line}` / `{col}` placeholders, or the
  special values `popup`, `default`, `reveal`. A missing custom app logs a warning and
  falls back to the built-in chain.
- `unknown` applies to files whose type is not recognized (`reveal`/`default`/command).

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

- `test/linkify.mjs` — Markdown transformer (absolute/relative paths, local links, `file://`, line suffixes, CJK, parentheses)
- `test/setup.mjs` — self-install path, in a throwaway `$HOME`
- `test/images.mjs` — image path scanning, path-only transcript behaviour, `/copyimg` and popup dispatch
- `test/openers.mjs` — dispatch chains, line jump, config openers, smart detection, extra URI actions (fake binaries, dry-run)
- `test/platforms.mjs` — Windows/macOS paths, handler paths/installer, mac bundle version, per-platform dispatch
- `test/commands.mjs` — extension slash commands, URI generation, path completion

Total: 193 assertions.

## Uninstall

```bash
./uninstall.sh
pi remove git:github.com/bbjson/pi-clickable-links
# optionally revert terminal.hyperlinks in ~/.pi/agent/settings.json
```

## License

MIT — see [LICENSE](LICENSE).
