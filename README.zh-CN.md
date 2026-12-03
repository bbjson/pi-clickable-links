# pi-clickable-links

[English](README.md) · **简体中文** · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md)

让 [pi](https://pi.dev) 会话里的**文件路径**和**网址**可以直接点击。

- **路径** → 用文件管理器打开所在文件夹，并选中该文件（不会猜测用哪个程序打开）
- **网址** → 用默认浏览器打开

不联网、不上传任何内容：扩展只改写用于显示的 Markdown，会话内容和模型上下文都不受影响。

```
看 /home/you/projects/api/src/server.ts:42   ← 点击：文件管理器停在 src/，选中 server.ts
文档：https://example.com/guide              ← 点击：默认浏览器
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
- `python3`（处理器只用标准库）
- 带 `xdg-mime` 的 Linux 桌面；装了 Nautilus 就用它，否则退回 `xdg-open`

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

装好后第一次启动会话时，扩展会自己把处理器和桌面项装好，并在状态栏提示，无需手动操作。
想提前装（或搬家后重装）就手动跑一次：

```bash
./install.sh
```

它会：

1. 把 `bin/pi-open` 复制到 `~/.local/bin/pi-open`
2. 写入 `~/.local/share/applications/pi-open.desktop`，并用 `xdg-mime` 注册 `pi-open://` 协议
3. 在 `~/.pi/agent/settings.json` 里设置 `terminal.hyperlinks: true`（先写一份带时间戳的备份；
   加 `--no-settings` 可跳过这一步）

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
/open /home/you/projects/api/src/server.ts
/open https://example.com/guide
/open ~/Downloads
```

## 哪些会被变成链接

| 输出里的写法 | 结果 |
|---|---|
| `/home/you/app/main.py` | 可点击 → 文件管理器打开 `app/`，选中 `main.py` |
| `~/Downloads` | 可点击 → 打开 `~/Downloads` |
| `/home/you/app/main.py:42` | 可点击，`:42` 留在显示文本里，文件被选中 |
| `/home/you/My Documents/notes.md` | 可点击（路径含空格） |
| `/home/you/视频/第八集.mp4` | 可点击（非 ASCII 在 URI 里百分号编码） |
| `https://example.com` | pi 自己就会变成可点链接，指向该网址 |
| `` `cat /home/you/file` `` / 代码块 | **保持代码原样**，不加链接 |
| `[docs](/home/you/file.md)`（已是链接） | **原样保留** |
| `/home/you/does-not-exist.txt` | 不加链接，保持纯文本 |
| `src/app.ts`（相对路径） | 不加链接 —— 点击时无法确定它在哪 |

## 配置项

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
```

## 测试

```bash
npm test          # 需要 node >= 22：原生剥离 TypeScript 类型
```

- `test/linkify.mjs` —— Markdown 转换（路径、代码块、空格、中日韩字符、`:行号`）
- `test/setup.mjs` —— 自举安装流程（用临时 `$HOME` 验证）

## 卸载

```bash
./uninstall.sh
pi remove git:github.com/bbjson/pi-clickable-links
# 需要的话再把 ~/.pi/agent/settings.json 里的 terminal.hyperlinks 改回去
```

## 许可证

MIT —— 见 [LICENSE](LICENSE)。
