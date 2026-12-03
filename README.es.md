# pi-clickable-links

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · **Español** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md)

**Rutas de archivo** y **URL** en las transcripciones de [pi](https://pi.dev) que se pueden pulsar.

- **Ruta** → abre la carpeta contenedora en tu gestor de archivos con el archivo seleccionado
  (nunca adivina con qué aplicación abrirlo).
- **URL** → se abre en tu navegador predeterminado.

No se envía nada a ninguna parte; la extensión solo reescribe el Markdown para mostrarlo,
así que la sesión y el contexto del modelo quedan intactos.

```
see /home/you/projects/api/src/server.ts:42   ← clic: gestor de archivos en src/, server.ts seleccionado
docs: https://example.com/guide               ← clic: navegador predeterminado
```

## Por qué una extensión y un manejador de URI

Un terminal solo puede "pulsar" las URL que pi emite como hipervínculos
[OSC 8](https://gist.github.com/egmontkob/eb114294efbcd5adb1944c9f3cb5feda), y el terminal
entrega esos URI al manejador predeterminado del escritorio. Por eso hay dos mitades:

| Mitad | Archivo | Función |
|---|---|---|
| Extensión de pi | `src/open-links.ts` | reescribe las rutas como enlaces `pi-open://open?p=…`; las URL siguen siendo `http(s)` |
| Manejador de URI | `bin/pi-open` | recibe el clic, resuelve la ruta y la revela en el gestor de archivos (`nautilus --select`), o llama a `xdg-open` para URL |

## Requisitos

- pi 1.7 o superior
- Un terminal con soporte de hipervínculos OSC 8 (GNOME Terminal / VTE, kitty, foot,
  WezTerm, iTerm2, …)
- `python3` (el manejador es un script pequeño solo con la biblioteca estándar)
- Escritorio Linux con `xdg-mime`; se usa Nautilus cuando está presente, si no `xdg-open`

## Instalación

### 1. La extensión

```bash
# desde GitHub
pi install git:github.com/bbjson/pi-clickable-links

# o desde npm
pi install npm:pi-clickable-links

# o desde un clon local
git clone https://github.com/bbjson/pi-clickable-links
cd pi-clickable-links
./install.sh --link-extension
```

### 2. El manejador de URI

En la primera sesión después de instalar, la extensión instala el manejador y la entrada de
escritorio por sí misma y te lo indica en la barra de estado; no hace falta ningún paso
manual. Ejecuta el instalador tú mismo para hacerlo de antemano (o para rehacerlo tras
mover archivos):

```bash
./install.sh
```

Hará lo siguiente:

1. copiar `bin/pi-open` a `~/.local/bin/pi-open`
2. escribir `~/.local/share/applications/pi-open.desktop` y registrar el esquema
   `pi-open://` con `xdg-mime`
3. poner `terminal.hyperlinks: true` en `~/.pi/agent/settings.json` (antes se crea una copia
   de seguridad con marca de tiempo; omítelo con `--no-settings`)

Hacerlo a mano también vale:

```bash
install -m 0755 bin/pi-open ~/.local/bin/pi-open
sed "s|@PI_OPEN_BIN@|$HOME/.local/bin/pi-open|" share/pi-open.desktop.in \
  > ~/.local/share/applications/pi-open.desktop
update-desktop-database ~/.local/share/applications
xdg-mime default pi-open.desktop x-scheme-handler/pi-open
```

### 3. Reinicia pi

Las extensiones y los ajustes se leen al arrancar. Ejecuta `/reload` o reinicia pi.

> ### Por qué hace falta `terminal.hyperlinks: true`
> pi decide si puede emitir enlaces OSC 8 a partir de `TERM_PROGRAM`. GNOME Terminal (VTE)
> no define esa variable, así que pi desactiva los hipervínculos por defecto y la
> transcripción no contiene ningún enlace, ni siquiera para URL `https://` normales.
> Forzar el ajuste lo arregla. Si tu terminal define `TERM_PROGRAM` (kitty, WezTerm,
> iTerm2, …), el ajuste es redundante pero inofensivo.

## Uso

Pulsa cualquier ruta o URL de la transcripción.

También funciona con el teclado, incluso sin soporte OSC 8:

```
/open /home/you/projects/api/src/server.ts
/open https://example.com/guide
/open ~/Downloads
```

## Qué se convierte en enlace

| Entrada en la transcripción | Resultado |
|---|---|
| `/home/you/app/main.py` | pulsable → abre `app/` con `main.py` seleccionado |
| `~/Downloads` | pulsable → abre `~/Downloads` |
| `/home/you/app/main.py:42` | pulsable, `:42` se queda en la etiqueta, archivo seleccionado |
| `/home/you/My Documents/notes.md` | pulsable (con espacios) |
| `/home/you/vídeos/08.mp4` | pulsable (no ASCII codificado en porcentaje dentro del URI) |
| `https://example.com` | pi lo enlaza por sí mismo, apuntando a la URL |
| `` `cat /home/you/file` `` / bloque de código | **se deja como código**, sin enlace |
| `[docs](/home/you/file.md)` (ya es un enlace) | **se deja igual** |
| `/home/you/does-not-exist.txt` | sin enlace, queda como texto plano |
| `src/app.ts` (relativa) | sin enlace — una ruta relativa no se puede resolver al pulsar |

## Configuración

| Variable | Efecto |
|---|---|
| `PI_OPEN_DRY=1` | el manejador imprime lo que ejecutaría en lugar de abrir nada |
| `PI_OPEN_BIN` | ruta del manejador, si no lo instalaste en `~/.local/bin` |

El gestor de archivos se elige al principio de `bin/pi-open` (se usa `nautilus` si está
presente, si no `xdg-open`). Cambia `FM` ahí para Thunar, Nemo, Dolphin, …

## Solución de problemas

| Síntoma | Causa / solución |
|---|---|
| Ningún enlace tiene estilo, ni siquiera las URL `https://` | `terminal.hyperlinks` está desactivado: vuelve a ejecutar `./install.sh` y reinicia pi |
| El enlace se ve pero al pulsar no pasa nada | el terminal no puede abrir el esquema: revisa `xdg-mime query default x-scheme-handler/pi-open` |
| Al pulsar se abre un editor de texto en vez de la carpeta | es un enlace `file://` que pinta pi (rutas de salida de herramientas), que no pasa por este manejador; pulsa la ruta del texto del asistente |
| Nada ocurre con rutas que tienen espacios | la ruta debe existir al renderizar: la extensión solo enlaza rutas absolutas existentes |
| `pi-open: command not found` | ejecuta `./install.sh` (paso 2) |
| El modo pantalla completa se come los clics | mantén `Ctrl+Shift` al pulsar para usar el manejo nativo de enlaces del terminal |

Ejecuta el manejador directamente para depurar:

```bash
PI_OPEN_DRY=1 ~/.local/bin/pi-open 'pi-open://open?p=/home/you/Desktop'
```

## Pruebas

```bash
npm test          # node >= 22: TypeScript se elimina de forma nativa
```

- `test/linkify.mjs` — transformador de Markdown (rutas, bloques de código, espacios, CJK, sufijos `:línea`)
- `test/setup.mjs` — ruta de autoinstalación, en un `$HOME` desechable

## Desinstalación

```bash
./uninstall.sh
pi remove git:github.com/bbjson/pi-clickable-links
# opcionalmente revierte terminal.hyperlinks en ~/.pi/agent/settings.json
```

## Licencia

MIT — ver [LICENSE](LICENSE).
