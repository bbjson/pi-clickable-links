# pi-clickable-links

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · **Français** · [Deutsch](README.de.md) · [Русский](README.ru.md)

Des **chemins de fichiers** et des **URL** cliquables dans les transcriptions de
[pi](https://pi.dev).

- **Chemin** → ouvre le dossier parent dans votre gestionnaire de fichiers avec le fichier
  sélectionné (sans deviner avec quelle application l'ouvrir).
- **URL** → s'ouvre dans votre navigateur par défaut.

Rien n'est envoyé nulle part ; l'extension ne réécrit que le Markdown affiché, la session et
le contexte du modèle restent intacts.

```
see /home/you/projects/api/src/server.ts:42   ← clic : gestionnaire de fichiers sur src/, server.ts sélectionné
docs: https://example.com/guide               ← clic : navigateur par défaut
```

## Pourquoi une extension et un gestionnaire d'URI

Un terminal ne peut « cliquer » que les URL que pi émet comme hyperliens
[OSC 8](https://gist.github.com/egmontkob/eb114294efbcd5adb1944c9f3cb5feda), et le terminal
transmet ces URI au gestionnaire par défaut du bureau. D'où deux moitiés :

| Moitié | Fichier | Rôle |
|---|---|---|
| extension pi | `src/open-links.ts` | réécrit les chemins en liens `pi-open://open?p=…`, les URL restent `http(s)` |
| gestionnaire d'URI | `bin/pi-open` | reçoit le clic, résout le chemin et le révèle dans le gestionnaire de fichiers (`nautilus --select`), ou appelle `xdg-open` pour une URL |

## Prérequis

- pi 1.7 ou plus récent
- Un terminal compatible hyperliens OSC 8 (GNOME Terminal / VTE, kitty, foot, WezTerm,
  iTerm2, …)
- `python3` (le gestionnaire est un petit script, bibliothèque standard uniquement)
- Bureau Linux avec `xdg-mime` ; Nautilus est utilisé s'il est présent, sinon `xdg-open`

## Installation

### 1. L'extension

```bash
# depuis GitHub
pi install git:github.com/bbjson/pi-clickable-links

# ou depuis npm
pi install npm:pi-clickable-links

# ou depuis un clone local
git clone https://github.com/bbjson/pi-clickable-links
cd pi-clickable-links
./install.sh --link-extension
```

### 2. Le gestionnaire d'URI

À la première session après l'installation, l'extension installe elle-même le gestionnaire
et l'entrée de bureau, et vous le signale dans la zone d'état — aucune étape manuelle.
Lancez l'installeur vous-même pour le faire à l'avance (ou pour le refaire après avoir
déplacé des fichiers) :

```bash
./install.sh
```

Il va :

1. copier `bin/pi-open` vers `~/.local/bin/pi-open`
2. écrire `~/.local/share/applications/pi-open.desktop` et enregistrer le schéma
   `pi-open://` avec `xdg-mime`
3. mettre `terminal.hyperlinks: true` dans `~/.pi/agent/settings.json` (une sauvegarde
   horodatée est créée d'abord ; passez `--no-settings` pour l'éviter)

Le faire à la main fonctionne aussi :

```bash
install -m 0755 bin/pi-open ~/.local/bin/pi-open
sed "s|@PI_OPEN_BIN@|$HOME/.local/bin/pi-open|" share/pi-open.desktop.in \
  > ~/.local/share/applications/pi-open.desktop
update-desktop-database ~/.local/share/applications
xdg-mime default pi-open.desktop x-scheme-handler/pi-open
```

### 3. Redémarrer pi

Les extensions et les réglages sont lus au démarrage. Lancez `/reload` ou redémarrez pi.

> ### Pourquoi `terminal.hyperlinks: true` est indispensable
> pi décide s'il peut émettre des liens OSC 8 d'après `TERM_PROGRAM`. GNOME Terminal (VTE)
> ne définit pas cette variable, donc pi désactive les hyperliens par défaut et la
> transcription ne contient aucun lien — même pour de simples URL `https://`. Forcer le
> réglage corrige les deux. Si votre terminal définit `TERM_PROGRAM` (kitty, WezTerm, iTerm2,
> …), le réglage est superflu mais inoffensif.

## Utilisation

Cliquez n'importe quel chemin ou URL de la transcription.

Également accessible au clavier, même sans support OSC 8 :

```
/open /home/you/projects/api/src/server.ts
/open https://example.com/guide
/open ~/Downloads
```

## Ce qui devient un lien

| Saisie dans la transcription | Résultat |
|---|---|
| `/home/you/app/main.py` | cliquable → ouvre `app/` avec `main.py` sélectionné |
| `~/Downloads` | cliquable → ouvre `~/Downloads` |
| `/home/you/app/main.py:42` | cliquable, `:42` reste dans le libellé, fichier sélectionné |
| `/home/you/My Documents/notes.md` | cliquable (espaces gérés) |
| `/home/you/vidéos/08.mp4` | cliquable (non-ASCII encodé en pourcentage dans l'URI) |
| `https://example.com` | pi le transforme lui-même en lien vers l'URL |
| `` `cat /home/you/file` `` / bloc de code | **laissé en code**, non lié |
| `[docs](/home/you/file.md)` (déjà un lien) | **laissé tel quel** |
| `/home/you/does-not-exist.txt` | non lié, reste en texte brut |
| `src/app.ts` (relatif) | non lié — un chemin relatif n'est pas résolvable au clic |

## Configuration

| Variable | Effet |
|---|---|
| `PI_OPEN_DRY=1` | le gestionnaire affiche la commande au lieu d'ouvrir quoi que ce soit |
| `PI_OPEN_BIN` | chemin du gestionnaire, si vous ne l'avez pas installé dans `~/.local/bin` |

Le gestionnaire de fichiers est choisi en tête de `bin/pi-open` (`nautilus` s'il est présent,
sinon `xdg-open`). Modifiez `FM` pour Thunar, Nemo, Dolphin, …

## Dépannage

| Symptôme | Cause / solution |
|---|---|
| Aucun style de lien, même sur les URL `https://` | `terminal.hyperlinks` est désactivé : relancez `./install.sh`, redémarrez pi |
| Le lien est stylé mais le clic ne fait rien | le terminal ne peut pas ouvrir le schéma : vérifiez `xdg-mime query default x-scheme-handler/pi-open` |
| Le clic ouvre un éditeur au lieu du dossier | c'est un lien `file://` rendu par pi (chemins des sorties d'outils), qui contourne ce gestionnaire ; cliquez le chemin dans le texte de l'assistant |
| Rien ne se passe sur les chemins avec espaces | le chemin doit exister au moment du rendu : l'extension ne lie que les chemins absolus existants |
| `pi-open: command not found` | lancez `./install.sh` (étape 2) |
| Le mode plein écran avale les clics | maintenez `Ctrl+Shift` en cliquant pour utiliser la gestion native des liens du terminal |

Lancez le gestionnaire directement pour déboguer :

```bash
PI_OPEN_DRY=1 ~/.local/bin/pi-open 'pi-open://open?p=/home/you/Desktop'
```

## Tests

```bash
npm test          # node >= 22 : TypeScript est retiré nativement
```

- `test/linkify.mjs` — transformateur Markdown (chemins, blocs de code, espaces, CJK, suffixes `:ligne`)
- `test/setup.mjs` — chemin d'auto-installation, dans un `$HOME` jetable

## Désinstallation

```bash
./uninstall.sh
pi remove git:github.com/bbjson/pi-clickable-links
# éventuellement remettre terminal.hyperlinks dans ~/.pi/agent/settings.json
```

## Licence

MIT — voir [LICENSE](LICENSE).
