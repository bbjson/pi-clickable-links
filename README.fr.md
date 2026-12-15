# pi-clickable-links

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · **Français** · [Deutsch](README.de.md) · [Русский](README.ru.md)

Chemins de **fichiers**, **URLs** et **chemins d'image** cliquables dans les transcriptions de [pi](https://pi.dev) (Linux, macOS, Windows).

- **Chemin** → s'ouvre avec l'application adaptée au type (plus de 200 formats).
- **URL** → s'ouvre dans le navigateur par défaut.
- **Chemin d'image** → la transcription n'affiche que le chemin cliquable ; un clic ouvre une fenêtre native montrant la vraie image (clic/Échap ferme, Ctrl+C ou clic droit copie).
- **Dossier** → gestionnaire de fichiers (Nautilus sous Linux, Finder sous macOS, Explorateur sous Windows).

La transcription n'affiche que le texte du chemin ; rien n'est dessiné en ligne. Aucune donnée n'est envoyée ; le contexte du modèle reste inchangé.

## Nouveau dans v1.7.0

- **Saut à la ligne** : `chemin/fichier.ts:42`, `:42:7` et `#L42C7` ouvrent VS Code sur cette ligne (`code --goto`).
- **Chemins relatifs** (`src/main.ts`, `./README.md`) résolus par rapport au cwd de pi ; les liens Markdown locaux (`[doc](/abs/chemin)`, `[doc](file:///abs/chemin)`) et URLs `file://` deviennent cliquables.
- **Popup d'image** : molette ou `+`/`-` zoome autour du curseur, glisser déplace, `0`/`f` ajuste, `1` = 100 % ; animations GIF/WebP ; `←`/`→` change d'image dans le dossier, `BackSpace`/`u` ouvre l'image récente précédente ; `Ctrl+C`/clic droit copie l'image, `Ctrl+Shift+C`/`p` le chemin, `e`/`Ctrl+O` ouvre en externe, `r`/`Ctrl+E` révèle dans le gestionnaire.
- **Détection intelligente** : fichiers sans extension via shebang/texte, extensions inconnues via octets magiques (PDF/PNG/ZIP/…) ; `.ts` distingue TypeScript d'une vidéo MPEG-TS.
- **Nouvelles commandes** : `/reveal <chemin>`, `/open-with <app> <chemin>`, `/copypath <chemin>`, `/copyfile <chemin>`, `/copypaths <chemin>…` ; `/open` avec autocomplétion des chemins.
- **Configuration** : `~/.pi/agent/pi-clickable-links.json` (`openers`, `categories`, `unknown`) ; Windows : `install.ps1` ; CI dans `.github/workflows/ci.yml`.

## Installation

```bash
pi install npm:pi-clickable-links
# ou :
pi install git:github.com/bbjson/pi-clickable-links
```

Lors de la première session, l'extension installe/met à jour le gestionnaire et enregistre `pi-open://` automatiquement (Linux : `xdg-mime` ; macOS : `~/Applications/PiOpen.app` ; Windows : `HKCU\Software\Classes\pi-open`). Python 3 est requis ; Pillow + tkinter sont optionnels pour la fenêtre d'image, ainsi que `mpv`/`vlc`, `evince`, `file-roller`, `code`, `gedit`, etc.

## Actions selon le type de fichier

| Type | Exemples | Ouvre avec |
|---|---|---|
| Dossier | — | gestionnaire de fichiers |
| Image (raster) | png jpg gif webp bmp tif avif heic psd tga raw … | fenêtre native (sinon visionneuse système) |
| Vectoriel | svg svgz | `eog` → `display` → défaut |
| Vidéo/audio | mp4 mkv avi webm mp3 flac wav m4a m3u … | `mpv` → `vlc` → défaut |
| PDF/documents | pdf djvu ps eps xps ai | `evince` → défaut |
| Livres numériques | epub mobi azw3 fb2 cbz cbr | `ebook-viewer` → `calibre` → `foliate` → défaut |
| Archives | zip tar gz 7z rar iso deb rpm apk … | `file-roller` → défaut |
| Polices | ttf otf ttc woff woff2 | `gnome-font-viewer` → `fontforge` → défaut |
| 3D/CAO | blend obj stl glb fbx step; dwg dxf | `blender`/`meshlab`; `librecad`/`qcad`/`freecad` → défaut |
| Bases de données | db sqlite sqlite3 | `sqlitebrowser` → défaut |
| Texte | txt log md rst srt ics vcf | `gedit` → `gnome-text-editor` → défaut |
| Code/config | py ts js go rs java c cpp sh json yaml toml Dockerfile Makefile .env … | `code` → `gedit` → défaut |
| HTML/Office | html xhtml; doc docx xls xlsx ppt pptx odt csv vsd | application par défaut (navigateur/WPS) |
| Inconnu | — | MIME texte → éditeur, sinon défaut → gestionnaire |

Les noms connus sans extension (`Dockerfile`, `Makefile`, `CMakeLists.txt`, `README`, `LICENSE`, `.gitignore`, `.env`, `.bashrc`, …) sont reconnus aussi. `.ts` est traité comme du TypeScript ; les scripts s'ouvrent seulement dans l'éditeur, jamais exécutés.

## Commandes

```
/open /chemin/ou/url
/copyimg [chemin-image]     # copie l'image dans le presse-papiers
```

Presse-papiers : `xclip`/`wl-copy` (Linux), `pbcopy`/`osascript` (macOS), PowerShell (Windows).

## Environnement

| Variable | Effet |
|---|---|
| `PI_OPEN_DRY=1` | le gestionnaire affiche seulement ce qu'il ferait |
| `PI_OPEN_BIN` | chemin du gestionnaire s'il n'est pas à l'emplacement par défaut |

## Tests

```bash
npm test   # 193 assertions : linkify, setup, images, openers, platforms
```

## Licence

MIT — voir [LICENSE](LICENSE). Documentation complète en anglais : [README.md](README.md).
