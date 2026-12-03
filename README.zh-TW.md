# pi-clickable-links

[English](README.md) · [简体中文](README.zh-CN.md) · **繁體中文** · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md)

讓 [pi](https://pi.dev) 對話裡的**檔案路徑**與**網址**可以直接點擊。

- **路徑** → 用檔案管理器開啟所在資料夾並選取該檔案（不會猜要用哪個程式開啟）
- **網址** → 用預設瀏覽器開啟

不連外、不上傳：擴充只改寫用來顯示的 Markdown，對話內容與模型上下文都不受影響。

```
看 /home/you/projects/api/src/server.ts:42   ← 點擊：檔案管理器停在 src/，選取 server.ts
文件：https://example.com/guide              ← 點擊：預設瀏覽器
```

## 為什麼需要一個擴充 + 一個 URI 處理器

終端機只能點擊 pi 送出的 [OSC 8](https://gist.github.com/egmontkob/eb114294efbcd5adb1944c9f3cb5feda) 超連結，
而這些 URI 由終端機交給系統的預設處理器。因此分成兩半：

| 一半 | 檔案 | 職責 |
|---|---|---|
| pi 擴充 | `src/open-links.ts` | 把輸出中的路徑改寫成 `pi-open://open?p=…` 連結，網址維持 `http(s)` |
| URI 處理器 | `bin/pi-open` | 收到點擊：解析路徑並在檔案管理器中定位（`nautilus --select`），網址交給 `xdg-open` |

## 環境需求

- pi 1.7 或更新
- 支援 OSC 8 超連結的終端機（GNOME Terminal / VTE、kitty、foot、WezTerm、iTerm2 等）
- `python3`（處理器只用標準函式庫）
- 具備 `xdg-mime` 的 Linux 桌面；有 Nautilus 就用它，否則退回 `xdg-open`

## 安裝

### 1. 安裝擴充

```bash
# 從 GitHub
pi install git:github.com/bbjson/pi-clickable-links

# 或從 npm
pi install npm:pi-clickable-links

# 或本機 checkout
git clone https://github.com/bbjson/pi-clickable-links
cd pi-clickable-links
./install.sh --link-extension
```

### 2. 安裝 URI 處理器

安裝後第一次啟動對話時，擴充會自動裝好處理器與桌面項目並在狀態列提示，不必手動操作。
想提前安裝（或搬移檔案後重裝）就手動執行一次：

```bash
./install.sh
```

它會：

1. 複製 `bin/pi-open` 到 `~/.local/bin/pi-open`
2. 寫入 `~/.local/share/applications/pi-open.desktop`，並用 `xdg-mime` 註冊 `pi-open://` 協定
3. 在 `~/.pi/agent/settings.json` 設定 `terminal.hyperlinks: true`（先產生含時間戳的備份；
   加 `--no-settings` 可跳過）

手動做同樣的事也可以：

```bash
install -m 0755 bin/pi-open ~/.local/bin/pi-open
sed "s|@PI_OPEN_BIN@|$HOME/.local/bin/pi-open|" share/pi-open.desktop.in \
  > ~/.local/share/applications/pi-open.desktop
update-desktop-database ~/.local/share/applications
xdg-mime default pi-open.desktop x-scheme-handler/pi-open
```

### 3. 重新啟動 pi

擴充與設定只在啟動時讀取。執行 `/reload` 或重新啟動 pi。

> ### 為什麼一定要開 `terminal.hyperlinks: true`
> pi 用 `TERM_PROGRAM` 判斷終端機是否支援超連結。GNOME Terminal（VTE）不設這個變數，
> 因此 pi 預設關閉超連結，連普通 `https://` 網址都不會變成可點擊。
> 強制開啟後兩者都正常。若你的終端機會設定 `TERM_PROGRAM`（kitty、WezTerm、iTerm2 等），
> 這設定是多餘的，但無害。

## 用法

直接點擊對話中的路徑或網址。

也可以用鍵盤（終端機不支援 OSC 8 時同樣有效）：

```
/open /home/you/projects/api/src/server.ts
/open https://example.com/guide
/open ~/Downloads
```

## 哪些會被變成連結

| 輸出中的寫法 | 結果 |
|---|---|
| `/home/you/app/main.py` | 可點擊 → 檔案管理器開啟 `app/`，選取 `main.py` |
| `~/Downloads` | 可點擊 → 開啟 `~/Downloads` |
| `/home/you/app/main.py:42` | 可點擊，`:42` 保留在顯示文字中，檔案被選取 |
| `/home/you/My Documents/notes.md` | 可點擊（路徑含空白） |
| `/home/you/影片/第八集.mp4` | 可點擊（非 ASCII 在 URI 中百分比編碼） |
| `https://example.com` | pi 自己就會變成可點擊連結，指向該網址 |
| `` `cat /home/you/file` `` / 程式碼區塊 | **維持程式碼原樣**，不加連結 |
| `[docs](/home/you/file.md)`（已是連結） | **原樣保留** |
| `/home/you/does-not-exist.txt` | 不加連結，維持純文字 |
| `src/app.ts`（相對路徑） | 不加連結 —— 點擊時無法確定它在哪 |

## 設定

| 變數 | 作用 |
|---|---|
| `PI_OPEN_DRY=1` | 讓處理器只印出將執行的指令，不真的開啟 |
| `PI_OPEN_BIN` | 處理器路徑（若不是裝在 `~/.local/bin`） |

檔案管理器在 `bin/pi-open` 頂端選擇（有 Nautilus 就用它，否則 `xdg-open`）。
要換成 Thunar、Nemo、Dolphin 改那裡的 `FM` 即可。

## 常見問題

| 現象 | 原因 / 處理 |
|---|---|
| 完全沒有連結樣式，連 `https://` 也不是連結 | `terminal.hyperlinks` 沒開：重跑 `./install.sh` 並重新啟動 pi |
| 有連結樣式但點了沒反應 | 終端機打不開此協定：`xdg-mime query default x-scheme-handler/pi-open` 檢查 |
| 點了卻開文字編輯器而非資料夾 | 那是 pi 自己渲染的 `file://` 連結（工具輸出的路徑），不經過本處理器；改點正文中的路徑 |
| 含空白的路徑點了沒反應 | 路徑必須在渲染時真實存在，擴充只為存在的絕對路徑加連結 |
| `pi-open: command not found` | 沒執行安裝第 2 步 |
| 全螢幕模式下點擊被吃掉 | 按住 `Ctrl+Shift` 再點，交給終端機自己的連結處理 |

直接執行處理器排查：

```bash
PI_OPEN_DRY=1 ~/.local/bin/pi-open 'pi-open://open?p=/home/you/Desktop'
```

## 測試

```bash
npm test          # 需要 node >= 22：原生剝離 TypeScript 型別
```

- `test/linkify.mjs` —— Markdown 轉換（路徑、程式碼區塊、空白、中日韓字元、`:行號`）
- `test/setup.mjs` —— 自動安裝流程（用臨時 `$HOME` 驗證）

## 解除安裝

```bash
./uninstall.sh
pi remove git:github.com/bbjson/pi-clickable-links
# 需要時再把 ~/.pi/agent/settings.json 的 terminal.hyperlinks 改回去
```

## 授權

MIT —— 見 [LICENSE](LICENSE)。
