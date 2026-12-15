# pi-clickable-links

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · **Español** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md)

Rutas de **archivos**, **URLs** y **rutas de imagen** clicables en las transcripciones de [pi](https://pi.dev) (Linux, macOS y Windows).

- **Ruta** → se abre con la aplicación adecuada según el tipo (más de 200 formatos).
- **URL** → se abre en el navegador predeterminado.
- **Ruta de imagen** → la transcripción solo muestra la ruta clicable; al hacer clic se abre una ventana nativa con la imagen real (clic/Esc cierra, Ctrl+C o clic derecho la copia).
- **Carpeta** → gestor de archivos (Nautilus en Linux, Finder en macOS, Explorador en Windows).

La transcripción solo muestra texto de ruta; no se dibuja nada en línea. No se envía nada; el contexto del modelo no cambia.

## Novedades en v1.7.0

- **Salto a línea**: `ruta/archivo.ts:42`, `:42:7` y `#L42C7` abren VS Code en esa línea (`code --goto`).
- **Rutas relativas** (`src/main.ts`, `./README.md`) se resuelven contra el cwd de pi; los enlaces Markdown locales (`[doc](/abs/ruta)`, `[doc](file:///abs/ruta)`) y URLs `file://` también se vuelven clicables.
- **Popup de imagen**: rueda o `+`/`-` zoom alrededor del cursor, arrastrar desplaza, `0`/`f` ajusta, `1` = 100 %; animaciones GIF/WebP; `←`/`→` cambia de imagen en la carpeta, `BackSpace`/`u` abre la imagen reciente anterior; `Ctrl+C`/clic derecho copia la imagen, `Ctrl+Shift+C`/`p` la ruta, `e`/`Ctrl+O` abre externo, `r`/`Ctrl+E` revela en el gestor.
- **Detección inteligente**: archivos sin extensión por shebang/texto, extensiones desconocidas por bytes mágicos (PDF/PNG/ZIP/…); `.ts` distingue TypeScript de vídeo MPEG-TS.
- **Nuevos comandos**: `/reveal <ruta>`, `/open-with <app> <ruta>`, `/copypath <ruta>`, `/copyfile <ruta>`, `/copypaths <ruta>…`; `/open` con autocompletado de rutas.
- **Configuración**: `~/.pi/agent/pi-clickable-links.json` (`openers`, `categories`, `unknown`); Windows: `install.ps1`; CI en `.github/workflows/ci.yml`.

## Instalación

```bash
pi install npm:pi-clickable-links
# o:
pi install git:github.com/bbjson/pi-clickable-links
```

En la primera sesión la extensión instala/actualiza el manejador y registra `pi-open://` automáticamente (Linux: `xdg-mime`; macOS: `~/Applications/PiOpen.app`; Windows: `HKCU\Software\Classes\pi-open`). Requiere Python 3; opcionalmente Pillow + tkinter para la ventana de imagen, `mpv`/`vlc`, `evince`, `file-roller`, `code`, `gedit`, etc.

## Acciones por tipo de archivo

| Tipo | Ejemplos | Abre con |
|---|---|---|
| Carpeta | — | gestor de archivos |
| Imagen (raster) | png jpg gif webp bmp tif avif heic psd tga raw … | ventana nativa (si no, visor del sistema) |
| Vectorial | svg svgz | `eog` → `display` → predeterminado |
| Vídeo/audio | mp4 mkv avi webm mp3 flac wav m4a m3u … | `mpv` → `vlc` → predeterminado |
| PDF/documentos | pdf djvu ps eps xps ai | `evince` → predeterminado |
| Libros electrónicos | epub mobi azw3 fb2 cbz cbr | `ebook-viewer` → `calibre` → `foliate` → predeterminado |
| Archivos comprimidos | zip tar gz 7z rar iso deb rpm apk … | `file-roller` → predeterminado |
| Fuentes | ttf otf ttc woff woff2 | `gnome-font-viewer` → `fontforge` → predeterminado |
| 3D/CAD | blend obj stl glb fbx step; dwg dxf | `blender`/`meshlab`; `librecad`/`qcad`/`freecad` → predeterminado |
| Bases de datos | db sqlite sqlite3 | `sqlitebrowser` → predeterminado |
| Texto | txt log md rst srt ics vcf | `gedit` → `gnome-text-editor` → predeterminado |
| Código/config | py ts js go rs java c cpp sh json yaml toml Dockerfile Makefile .env … | `code` → `gedit` → predeterminado |
| HTML/Office | html xhtml; doc docx xls xlsx ppt pptx odt csv vsd | aplicación predeterminada (navegador/WPS) |
| Desconocido | — | MIME de texto → editor; si no, predeterminado → gestor |

También se reconocen nombres conocidos sin extensión (`Dockerfile`, `Makefile`, `CMakeLists.txt`, `README`, `LICENSE`, `.gitignore`, `.env`, `.bashrc`, …). `.ts` se trata como TypeScript; los scripts solo se abren en el editor, nunca se ejecutan.

## Comandos

```
/open /ruta/o/url
/copyimg [ruta-de-imagen]     # copia la imagen al portapapeles
```

Portapapeles: `xclip`/`wl-copy` (Linux), `pbcopy`/`osascript` (macOS), PowerShell (Windows).

## Entorno

| Variable | Efecto |
|---|---|
| `PI_OPEN_DRY=1` | el manejador solo imprime lo que haría |
| `PI_OPEN_BIN` | ruta del manejador si no está en la ubicación estándar |

## Pruebas

```bash
npm test   # 193 aserciones: linkify, setup, images, openers, platforms
```

## Licencia

MIT — ver [LICENSE](LICENSE). Documentación completa en inglés: [README.md](README.md).
