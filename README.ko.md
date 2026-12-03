# pi-clickable-links

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · **한국어** · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md)

[pi](https://pi.dev) 대화록의 **파일 경로**와 **URL**을 클릭 가능하게 만듭니다.

- **경로** → 파일 관리자에서 해당 파일이 있는 폴더를 열고 파일을 선택합니다
  (어떤 프로그램으로 열지 추측하지 않습니다).
- **URL** → 기본 브라우저로 엽니다.

어디로도 전송하지 않습니다. 확장은 표시용 Markdown만 다시 쓰므로 세션과 모델
컨텍스트는 그대로 유지됩니다.

```
see /home/you/projects/api/src/server.ts:42   ← 클릭: src/ 를 열고 server.ts 선택
docs: https://example.com/guide               ← 클릭: 기본 브라우저
```

## 확장과 URI 핸들러로 나뉜 이유

터미널이 클릭할 수 있는 것은 pi가 [OSC 8](https://gist.github.com/egmontkob/eb114294efbcd5adb1944c9f3cb5feda)
하이퍼링크로 내보낸 URI뿐이고, 그 URI는 터미널이 데스크톱의 기본 핸들러로 넘깁니다.
그래서 두 부분으로 나뉩니다:

| 부분 | 파일 | 역할 |
|---|---|---|
| pi 확장 | `src/open-links.ts` | 경로를 `pi-open://open?p=…` 링크로, URL은 `http(s)` 그대로 출력 |
| URI 핸들러 | `bin/pi-open` | 클릭을 받아 경로면 파일 관리자에서 표시(`nautilus --select`), URL이면 `xdg-open` 호출 |

## 요구 사항

- pi 1.7 이상
- OSC 8 하이퍼링크를 지원하는 터미널 (GNOME Terminal / VTE, kitty, foot, WezTerm, iTerm2 등)
- `python3` (핸들러는 표준 라이브러리만 사용)
- `xdg-mime`이 있는 Linux 데스크톱. Nautilus가 있으면 사용하고, 없으면 `xdg-open`

## 설치

### 1. 확장

```bash
# GitHub에서
pi install git:github.com/bbjson/pi-clickable-links

# npm에서
pi install npm:pi-clickable-links

# 로컬 체크아웃에서
git clone https://github.com/bbjson/pi-clickable-links
cd pi-clickable-links
./install.sh --link-extension
```

### 2. URI 핸들러

설치 후 첫 세션에서 확장이 핸들러와 데스크톱 항목을 스스로 설치하고 상태 영역에
알려 줍니다. 수동 작업은 필요 없습니다. 미리 설치하려면(또는 파일을 옮긴 뒤 다시
설치하려면) 다음을 실행하세요:

```bash
./install.sh
```

이 스크립트는:

1. `bin/pi-open`을 `~/.local/bin/pi-open`으로 복사
2. `~/.local/share/applications/pi-open.desktop`을 쓰고 `xdg-mime`으로 `pi-open://`
   스킴 등록
3. `~/.pi/agent/settings.json`에 `terminal.hyperlinks: true` 설정
   (먼저 타임스탬프 백업을 만듭니다. `--no-settings`로 생략 가능)

직접 해도 됩니다:

```bash
install -m 0755 bin/pi-open ~/.local/bin/pi-open
sed "s|@PI_OPEN_BIN@|$HOME/.local/bin/pi-open|" share/pi-open.desktop.in \
  > ~/.local/share/applications/pi-open.desktop
update-desktop-database ~/.local/share/applications
xdg-mime default pi-open.desktop x-scheme-handler/pi-open
```

### 3. pi 재시작

확장과 설정은 시작할 때만 읽습니다. `/reload`를 실행하거나 pi를 재시작하세요.

> ### `terminal.hyperlinks: true`가 필요한 이유
> pi는 OSC 8을 내보내도 되는지 `TERM_PROGRAM`으로 판단합니다. GNOME Terminal(VTE)은
> 이 변수를 설정하지 않으므로 pi는 기본적으로 하이퍼링크를 끄고, 일반 `https://` URL
> 조차 링크가 되지 않습니다. 이 설정을 강제하면 둘 다 해결됩니다. `TERM_PROGRAM`을
> 설정하는 터미널(kitty, WezTerm, iTerm2 등)에서는 중복이지만 무해합니다.

## 사용법

대화록의 경로나 URL을 클릭하기만 하면 됩니다.

OSC 8을 지원하지 않는 터미널에서도 쓸 수 있는 키보드 방법도 있습니다:

```
/open /home/you/projects/api/src/server.ts
/open https://example.com/guide
/open ~/Downloads
```

## 링크가 되는 것

| 출력에서의 표기 | 결과 |
|---|---|
| `/home/you/app/main.py` | 클릭 가능 → `app/`을 열고 `main.py` 선택 |
| `~/Downloads` | 클릭 가능 → `~/Downloads` 열기 |
| `/home/you/app/main.py:42` | 클릭 가능, `:42`는 라벨에 남고 파일은 선택됨 |
| `/home/you/My Documents/notes.md` | 클릭 가능 (공백 포함) |
| `/home/you/영상/8화.mp4` | 클릭 가능 (비 ASCII는 URI에서 퍼센트 인코딩) |
| `https://example.com` | pi가 직접 링크로 만듭니다 (URL을 가리킴) |
| `` `cat /home/you/file` `` / 코드 블록 | **코드 그대로**, 링크하지 않음 |
| `[docs](/home/you/file.md)` (이미 링크) | **그대로 유지** |
| `/home/you/does-not-exist.txt` | 링크하지 않음 (평문 유지) |
| `src/app.ts` (상대 경로) | 링크하지 않음 — 클릭 시 위치를 알 수 없음 |

## 설정

| 변수 | 효과 |
|---|---|
| `PI_OPEN_DRY=1` | 실행할 명령만 출력하고 실제로 열지 않음 |
| `PI_OPEN_BIN` | 핸들러 경로 (`~/.local/bin`이 아닌 곳에 설치한 경우) |

파일 관리자는 `bin/pi-open` 맨 위에서 선택합니다 (Nautilus가 있으면 그것, 없으면
`xdg-open`). Thunar, Nemo, Dolphin 등으로 바꾸려면 그곳의 `FM`을 수정하세요.

## 문제 해결

| 증상 | 원인 / 해결 |
|---|---|
| `https://` 조차 링크가 아님 | `terminal.hyperlinks`가 꺼져 있음: `./install.sh` 재실행 후 pi 재시작 |
| 링크는 보이는데 클릭해도 반응 없음 | 터미널이 스킴을 열 수 없음: `xdg-mime query default x-scheme-handler/pi-open` 확인 |
| 폴더 대신 텍스트 편집기가 열림 | pi 자체의 `file://` 링크(도구 출력 경로)는 이 핸들러를 거치지 않습니다. 본문의 경로를 클릭하세요 |
| 공백 포함 경로가 반응 없음 | 경로가 렌더링 시점에 실제로 있어야 합니다. 확장은 존재하는 절대 경로만 링크합니다 |
| `pi-open: command not found` | 설치 2단계를 실행하지 않음 |
| 전체 화면에서 클릭이 먹힘 | `Ctrl+Shift`를 누른 채 클릭해 터미널 기본 링크 처리를 사용 |

핸들러를 직접 실행해 확인할 수 있습니다:

```bash
PI_OPEN_DRY=1 ~/.local/bin/pi-open 'pi-open://open?p=/home/you/Desktop'
```

## 테스트

```bash
npm test          # node >= 22 필요 (TypeScript 타입을 네이티브로 제거)
```

- `test/linkify.mjs` — Markdown 변환 (경로, 코드 펜스, 공백, CJK, `:줄번호`)
- `test/setup.mjs` — 자동 설치 경로 (임시 `$HOME`으로 검증)

## 제거

```bash
./uninstall.sh
pi remove git:github.com/bbjson/pi-clickable-links
# 필요하면 ~/.pi/agent/settings.json의 terminal.hyperlinks를 되돌리세요
```

## 라이선스

MIT — [LICENSE](LICENSE) 참고.
