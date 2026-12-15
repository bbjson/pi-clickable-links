# pi-clickable-links

[English](README.md) · **简体中文** · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md)

让 [pi](https://pi.dev) 会话里的**文件路径**、**网址**和**图片路径**直接可用。

- **路径** → 按类型用对应程序打开（200+ 种格式）；`:42[:col]` / `#L42C3` 可在 VS Code 直接跳到行/列（`code --goto`）。
- **相对路径**（`src/main.ts`、`./README.md`）按 pi 的 cwd 解析；已有的本地 Markdown 链接（`[doc](/abs/path)`、`[doc](file:///abs/path)`）和 `file://` URL 也会改写成可点击链接。
- **网址** → 用默认浏览器打开。
- **图片路径** → 终端仍只显示路径；点击弹出原生窗口看原图：缩放/拖拽、GIF/WebP 动画、同目录上一张/下一张、最近浏览、`Ctrl+C` 复制图片、`Ctrl+Shift+C`/`p` 复制路径、`e` 外部打开、`r` 在文件管理器定位。
- **智能识别**：无扩展名文件按 shebang/文本 sniff（→ 编辑器）、未知扩展名按魔数判断（PDF/PNG/ZIP 等自动走对应打开器；`.ts` 自动区分 TypeScript 与 MPEG-TS 视频）。

不联网、不上传任何内容：扩展只改写用于显示的 Markdown，会话内容和模型上下文都不受影响。

```
看 /home/you/projects/api/src/server.ts:42   ← 点击：VS Code 打开并跳到第 42 行
文档：https://example.com/guide              ← 点击：默认浏览器
shots/banner.png                             ← 点击：原生图片弹窗（相对路径）
```

## 为什么需要一个扩展 + 一个 URI 处理器

终端只能点击 pi 发出的 [OSC 8](https://gist.github.com/egmontkob/eb114294efbcd5adb1944c9f3cb5feda) 超链接，
而这些 URI 由终端交给系统的默认处理器。所以分成两半：

| 一半 | 文件 | 职责 |
|---|---|---|
| pi 扩展 | `src/open-links.ts` | 把输出里的路径改写成 `pi-open://open?p=…` 链接，网址保持 `http(s)` |
| URI 处理器 | `bin/pi-open` | 收到点击：解析路径并在文件管理器里定位（`nautilus --select`），网址则交给 `xdg-open` |

## 环境要求

- pi 1.7 或更新
- 支持 OSC 8 超链接的终端（GNOME Terminal / VTE、kitty、foot、WezTerm、iTerm2 等）
- `python3`（处理器只用标准库；Linux / macOS / Windows 都需要）
- 图片弹窗可选：`tkinter` + Pillow（没有就用系统看图程序）
- 剪贴板：Linux 用 `xclip` / `wl-copy`，macOS 用系统自带 `pbcopy` / `osascript`，Windows 用 PowerShell
- 可选媒体/文档程序：`mpv` / `vlc`、`evince`、`file-roller`、`code`、`gedit`（缺哪个就退回系统默认程序）

### 平台支持

| 平台 | 处理器位置 | `pi-open://` 注册方式 | 识别的路径 |
|---|---|---|---|
| Linux | `~/.local/bin/pi-open` | `.desktop` + `xdg-mime`（`install.sh`） | `/abs`、`~/…` |
| macOS | `~/.local/bin/pi-open` | `~/Applications/PiOpen.app` + LaunchServices（`--install-protocol`） | `/abs`、`~/…` |
| Windows | `%LOCALAPPDATA%\pi-clickable-links\pi-open.py` | `HKCU\Software\Classes\pi-open`（`--install-protocol`） | `C:\…`、`C:/…`、`\\server\share\…`、`/abs`、`~/…` |

macOS / Windows 上扩展会在首次会话自动复制处理器、查找 Python（`python3`、`python` 或 `py -3`）并注册协议，不需要 `install.sh`。Windows 弹窗用 `pythonw.exe` 启动，不会闪黑框。

## 安装

### 1. 安装扩展

```bash
# 从 GitHub
pi install git:github.com/bbjson/pi-clickable-links

# 或从 npm
pi install npm:pi-clickable-links

# 或本地检出
git clone https://github.com/bbjson/pi-clickable-links
cd pi-clickable-links
./install.sh --link-extension
```

### 2. 安装 URI 处理器

装好后第一次启动会话时，扩展会在 **Linux / macOS / Windows** 上自动安装/更新处理器并注册 `pi-open://` 协议，
并在状态栏提示，无需手动操作。
Linux 下也可以提前装（或搬家后重装）：

```bash
./install.sh
```

它会：

1. 把 `bin/pi-open` 复制到 `~/.local/bin/pi-open`
2. Linux：写 `~/.local/share/applications/pi-open.desktop` 并用 `xdg-mime` 注册；macOS：创建 `~/Applications/PiOpen.app` 并用 LaunchServices 注册
3. 在 `~/.pi/agent/settings.json` 里设置 `terminal.hyperlinks: true`（先写一份带时间戳的备份；
   加 `--no-settings` 可跳过这一步）

macOS / Windows 手动注册协议（先把 `bin/pi-open` 复制到安装位置）：

```bash
python3 ~/.local/bin/pi-open --install-protocol          # macOS
python "%LOCALAPPDATA%\pi-clickable-links\pi-open.py" --install-protocol  # Windows
```

Windows 也可以直接运行 `./install.ps1`（PowerShell）。GitHub Actions 在 Linux 跑完整测试，
macOS / Windows 跑冒烟测试（`.github/workflows/ci.yml`）。

手动做同样的事情也可以：

```bash
install -m 0755 bin/pi-open ~/.local/bin/pi-open
sed "s|@PI_OPEN_BIN@|$HOME/.local/bin/pi-open|" share/pi-open.desktop.in \
  > ~/.local/share/applications/pi-open.desktop
update-desktop-database ~/.local/share/applications
xdg-mime default pi-open.desktop x-scheme-handler/pi-open
```

### 3. 重启 pi

扩展和配置只在启动时读取。执行 `/reload` 或重启 pi。

> ### 为什么必须开 `terminal.hyperlinks: true`
> pi 靠 `TERM_PROGRAM` 判断终端是否支持超链接。GNOME Terminal（VTE）不设这个变量，
> 于是 pi 默认关闭超链接，会话里连普通 `https://` 网址都不会变成可点链接。
> 强制打开这个配置后两者都正常。如果你的终端会设置 `TERM_PROGRAM`（kitty、WezTerm、
> iTerm2 等），这条配置是多余的，但无害。

## 用法

直接点击会话里的路径或网址。

也可以用键盘（终端不支持 OSC 8 时同样有效）：

```
/open /home/you/projects/api/src/server.ts:42   # 按类型打开（Tab 补全路径）
/open https://example.com/guide
/open ~/Downloads
/reveal sub/folder                              # 只在文件管理器定位
/open-with "code --reuse-window" src/app.ts     # 指定程序（占位符 {path} {line} {col}）
/copypath src/app.ts                            # 复制绝对路径
/copyfile README.md                             # 复制文件内容
/copypaths "src/app.ts" "README.md"             # 复制多个路径（每行一个）
/copyimg                                        # 复制最近出现过的图片路径
/copyimg /home/you/Desktop/shot.png
```

## 图片弹窗

终端里只显示可点击的路径文本，不再内联画图。点击真实存在的图片路径时弹出原生看图窗口：

- 原生窗口按真实像素显示原图（初始缩到最大 `1400×900`，可缩放放大），不依赖终端图片协议。
- 滚轮或 `+`/`-` 以鼠标为中心缩放；拖拽平移；`0`/`f` 适应窗口，`1` 原始 100%；未拖拽的左键点击、`Return`、`q` 或 `Esc` 关闭。
- GIF/WebP 动画自动播放（标题带 `▶`）。
- `Left`/`Right` 切换同目录图片；`BackSpace`/`u` 打开上一张最近浏览的图片（`~/.cache/pi-clickable-links/recent-images.txt`，保留最近 100 条）。
- `Ctrl+C` 或右键复制图片；`Ctrl+Shift+C` 或 `p` 复制路径；`e`/`Ctrl+O` 用系统默认程序打开；`r`/`Ctrl+E` 在文件管理器定位。非 PNG 复制时用 Pillow 转 PNG。
- 窗口出现在鼠标指针附近。
- 不想弹窗时可用 `/copyimg [路径]` 直接复制。

## 各文件类型的点击行为

`bin/pi-open` 按扩展名分派；某个工具没装就沿链条往下找（也会找 `~/.local/bin/<工具>`）：

| 类型 | 举例 | 打开方式 |
|---|---|---|
| 目录 | — | 文件管理器（`nautilus`，否则 `xdg-open`） |
| 图片（位图） | png jpg jpeg gif webp bmp tif tiff ico avif heic heif jxl jp2 psd xcf tga pcx ppm pgm dds hdr exr icns 相机 RAW（cr2 cr3 nef arw dng orf raf rw2 pef srw） | 原生弹窗看图（Pillow 解不了时退回系统看图程序） |
| 图片（矢量） | svg svgz | `eog` → `display` → `xdg-open` |
| 视频 / 音频 | mp4 mkv avi mov webm flv wmv m2ts mts vob mxf asf rmvb；mp3 flac wav ogg opus m4a aac ac3 dts wma ape wv dsf dff m3u m3u8 等 | `mpv --force-window=yes` → `vlc` → `xdg-open` |
| PDF / 文档 | pdf djvu djv ps eps xps oxps ai | `evince` → `xdg-open` |
| 电子书 | epub mobi azw azw3 fb2 lit cbz cbr cb7 cbt | `ebook-viewer` → `calibre` → `foliate` → `okular` → `zathura` → 默认 |
| 压缩包 / 安装包 | zip tar gz tgz bz2 xz 7z rar zst lz4 lzma lzo br cpio rpm deb apk jar war whl iso img cab arj sit | `file-roller` → `xdg-open` |
| 字体 | ttf otf ttc otc woff woff2 eot pfb pfm bdf pcf | `gnome-font-viewer` → `fontforge` → 默认 |
| 3D / CAD | blend obj stl ply fbx gltf glb dae 3ds 3mf usd usdz step stp iges x3d；dwg dxf | `blender` → `meshlab` → `prusaslicer` → `cura`；CAD：`librecad` → `qcad` → `freecad` → 默认 |
| 数据库 | db sqlite sqlite3 db3 | `sqlitebrowser` → `dbbrowser` → 默认 |
| 纯文本 | txt text log nfo rst srt ass ssa sub smi vtt sbv lrc out err ics vcf eml | `gedit` → `gnome-text-editor` → `code` → `xdg-open` |
| 代码 / 配置 / Markdown | md mdx json jsonc yaml toml ini conf env py pyi ts tsx js jsx go rs java kt c cpp h hpp cs php rb swift dart lua r jl zig sol move sh bash zsh ps1 bat vim el lisp clj hs ml elm pas asm f90 v sv vhdl sql graphql proto tf hcl dockerfile css scss vue svelte astro glsl wgsl pem crt diff patch 等 | `code` → `gedit` → `gnome-text-editor` → `xdg-open` |
| 无扩展名特殊文件名 | Dockerfile Makefile CMakeLists.txt README LICENSE .gitignore .env .npmrc .bashrc .zshrc .vimrc 等 | 配置/构建文件用 `code`，README/LICENSE 用 `gedit` |
| HTML | html htm xhtml xht shtml mhtml webarchive | `xdg-open`（默认浏览器） |
| Office / 表格 | doc docx docm dot xls xlsx xlsm xlt ppt pptx pptm pot pps odt ods odp odg odf rtf wps et wpp csv tsv vsd vsdx pub one mpp pages numbers key ofd dps | `xdg-open`（本机是 WPS） |
| 其它 | — | 文本 MIME → 编辑器；否则 `xdg-open`，再不行用文件管理器定位 |

`.ts` 默认按 TypeScript 源码处理，但文件头像 MPEG-TS（0x47 同步字节且含二进制）时走播放器。shell 脚本和其它代码只在编辑器里打开，不会执行。无扩展名文件按 shebang/文本 sniff（→ 编辑器）；未知扩展名按魔数识别（PDF、PNG/JPEG/GIF/WebP/BMP/TIFF、ZIP/7z/RAR/gzip/xz/zstd 等；ELF/MZ 可执行文件只在文件管理器定位，不执行）。

## 哪些会被变成链接

| 输出里的写法 | 结果 |
|---|---|
| `/home/you/app/main.py` | 可点击 → 用 VS Code 打开（没有则退回编辑器） |
| `~/Downloads` | 可点击 → 文件管理器打开 `~/Downloads` |
| `/home/you/app/main.py:42` | 可点击 → `code --goto …:42:1`；支持 `:42:7`、`#L42C7` |
| `/home/you/My Documents/foo (1).md` | 可点击（空格、括号都兼容）→ VS Code |
| `src/app.ts`（相对路径） | 在 pi cwd 下存在时可点击 → `code` |
| `file:///home/you/file.txt` | 可点击 → 本地打开器 |
| `[docs](/home/you/file.md)` / `[f](file:///home/you/f.md)` | 改写为 pi-open（保留显示文字） |
| `![alt](/home/you/shot.png)`（本地图片 Markdown） | 改写为可点击图片链接 |
| `https://example.com` | pi 自己就会变成可点链接，指向该网址 |
| `` `cat /home/you/file` `` / 代码块 | **保持代码原样**，不加链接 |
| `` `/home/you/shot.png` ``（行内代码且内容正好是图片路径） | **会加链接** → 图片弹窗 |
| `/home/you/does-not-exist.txt` | 不加链接，保持纯文本 |

## 配置项

可自定义打开方式（可选 JSON：`~/.pi/agent/pi-clickable-links.json` 会覆盖
`~/.config/pi-clickable-links/config.json` / `%APPDATA%\pi-clickable-links\config.json`）：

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

- `openers` 的 key 可以是扩展名（`.csv`）或完整文件名（`Dockerfile`）。
- `categories` 可用：`image vector video audio document ebook archive font model cad database office html plain code`。
- 值可以是带 `{path}` / `{line}` / `{col}` 占位符的命令，或特殊值 `popup`、`default`、`reveal`；自定义程序不存在时会警告并回退内置链。
- `unknown` 用于无法识别类型的文件（`reveal`/`default`/命令）。

| 变量 | 作用 |
|---|---|
| `PI_OPEN_DRY=1` | 让处理器只打印将要执行的命令，不真的打开 |
| `PI_OPEN_BIN` | 处理器路径（如果你没装在 `~/.local/bin`） |

文件管理器在 `bin/pi-open` 顶部选择（装了 Nautilus 就用它，否则用 `xdg-open`）。
换 Thunar、Nemo、Dolphin 等改那里的 `FM` 即可。

## 常见问题

| 现象 | 原因 / 处理 |
|---|---|
| 完全没有链接样式，连 `https://` 也不是链接 | `terminal.hyperlinks` 没开：重跑 `./install.sh` 并重启 pi |
| 有链接样式但点了没反应 | 终端打不开这个协议：`xdg-mime query default x-scheme-handler/pi-open` 看一下 |
| 点了却打开文本编辑器而不是文件夹 | 那是 pi 自己渲染的 `file://` 链接（工具输出里的路径），不经过本处理器；改点正文里的路径 |
| 含空格的路径点了没反应 | 路径必须在渲染时真实存在，扩展只给存在的绝对路径加链接 |
| `pi-open: command not found` | 没跑安装脚本第 2 步 |
| 全屏模式下点击被吞 | 按住 `Ctrl+Shift` 再点，交给终端自己的链接处理 |

直接跑处理器排查：

```bash
PI_OPEN_DRY=1 ~/.local/bin/pi-open 'pi-open://open?p=/home/you/Desktop'
PI_OPEN_DRY=1 ~/.local/bin/pi-open 'pi-open://copy?p=/home/you/Desktop/shot.png'
```

## 测试

```bash
npm test          # 需要 node >= 22：原生剥离 TypeScript 类型
```

- `test/linkify.mjs` —— Markdown 转换（绝对/相对路径、本地 Markdown 链接、`file://`、行号、中文、括号）
- `test/setup.mjs` —— 自举安装流程（用临时 `$HOME` 验证）
- `test/images.mjs` —— 图片路径扫描、只显示路径的会话行为、`/copyimg` 和弹窗分派
- `test/openers.mjs` —— 分派链、行号跳转、配置覆盖、智能识别、额外 URI 动作（假二进制 + dry-run）
- `test/platforms.mjs` —— Windows/macOS 路径、处理器路径/安装、mac `.app` 版本、跨平台分派
- `test/commands.mjs` —— 扩展斜杠命令、URI 生成、路径补全

共 193 条断言。

## 卸载

```bash
./uninstall.sh
pi remove git:github.com/bbjson/pi-clickable-links
# 需要的话再把 ~/.pi/agent/settings.json 里的 terminal.hyperlinks 改回去
```

## 许可证

MIT —— 见 [LICENSE](LICENSE)。
