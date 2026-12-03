# pi-clickable-links

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Русский**

Кликабельные **пути к файлам** и **URL** в транскриптах [pi](https://pi.dev).

- **Путь** → открывает содержащую папку в файловом менеджере и выделяет файл
  (никогда не угадывает, какой программой открывать).
- **URL** → открывается в браузере по умолчанию.

Ничего никуда не отправляется: расширение переписывает только отображаемый Markdown,
сессия и контекст модели остаются нетронутыми.

```
see /home/you/projects/api/src/server.ts:42   ← клик: файловый менеджер в src/, server.ts выделен
docs: https://example.com/guide               ← клик: браузер по умолчанию
```

## Зачем нужны расширение и обработчик URI

Терминал может «кликать» только те URL, которые pi выдаёт как гиперссылки
[OSC 8](https://gist.github.com/egmontkob/eb114294efbcd5adb1944c9f3cb5feda), а терминал
передаёт эти URI обработчику по умолчанию в системе. Поэтому есть две половины:

| Половина | Файл | Задача |
|---|---|---|
| расширение pi | `src/open-links.ts` | переписывает пути в ссылки `pi-open://open?p=…`, URL остаются `http(s)` |
| обработчик URI | `bin/pi-open` | принимает клик, разрешает путь и показывает его в файловом менеджере (`nautilus --select`), либо вызывает `xdg-open` для URL |

## Требования

- pi 1.7 или новее
- Терминал с поддержкой гиперссылок OSC 8 (GNOME Terminal / VTE, kitty, foot, WezTerm, iTerm2, …)
- `python3` (обработчик — небольшой скрипт только на стандартной библиотеке)
- Linux-десктоп с `xdg-mime`; Nautilus используется, если установлен, иначе `xdg-open`

## Установка

### 1. Расширение

```bash
# с GitHub
pi install git:github.com/bbjson/pi-clickable-links

# или из npm
pi install npm:pi-clickable-links

# или из локальной копии
git clone https://github.com/bbjson/pi-clickable-links
cd pi-clickable-links
./install.sh --link-extension
```

### 2. Обработчик URI

В первой сессии после установки расширение само ставит обработчик и запись рабочего стола
и сообщает об этом в строке состояния — ручных действий не нужно. Запустите установщик
вручную, чтобы сделать это заранее (или повторить после переноса файлов):

```bash
./install.sh
```

Он:

1. скопирует `bin/pi-open` в `~/.local/bin/pi-open`
2. запишет `~/.local/share/applications/pi-open.desktop` и зарегистрирует схему
   `pi-open://` через `xdg-mime`
3. установит `terminal.hyperlinks: true` в `~/.pi/agent/settings.json` (сначала создаётся
   резервная копия с меткой времени; пропустить можно флагом `--no-settings`)

То же самое можно сделать вручную:

```bash
install -m 0755 bin/pi-open ~/.local/bin/pi-open
sed "s|@PI_OPEN_BIN@|$HOME/.local/bin/pi-open|" share/pi-open.desktop.in \
  > ~/.local/share/applications/pi-open.desktop
update-desktop-database ~/.local/share/applications
xdg-mime default pi-open.desktop x-scheme-handler/pi-open
```

### 3. Перезапустите pi

Расширения и настройки читаются при запуске. Выполните `/reload` или перезапустите pi.

> ### Почему обязателен `terminal.hyperlinks: true`
> pi решает, можно ли выдавать ссылки OSC 8, по переменной `TERM_PROGRAM`. В GNOME Terminal
> (VTE) она не задана, поэтому pi по умолчанию отключает гиперссылки, и в транскрипте нет
> ни одной ссылки — даже для обычных `https://`. Принудительное включение исправляет оба
> случая. Если ваш терминал задаёт `TERM_PROGRAM` (kitty, WezTerm, iTerm2, …), настройка
> избыточна, но безвредна.

## Использование

Кликайте любой путь или URL в транскрипте.

Есть и вариант с клавиатуры, работающий даже без поддержки OSC 8:

```
/open /home/you/projects/api/src/server.ts
/open https://example.com/guide
/open ~/Downloads
```

## Что становится ссылкой

| Как записано в транскрипте | Результат |
|---|---|
| `/home/you/app/main.py` | кликабельно → открывается `app/`, `main.py` выделен |
| `~/Downloads` | кликабельно → открывается `~/Downloads` |
| `/home/you/app/main.py:42` | кликабельно, `:42` остаётся в подписи, файл выделен |
| `/home/you/My Documents/notes.md` | кликабельно (пробелы поддерживаются) |
| `/home/you/видео/08.mp4` | кликабельно (не-ASCII кодируется в URI) |
| `https://example.com` | pi сам делает ссылку на этот URL |
| `` `cat /home/you/file` `` / блок кода | **остаётся кодом**, без ссылки |
| `[docs](/home/you/file.md)` (уже ссылка) | **не трогается** |
| `/home/you/does-not-exist.txt` | без ссылки, остаётся текстом |
| `src/app.ts` (относительный) | без ссылки — относительный путь нельзя разрешить при клике |

## Настройки

| Переменная | Действие |
|---|---|
| `PI_OPEN_DRY=1` | обработчик печатает команду вместо реального открытия |
| `PI_OPEN_BIN` | путь к обработчику, если он установлен не в `~/.local/bin` |

Файловый менеджер выбирается в начале `bin/pi-open` (`nautilus`, если есть, иначе
`xdg-open`). Для Thunar, Nemo, Dolphin, … измените `FM` там.

## Устранение неполадок

| Симптом | Причина / решение |
|---|---|
| Совсем нет оформления ссылок, даже у `https://` | `terminal.hyperlinks` выключен: запустите `./install.sh` снова и перезапустите pi |
| Ссылка оформлена, но клик ничего не делает | терминал не может открыть схему: проверьте `xdg-mime query default x-scheme-handler/pi-open` |
| Открывается текстовый редактор вместо папки | это ссылка `file://`, которую рисует сам pi (пути из вывода инструментов), она минует обработчик; кликните путь в тексте ответа |
| Ничего не происходит для путей с пробелами | путь должен существовать на момент отрисовки — расширение ссылается только на существующие абсолютные пути |
| `pi-open: command not found` | выполните `./install.sh` (шаг 2) |
| В полноэкранном режиме клики не работают | держите `Ctrl+Shift` при клике, чтобы сработала встроенная обработка ссылок терминала |

Для отладки запустите обработчик напрямую:

```bash
PI_OPEN_DRY=1 ~/.local/bin/pi-open 'pi-open://open?p=/home/you/Desktop'
```

## Тесты

```bash
npm test          # нужен node >= 22: TypeScript удаляется нативно
```

- `test/linkify.mjs` — преобразование Markdown (пути, блоки кода, пробелы, CJK, суффиксы `:строка`)
- `test/setup.mjs` — путь самоустановки, во временном `$HOME`

## Удаление

```bash
./uninstall.sh
pi remove git:github.com/bbjson/pi-clickable-links
# при желании верните terminal.hyperlinks в ~/.pi/agent/settings.json
```

## Лицензия

MIT — см. [LICENSE](LICENSE).
