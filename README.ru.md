# pi-clickable-links

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Русский**

Кликабельные **пути к файлам**, **URL** и **пути к изображениям** в транскриптах [pi](https://pi.dev) (Linux, macOS, Windows).

- **Путь** → открывается подходящей программой по типу файла (200+ форматов).
- **URL** → открывается в браузере по умолчанию.
- **Путь к изображению** → в транскрипте отображается только кликабельный путь; по клику открывается нативное окно с настоящим изображением (клик/Esc закрывает, Ctrl+C или правая кнопка копирует).
- **Папка** → файловый менеджер (Nautilus в Linux, Finder в macOS, Проводник в Windows).

В транскрипте не рисуются изображения; ничего не отправляется наружу, контекст модели не изменяется.

## Новое в v1.7.0

- **Переход к строке**: `path/file.ts:42`, `:42:7` и `#L42C7` открывают VS Code на нужной строке/столбце (`code --goto`).
- **Относительные пути** (`src/main.ts`, `./README.md`) разрешаются относительно cwd pi; локальные Markdown-ссылки (`[doc](/abs/path)`, `[doc](file:///abs/path)`) и `file://` URL тоже становятся кликабельными.
- **Окно изображения**: колесо или `+`/`-` — масштаб вокруг курсора, перетаскивание — панорама, `0`/`f` — вписать, `1` — 100%; анимация GIF/WebP; `←`/`→` — соседние изображения папки; `BackSpace`/`u` — предыдущее из истории; `Ctrl+C`/правая кнопка — копировать изображение, `Ctrl+Shift+C`/`p` — путь, `e`/`Ctrl+O` — внешняя программа, `r`/`Ctrl+E` — показать в файловом менеджере.
- **Умное определение**: файлы без расширения — по shebang/тексту, неизвестные расширения — по magic-байтам (PDF/PNG/ZIP/…); `.ts` различает TypeScript и MPEG-TS видео.
- **Новые команды**: `/reveal <path>`, `/open-with <app> <path>`, `/copypath <path>`, `/copyfile <path>`, `/copypaths <path>…`; `/open` с автодополнением путей.
- **Конфигурация**: `~/.pi/agent/pi-clickable-links.json` (`openers`, `categories`, `unknown`); Windows: `install.ps1`; CI в `.github/workflows/ci.yml`.

## Установка

```bash
pi install npm:pi-clickable-links
# или:
pi install git:github.com/bbjson/pi-clickable-links
```

При первом запуске расширение само устанавливает/обновляет обработчик и регистрирует схему `pi-open://` (Linux: `xdg-mime`; macOS: `~/Applications/PiOpen.app`; Windows: `HKCU\Software\Classes\pi-open`). Нужен Python 3; Pillow + tkinter для окна изображения, а также `mpv`/`vlc`, `evince`, `file-roller`, `code`, `gedit` и т.п. — опционально.

## Открытие по типам файлов

| Тип | Примеры | Чем открывается |
|---|---|---|
| Папка | — | файловый менеджер |
| Растровые изображения | png jpg gif webp bmp tif avif heic psd tga raw … | нативное окно (иначе системный просмотрщик) |
| Векторные | svg svgz | `eog` → `display` → по умолчанию |
| Видео/аудио | mp4 mkv avi webm mp3 flac wav m4a m3u … | `mpv` → `vlc` → по умолчанию |
| PDF/документы | pdf djvu ps eps xps ai | `evince` → по умолчанию |
| Электронные книги | epub mobi azw3 fb2 cbz cbr | `ebook-viewer` → `calibre` → `foliate` → по умолчанию |
| Архивы | zip tar gz 7z rar iso deb rpm apk … | `file-roller` → по умолчанию |
| Шрифты | ttf otf ttc woff woff2 | `gnome-font-viewer` → `fontforge` → по умолчанию |
| 3D/CAD | blend obj stl glb fbx step; dwg dxf | `blender`/`meshlab`; `librecad`/`qcad`/`freecad` → по умолчанию |
| Базы данных | db sqlite sqlite3 | `sqlitebrowser` → по умолчанию |
| Текст | txt log md rst srt ics vcf | `gedit` → `gnome-text-editor` → по умолчанию |
| Код/конфиги | py ts js go rs java c cpp sh json yaml toml Dockerfile Makefile .env … | `code` → `gedit` → по умолчанию |
| HTML/Office | html xhtml; doc docx xls xlsx ppt pptx odt csv vsd | приложение по умолчанию (браузер/WPS) |
| Неизвестные | — | текстовый MIME → редактор, иначе по умолчанию → файловый менеджер |

Известные имена без расширения (`Dockerfile`, `Makefile`, `CMakeLists.txt`, `README`, `LICENSE`, `.gitignore`, `.env`, `.bashrc`, …) тоже распознаются. `.ts` считается исходником TypeScript; скрипты открываются только в редакторе и не запускаются.

## Команды

```
/open /путь-или-url
/copyimg [путь-к-изображению]     # скопировать изображение в буфер обмена
```

Буфер обмена: `xclip`/`wl-copy` (Linux), `pbcopy`/`osascript` (macOS), PowerShell (Windows).

## Переменные окружения

| Переменная | Действие |
|---|---|
| `PI_OPEN_DRY=1` | только вывести, что будет выполнено |
| `PI_OPEN_BIN` | путь к обработчику вне стандартного места |

## Тесты

```bash
npm test   # 193 проверки: linkify, setup, images, openers, platforms
```

## Лицензия

MIT — см. [LICENSE](LICENSE). Полная англоязычная документация: [README.md](README.md).
