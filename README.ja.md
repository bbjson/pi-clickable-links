# pi-clickable-links

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · **日本語** · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md)

[pi](https://pi.dev) のトランスクリプト内の**ファイルパス**と**URL**をクリック可能にします。

- **パス** → ファイルマネージャーで含まれるフォルダーを開き、そのファイルを選択します
  （どのアプリで開くかを推測しません）。
- **URL** → デフォルトのブラウザーで開きます。

どこにも送信しません。拡張は表示用の Markdown を書き換えるだけで、セッションと
モデルのコンテキストは変更されません。

```
see /home/you/projects/api/src/server.ts:42   ← クリック: src/ を開いて server.ts を選択
docs: https://example.com/guide               ← クリック: デフォルトブラウザー
```

## 拡張と URI ハンドラーの二段構え

ターミナルがクリックできるのは、pi が [OSC 8](https://gist.github.com/egmontkob/eb114294efbcd5adb1944c9f3cb5feda)
ハイパーリンクとして出力した URI だけで、その URI はターミナルからデスクトップの
既定ハンドラーに渡されます。したがって役割は二つに分かれます:

| 役割 | ファイル | 仕事 |
|---|---|---|
| pi 拡張 | `src/open-links.ts` | パスを `pi-open://open?p=…` リンクに、URL は `http(s)` のまま出力 |
| URI ハンドラー | `bin/pi-open` | クリックを受け取り、パスならファイルマネージャーで表示（`nautilus --select`）、URL なら `xdg-open` を呼ぶ |

## 要件

- pi 1.7 以降
- OSC 8 ハイパーリンク対応のターミナル（GNOME Terminal / VTE、kitty、foot、WezTerm、iTerm2 など）
- `python3`（ハンドラーは標準ライブラリのみ）
- `xdg-mime` のある Linux デスクトップ。Nautilus があればそれを使い、なければ `xdg-open`

## インストール

### 1. 拡張

```bash
# GitHub から
pi install git:github.com/bbjson/pi-clickable-links

# npm から
pi install npm:pi-clickable-links

# ローカルのチェックアウトから
git clone https://github.com/bbjson/pi-clickable-links
cd pi-clickable-links
./install.sh --link-extension
```

### 2. URI ハンドラー

インストール後の最初のセッションで、拡張がハンドラーとデスクトップエントリーを
自動で導入し、ステータス領域に通知します。手動操作は不要です。事前に入れたい場合
（またはファイルを移動した後に入れ直す場合）は次を実行します:

```bash
./install.sh
```

これは次を行います:

1. `bin/pi-open` を `~/.local/bin/pi-open` にコピー
2. `~/.local/share/applications/pi-open.desktop` を書き出し、`xdg-mime` で
   `pi-open://` スキームを登録
3. `~/.pi/agent/settings.json` に `terminal.hyperlinks: true` を設定
   （先にタイムスタンプ付きバックアップを作成。`--no-settings` で省略可）

手作業でも同じことができます:

```bash
install -m 0755 bin/pi-open ~/.local/bin/pi-open
sed "s|@PI_OPEN_BIN@|$HOME/.local/bin/pi-open|" share/pi-open.desktop.in \
  > ~/.local/share/applications/pi-open.desktop
update-desktop-database ~/.local/share/applications
xdg-mime default pi-open.desktop x-scheme-handler/pi-open
```

### 3. pi を再起動

拡張と設定は起動時に読み込まれます。`/reload` を実行するか pi を再起動してください。

> ### `terminal.hyperlinks: true` が必要な理由
> pi は OSC 8 を出してよいかを `TERM_PROGRAM` で判断します。GNOME Terminal（VTE）は
> この変数を設定しないため、pi は既定でハイパーリンクを無効にし、通常の `https://` URL
> さえリンクになりません。この設定を強制すると両方解決します。`TERM_PROGRAM` を設定する
> ターミナル（kitty、WezTerm、iTerm2 など）では冗長ですが無害です。

## 使い方

トランスクリプト内のパスや URL をクリックするだけです。

OSC 8 非対応のターミナルでも使えるキーボード操作もあります:

```
/open /home/you/projects/api/src/server.ts
/open https://example.com/guide
/open ~/Downloads
```

## リンクになるもの

| 出力での書き方 | 結果 |
|---|---|
| `/home/you/app/main.py` | クリック可 → `app/` を開いて `main.py` を選択 |
| `~/Downloads` | クリック可 → `~/Downloads` を開く |
| `/home/you/app/main.py:42` | クリック可。`:42` はラベルに残り、ファイルが選択される |
| `/home/you/My Documents/notes.md` | クリック可（スペース入り） |
| `/home/you/動画/第八話.mp4` | クリック可（非 ASCII は URI 内でパーセントエンコード） |
| `https://example.com` | pi 自身がリンクにする（URL を指す） |
| `` `cat /home/you/file` `` / コードブロック | **コードのまま**、リンクにしない |
| `[docs](/home/you/file.md)`（既にリンク） | **そのまま** |
| `/home/you/does-not-exist.txt` | リンクにしない（プレーンテキストのまま） |
| `src/app.ts`（相対パス） | リンクにしない — クリック時に場所を特定できない |

## 設定

| 変数 | 効果 |
|---|---|
| `PI_OPEN_DRY=1` | 実行するコマンドを表示するだけで、実際には開かない |
| `PI_OPEN_BIN` | ハンドラーのパス（`~/.local/bin` 以外に置いた場合） |

ファイルマネージャーは `bin/pi-open` の先頭で選びます（Nautilus があればそれ、なければ
`xdg-open`）。Thunar、Nemo、Dolphin などに変えるにはそこの `FM` を編集してください。

## トラブルシューティング

| 症状 | 原因 / 対処 |
|---|---|
| `https://` でさえリンクにならない | `terminal.hyperlinks` が無効。`./install.sh` を再実行して pi を再起動 |
| リンク表示はあるがクリックしても何も起きない | ターミナルがスキームを開けない。`xdg-mime query default x-scheme-handler/pi-open` を確認 |
| フォルダーではなくテキストエディターが開く | pi 自身の `file://` リンク（ツール出力のパス）はこのハンドラーを通りません。本文中のパスをクリックしてください |
| スペースを含むパスで反応しない | パスは描画時に実在する必要があります。拡張は実在する絶対パスのみリンク化します |
| `pi-open: command not found` | インストール手順 2 を実行していない |
| フルスクリーンでクリックが奪われる | `Ctrl+Shift` を押しながらクリックし、ターミナル本来のリンク処理に任せる |

ハンドラーを直接実行して調査できます:

```bash
PI_OPEN_DRY=1 ~/.local/bin/pi-open 'pi-open://open?p=/home/you/Desktop'
```

## テスト

```bash
npm test          # node >= 22 が必要（TypeScript の型をネイティブに除去）
```

- `test/linkify.mjs` — Markdown 変換（パス、コードフェンス、スペース、CJK、`:行番号`）
- `test/setup.mjs` — 自己インストール経路（使い捨ての `$HOME` で検証）

## アンインストール

```bash
./uninstall.sh
pi remove git:github.com/bbjson/pi-clickable-links
# 必要なら ~/.pi/agent/settings.json の terminal.hyperlinks を戻す
```

## ライセンス

MIT — [LICENSE](LICENSE) を参照。
