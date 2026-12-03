# pi-clickable-links

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · **Deutsch** · [Русский](README.ru.md)

Anklickbare **Dateipfade** und **URLs** in [pi](https://pi.dev)-Transkripten.

- **Pfad** → öffnet den übergeordneten Ordner im Dateimanager und wählt die Datei aus
  (es wird nie geraten, mit welcher Anwendung sie geöffnet werden soll).
- **URL** → öffnet den Standardbrowser.

Es wird nichts irgendwohin gesendet; die Erweiterung schreibt nur das angezeigte Markdown um,
Sitzung und Modellkontext bleiben unverändert.

```
see /home/you/projects/api/src/server.ts:42   ← Klick: Dateimanager in src/, server.ts ausgewählt
docs: https://example.com/guide               ← Klick: Standardbrowser
```

## Warum eine Erweiterung und ein URI-Handler

Ein Terminal kann nur URLs „anklicken“, die pi als
[OSC 8](https://gist.github.com/egmontkob/eb114294efbcd5adb1944c9f3cb5feda)-Hyperlinks
ausgibt, und das Terminal übergibt diese URIs an den Standard-Handler des Desktops.
Deshalb zwei Hälften:

| Hälfte | Datei | Aufgabe |
|---|---|---|
| pi-Erweiterung | `src/open-links.ts` | schreibt Pfade in `pi-open://open?p=…`-Links um, URLs bleiben `http(s)` |
| URI-Handler | `bin/pi-open` | nimmt den Klick, löst den Pfad auf und zeigt ihn im Dateimanager (`nautilus --select`), oder ruft `xdg-open` für URLs auf |

## Voraussetzungen

- pi 1.7 oder neuer
- Ein Terminal mit OSC-8-Unterstützung (GNOME Terminal / VTE, kitty, foot, WezTerm, iTerm2, …)
- `python3` (der Handler ist ein kleines Skript nur mit der Standardbibliothek)
- Linux-Desktop mit `xdg-mime`; Nautilus wird genutzt, wenn vorhanden, sonst `xdg-open`

## Installation

### 1. Die Erweiterung

```bash
# von GitHub
pi install git:github.com/bbjson/pi-clickable-links

# oder von npm
pi install npm:pi-clickable-links

# oder aus einem lokalen Checkout
git clone https://github.com/bbjson/pi-clickable-links
cd pi-clickable-links
./install.sh --link-extension
```

### 2. Der URI-Handler

In der ersten Sitzung nach der Installation installiert die Erweiterung Handler und
Desktop-Eintrag selbst und meldet es im Statusbereich — kein manueller Schritt nötig.
Führe den Installer selbst aus, um es vorab zu erledigen (oder nach dem Verschieben von
Dateien zu wiederholen):

```bash
./install.sh
```

Er wird:

1. `bin/pi-open` nach `~/.local/bin/pi-open` kopieren
2. `~/.local/share/applications/pi-open.desktop` schreiben und das Schema `pi-open://`
   mit `xdg-mime` registrieren
3. `terminal.hyperlinks: true` in `~/.pi/agent/settings.json` setzen (vorher wird eine
   Sicherung mit Zeitstempel angelegt; mit `--no-settings` überspringen)

Von Hand geht es auch:

```bash
install -m 0755 bin/pi-open ~/.local/bin/pi-open
sed "s|@PI_OPEN_BIN@|$HOME/.local/bin/pi-open|" share/pi-open.desktop.in \
  > ~/.local/share/applications/pi-open.desktop
update-desktop-database ~/.local/share/applications
xdg-mime default pi-open.desktop x-scheme-handler/pi-open
```

### 3. pi neu starten

Erweiterungen und Einstellungen werden beim Start gelesen. `/reload` ausführen oder pi
neu starten.

> ### Warum `terminal.hyperlinks: true` nötig ist
> pi entscheidet anhand von `TERM_PROGRAM`, ob es OSC-8-Links ausgeben darf. GNOME Terminal
> (VTE) setzt diese Variable nicht, also deaktiviert pi Hyperlinks standardmäßig und das
> Transkript enthält gar keine Links — auch nicht bei einfachen `https://`-URLs. Die
> Einstellung zu erzwingen behebt beides. Bei Terminals, die `TERM_PROGRAM` setzen (kitty,
> WezTerm, iTerm2, …), ist sie überflüssig, aber harmlos.

## Verwendung

Klicke einen Pfad oder eine URL im Transkript an.

Auch per Tastatur nutzbar, selbst ohne OSC-8-Unterstützung:

```
/open /home/you/projects/api/src/server.ts
/open https://example.com/guide
/open ~/Downloads
```

## Was verlinkt wird

| Eingabe im Transkript | Ergebnis |
|---|---|
| `/home/you/app/main.py` | anklickbar → Dateimanager öffnet `app/`, `main.py` ausgewählt |
| `~/Downloads` | anklickbar → öffnet `~/Downloads` |
| `/home/you/app/main.py:42` | anklickbar, `:42` bleibt im Label, Datei ausgewählt |
| `/home/you/My Documents/notes.md` | anklickbar (Leerzeichen werden behandelt) |
| `/home/you/videos/08.mp4` | anklickbar (Nicht-ASCII prozentkodiert im URI) |
| `https://example.com` | pi verlinkt es selbst, zeigt auf die URL |
| `` `cat /home/you/file` `` / Codeblock | **bleibt Code**, nicht verlinkt |
| `[docs](/home/you/file.md)` (schon ein Link) | **unverändert** |
| `/home/you/does-not-exist.txt` | kein Link, bleibt reiner Text |
| `src/app.ts` (relativ) | kein Link — ein relativer Pfad ist beim Klick nicht auflösbar |

## Konfiguration

| Variable | Wirkung |
|---|---|
| `PI_OPEN_DRY=1` | der Handler gibt nur aus, was er ausführen würde |
| `PI_OPEN_BIN` | Pfad zum Handler, falls nicht unter `~/.local/bin` installiert |

Der Dateimanager wird oben in `bin/pi-open` gewählt (`nautilus`, wenn vorhanden, sonst
`xdg-open`). Für Thunar, Nemo, Dolphin, … dort `FM` ändern.

## Fehlerbehebung

| Symptom | Ursache / Lösung |
|---|---|
| Gar keine Link-Optik, auch nicht bei `https://` | `terminal.hyperlinks` ist aus: `./install.sh` erneut ausführen, pi neu starten |
| Link ist gestylt, Klick tut nichts | das Terminal kann das Schema nicht öffnen: `xdg-mime query default x-scheme-handler/pi-open` prüfen |
| Klick öffnet einen Texteditor statt des Ordners | das ist ein von pi gerenderter `file://`-Link (Pfade aus Tool-Ausgaben), der diesen Handler umgeht; klicke den Pfad im Assistententext |
| Nichts passiert bei Pfaden mit Leerzeichen | der Pfad muss beim Rendern existieren — die Erweiterung verlinkt nur existierende absolute Pfade |
| `pi-open: command not found` | `./install.sh` ausführen (Schritt 2) |
| Vollbild schluckt Klicks | beim Klicken `Ctrl+Shift` halten, dann greift die native Link-Behandlung des Terminals |

Handler direkt zum Debuggen ausführen:

```bash
PI_OPEN_DRY=1 ~/.local/bin/pi-open 'pi-open://open?p=/home/you/Desktop'
```

## Tests

```bash
npm test          # node >= 22: TypeScript wird nativ entfernt
```

- `test/linkify.mjs` — Markdown-Transformer (Pfade, Codeblöcke, Leerzeichen, CJK, `:zeile`-Suffixe)
- `test/setup.mjs` — Selbstinstallation, in einem Wegwerf-`$HOME`

## Deinstallation

```bash
./uninstall.sh
pi remove git:github.com/bbjson/pi-clickable-links
# optional terminal.hyperlinks in ~/.pi/agent/settings.json zurücksetzen
```

## Lizenz

MIT — siehe [LICENSE](LICENSE).
