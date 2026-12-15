# pi-clickable-links

[English](README.md) · [简体中文](README.zh-CN.md) · **繁體中文** · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md)

讓 [pi](https://pi.dev) 會話裡的**檔案路徑**、**網址**和**圖片路徑**可直接使用（Linux / macOS / Windows）。

- **路徑** → 依檔案類型用對應程式開啟（200+ 種格式）。
- **網址** → 用預設瀏覽器開啟。
- **圖片路徑** → 終端只顯示可點擊的路徑文字，點擊後彈出原生視窗顯示真實原圖（點擊／Esc 關閉，Ctrl+C 或右鍵複製）。
- **資料夾** → 檔案管理員（Linux 用 Nautilus、macOS 用 Finder、Windows 用檔案總管）。

終端不再內嵌畫圖；不會上傳任何內容，也不影響模型上下文。

## v1.7.0 新功能

- **跳到行/列**：`path/file.ts:42`、`:42:7`、`#L42C7` 會用 VS Code 直接打開該位置（`code --goto`）。
- **相對路徑**（`src/main.ts`、`./README.md`）按 pi 的 cwd 解析；已有的本地 Markdown 連結（`[doc](/abs/path)`、`[doc](file:///abs/path)`）和 `file://` URL 也會變成可點連結。
- **圖片彈窗**：滾輪或 `+`/`-` 以游標為中心縮放、拖曳平移、`0`/`f` 適應視窗、`1` 原始 100%、GIF/WebP 動畫播放、`←`/`→` 切換同目錄圖片、`BackSpace`/`u` 開上一張最近瀏覽、`Ctrl+C`/右鍵複製圖片、`Ctrl+Shift+C`/`p` 複製路徑、`e`/`Ctrl+O` 外部程式開啟、`r`/`Ctrl+E` 在檔案管理員定位。
- **智慧辨識**：無副檔名檔案按 shebang/文字判斷，未知副檔名按魔數判斷（PDF/PNG/ZIP 等）；`.ts` 會區分 TypeScript 與 MPEG-TS 影片。
- **新增指令**：`/reveal <路徑>`、`/open-with <程式> <路徑>`、`/copypath <路徑>`、`/copyfile <路徑>`、`/copypaths <路徑>…`；`/open` 支援路徑補全。
- **設定檔**：`~/.pi/agent/pi-clickable-links.json`（`openers`、`categories`、`unknown`）；Windows 可用 `install.ps1`；CI 在 `.github/workflows/ci.yml`。

## 安裝

```bash
pi install npm:pi-clickable-links
# 或：
pi install git:github.com/bbjson/pi-clickable-links
```

首次啟動會話時，擴充會自動安裝／更新處理器並註冊 `pi-open://` 協定（Linux：`xdg-mime`；macOS：`~/Applications/PiOpen.app`；Windows：`HKCU\Software\Classes\pi-open`）。需要 Python 3；圖片彈窗可選 Pillow + tkinter，`mpv`/`vlc`、`evince`、`file-roller`、`code`、`gedit` 等為可選（缺少時退回系統預設程式）。

## 各檔案類型的點擊行為

| 類型 | 舉例 | 開啟方式 |
|---|---|---|
| 資料夾 | — | 檔案管理員 |
| 圖片（點陣） | png jpg gif webp bmp tif avif heic psd tga raw … | 原生彈窗看圖（不行則用系統看圖程式） |
| 向量圖 | svg svgz | `eog` → `display` → 預設 |
| 影片／音訊 | mp4 mkv avi webm mp3 flac wav m4a m3u … | `mpv` → `vlc` → 預設 |
| PDF／文件 | pdf djvu ps eps xps ai | `evince` → 預設 |
| 電子書 | epub mobi azw3 fb2 cbz cbr | `ebook-viewer` → `calibre` → `foliate` → 預設 |
| 壓縮檔 | zip tar gz 7z rar iso deb rpm apk … | `file-roller` → 預設 |
| 字型 | ttf otf ttc woff woff2 | `gnome-font-viewer` → `fontforge` → 預設 |
| 3D／CAD | blend obj stl glb fbx step；dwg dxf | `blender`/`meshlab`；`librecad`/`qcad`/`freecad` → 預設 |
| 資料庫 | db sqlite sqlite3 | `sqlitebrowser` → 預設 |
| 純文字 | txt log md rst srt ics vcf | `gedit` → `gnome-text-editor` → 預設 |
| 程式碼／設定 | py ts js go rs java c cpp sh json yaml toml Dockerfile Makefile .env … | `code` → `gedit` → 預設 |
| HTML／Office | html xhtml；doc docx xls xlsx ppt pptx odt csv vsd | 系統預設程式（瀏覽器／WPS） |
| 其它 | — | 文字 MIME → 編輯器，否則預設程式 → 檔案管理員 |

也支援沒有副檔名的常見檔名（`Dockerfile`、`Makefile`、`CMakeLists.txt`、`README`、`LICENSE`、`.gitignore`、`.env`、`.bashrc` 等）。`.ts` 以 TypeScript 處理；腳本只在編輯器開啟，不會執行。

## 指令

```
/open /路徑或網址
/copyimg [圖片路徑]     # 複製圖片到剪貼簿
```

剪貼簿：`xclip`/`wl-copy`（Linux）、`pbcopy`/`osascript`（macOS）、PowerShell（Windows）。

## 環境變數

| 變數 | 作用 |
|---|---|
| `PI_OPEN_DRY=1` | 只印出會執行的動作 |
| `PI_OPEN_BIN` | 處理器不在預設位置時的路徑 |

## 測試

```bash
npm test   # 193 條斷言：linkify、setup、images、openers、platforms
```

## 授權

MIT — 見 [LICENSE](LICENSE)。完整英文文件：[README.md](README.md)。
