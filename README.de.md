# pi-clickable-links

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · **Deutsch** · [Русский](README.ru.md)

Klickbare **Dateipfade**, **URLs** und **Bildpfade** in [pi](https://pi.dev)-Transkripten (Linux, macOS, Windows).

- **Pfad** → wird je nach Dateityp mit dem passenden Programm geöffnet (200+ Formate).
- **URL** → öffnet im Standardbrowser.
- **Bildpfad** → im Transkript steht nur der klickbare Pfad; ein Klick öffnet ein natives Popup-Fenster mit dem echten Bild (Klick/Esc schließt, Strg+C oder Rechtsklick kopiert es).
- **Ordner** → Dateimanager (Linux: Nautilus, macOS: Finder, Windows: Explorer).

Das Transkript selbst zeigt nur Pfadtext; nichts wird inline gezeichnet. Nichts wird hochgeladen; der Modellkontext bleibt unverändert.

## Neu in v1.7.0

- **Zeilensprung**: `pfad/datei.ts:42`, `:42:7` und `#L42C7` öffnen VS Code direkt in der Zeile (`code --goto`).
- **Relative Pfade** (`src/main.ts`, `./README.md`) werden relativ zu pi's cwd aufgelöst; lokale Markdown-Links (`[doc](/abs/pfad)`, `[doc](file:///abs/pfad)`) und `file://`-URLs werden ebenfalls klickbar gemacht.
- **Bild-Popup**: Mausrad oder `+`/`-` zoomt um den Cursor, Ziehen verschiebt, `0`/`f` passt an, `1` = 100 %; GIF/WebP-Animationen laufen; `←`/`→` wechselt Bilder im Ordner, `BackSpace`/`u` öffnet das vorherige Bild aus dem Verlauf; `Ctrl+C`/Rechtsklick kopiert das Bild, `Ctrl+Shift+C`/`p` den Pfad, `e`/`Ctrl+O` öffnet extern, `r`/`Ctrl+E` zeigt im Dateimanager.
- **Intelligente Erkennung**: Dateien ohne Endung per Shebang/Text, unbekannte Endungen per Magic Bytes (PDF/PNG/ZIP/…); `.ts` unterscheidet TypeScript von MPEG-TS-Video.
- **Neue Befehle**: `/reveal <pfad>`, `/open-with <app> <pfad>`, `/copypath <pfad>`, `/copyfile <pfad>`, `/copypaths <pfad>…`; `/open` hat Pfadvervollständigung.
- **Konfiguration**: `~/.pi/agent/pi-clickable-links.json` mit `openers`, `categories`, `unknown`; Windows: `install.ps1`; CI unter `.github/workflows/ci.yml`.

## Installation

```bash
pi install npm:pi-clickable-links
# oder:
pi install git:github.com/bbjson/pi-clickable-links
```

Beim ersten Start installiert/aktualisiert die Erweiterung den Handler und registriert das Schema `pi-open://` automatisch (Linux: `xdg-mime`; macOS: `~/Applications/PiOpen.app`; Windows: `HKCU\Software\Classes\pi-open`). Benötigt wird Python 3; optional Pillow + tkinter für das Bild-Popup, `mpv`/`vlc`, `evince`, `file-roller`, `code`, `gedit` usw.

## Klickverhalten nach Dateityp

| Typ | Beispiele | Programm |
|---|---|---|
| Ordner | — | Dateimanager |
| Bilder (Raster) | png jpg gif webp bmp tif avif heic psd tga raw … | natives Popup (sonst System-Bildbetrachter) |
| Vektor | svg svgz | `eog` → `display` → Standard |
| Video/Audio | mp4 mkv avi webm mp3 flac wav m4a m3u … | `mpv` → `vlc` → Standard |
| PDF/Dokumente | pdf djvu ps eps xps ai | `evince` → Standard |
| E-Books | epub mobi azw3 fb2 cbz cbr | `ebook-viewer` → `calibre` → `foliate` → Standard |
| Archive | zip tar gz 7z rar iso deb rpm apk … | `file-roller` → Standard |
| Schriftarten | ttf otf ttc woff woff2 | `gnome-font-viewer` → `fontforge` → Standard |
| 3D/CAD | blend obj stl glb fbx step; dwg dxf | `blender`/`meshlab`; `librecad`/`qcad`/`freecad` → Standard |
| Datenbanken | db sqlite sqlite3 | `sqlitebrowser` → Standard |
| Text | txt log md rst srt ics vcf | `gedit` → `gnome-text-editor` → Standard |
| Code/Konfiguration | py ts js go rs java c cpp sh json yaml toml Dockerfile Makefile .env … | `code` → `gedit` → Standard |
| HTML/Office | html xhtml; doc docx xls xlsx ppt pptx odt csv vsd | Standardprogramm (Browser/WPS) |
| Unbekannt | — | Text-MIME → Editor, sonst Standardprogramm → Dateimanager |

Bekannte Dateinamen ohne Endung (`Dockerfile`, `Makefile`, `CMakeLists.txt`, `README`, `LICENSE`, `.gitignore`, `.env`, `.bashrc`, …) werden ebenfalls erkannt. `.ts` gilt als TypeScript-Quellcode; Skripte werden nur im Editor geöffnet, nie ausgeführt.

## Befehle

```
/open /pfad/oder/url
/copyimg [bildpfad]     # Bild in die Zwischenablage kopieren
```

Zwischenablage: `xclip`/`wl-copy` (Linux), `pbcopy`/`osascript` (macOS), PowerShell (Windows).

## Umgebung

| Variable | Wirkung |
|---|---|
| `PI_OPEN_DRY=1` | Handler gibt nur aus, was er ausführen würde |
| `PI_OPEN_BIN` | Pfad zum Handler, falls nicht Standard |

## Tests

```bash
npm test   # 193 Zusicherungen: linkify, setup, images, openers, platforms
```

## Lizenz

MIT — siehe [LICENSE](LICENSE). Vollständige englische Dokumentation: [README.md](README.md).
