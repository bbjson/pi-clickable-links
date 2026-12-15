# pi-clickable-links

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · **日本語** · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md)

[pi](https://pi.dev) のトランスクリプト内の**ファイルパス**、**URL**、**画像パス**をクリック可能にします（Linux / macOS / Windows 対応）。

- **パス** → 拡張子に応じて適切なアプリで開きます（200 以上の形式）。
- **URL** → 既定のブラウザで開きます。
- **画像パス** → ターミナルにはクリック可能なパス文字列だけを表示し、クリックすると実画像を表示するネイティブウィンドウが開きます（クリック / Esc で閉じる、Ctrl+C または右クリックでコピー）。
- **フォルダ** → ファイルマネージャー（Linux: Nautilus、macOS: Finder、Windows: エクスプローラー）。

トランスクリプトに画像をインライン表示しないため、レイアウトが崩れません。外部送信はなく、モデルのコンテキストは変更されません。

## v1.7.0 の新機能

- **行・列へジャンプ**: `path/file.ts:42`、`:42:7`、`#L42C7` は VS Code の該当位置で開きます（`code --goto`）。
- **相対パス** (`src/main.ts`、`./README.md`) は pi の cwd 基準で解決。既存のローカル Markdown リンク (`[doc](/abs/path)`、`[doc](file:///abs/path)`) と `file://` URL もクリック可能に。
- **画像ポップアップ**: ホイールまたは `+`/`-` でカーソル中心にズーム、ドラッグで移動、`0`/`f` フィット、`1` で 100%、GIF/WebP アニメ再生、`←`/`→` で同フォルダの画像切替、`BackSpace`/`u` で最近開いた画像へ、`Ctrl+C`/右クリックで画像コピー、`Ctrl+Shift+C`/`p` でパスコピー、`e`/`Ctrl+O` で外部アプリ、`r`/`Ctrl+E` でファイルマネージャー表示。
- **賢い判定**: 拡張子なしは shebang/テキスト判定、未知拡張子はマジックバイト判定（PDF/PNG/ZIP など）；`.ts` は TypeScript と MPEG-TS 動画を区別。
- **コマンド追加**: `/reveal <path>`、`/open-with <app> <path>`、`/copypath <path>`、`/copyfile <path>`、`/copypaths <path>…`；`/open` はパス補完対応。
- **設定**: `~/.pi/agent/pi-clickable-links.json`（`openers` / `categories` / `unknown`）；Windows 用 `install.ps1`；CI `.github/workflows/ci.yml`。

## インストール

```bash
pi install npm:pi-clickable-links
# または:
pi install git:github.com/bbjson/pi-clickable-links
```

初回セッションで拡張がハンドラーを自動インストール／更新し、`pi-open://` プロトコルを登録します（Linux: `xdg-mime`、macOS: `~/Applications/PiOpen.app`、Windows: `HKCU\Software\Classes\pi-open`）。Python 3 が必要です。画像ポップアップ用の Pillow + tkinter、および `mpv`/`vlc`、`evince`、`file-roller`、`code`、`gedit` などは任意です（未インストールなら OS 既定アプリにフォールバック）。

## ファイル形式ごとの開き方

| 種類 | 例 | 開くアプリ |
|---|---|---|
| フォルダ | — | ファイルマネージャー |
| 画像（ラスター） | png jpg gif webp bmp tif avif heic psd tga raw … | ネイティブポップアップ（不可なら OS の画像ビューアー） |
| ベクター | svg svgz | `eog` → `display` → 既定 |
| 動画／音声 | mp4 mkv avi webm mp3 flac wav m4a m3u … | `mpv` → `vlc` → 既定 |
| PDF／文書 | pdf djvu ps eps xps ai | `evince` → 既定 |
| 電子書籍 | epub mobi azw3 fb2 cbz cbr | `ebook-viewer` → `calibre` → `foliate` → 既定 |
| 圧縮ファイル | zip tar gz 7z rar iso deb rpm apk … | `file-roller` → 既定 |
| フォント | ttf otf ttc woff woff2 | `gnome-font-viewer` → `fontforge` → 既定 |
| 3D／CAD | blend obj stl glb fbx step; dwg dxf | `blender`/`meshlab`；`librecad`/`qcad`/`freecad` → 既定 |
| データベース | db sqlite sqlite3 | `sqlitebrowser` → 既定 |
| テキスト | txt log md rst srt ics vcf | `gedit` → `gnome-text-editor` → 既定 |
| コード／設定 | py ts js go rs java c cpp sh json yaml toml Dockerfile Makefile .env … | `code` → `gedit` → 既定 |
| HTML／Office | html xhtml; doc docx xls xlsx ppt pptx odt csv vsd | OS 既定アプリ（ブラウザ／WPS など） |
| その他 | — | テキスト MIME → エディター、それ以外は既定アプリ → ファイルマネージャー |

拡張子のない既知ファイル名（`Dockerfile`、`Makefile`、`CMakeLists.txt`、`README`、`LICENSE`、`.gitignore`、`.env`、`.bashrc` など）も認識します。`.ts` は TypeScript として扱い、スクリプトはエディターで開くだけで実行しません。

## コマンド

```
/open /パスまたはURL
/copyimg [画像パス]     # 画像をクリップボードへコピー
```

クリップボード：`xclip`/`wl-copy`（Linux）、`pbcopy`/`osascript`（macOS）、PowerShell（Windows）。

## 環境変数

| 変数 | 効果 |
|---|---|
| `PI_OPEN_DRY=1` | 実行せず、実行内容だけ表示 |
| `PI_OPEN_BIN` | 既定以外の場所に置いたハンドラーのパス |

## テスト

```bash
npm test   # 193 アサーション: linkify, setup, images, openers, platforms
```

## ライセンス

MIT — [LICENSE](LICENSE) を参照。詳細な英語版ドキュメント: [README.md](README.md)。
