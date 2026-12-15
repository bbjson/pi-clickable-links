# pi-clickable-links

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · **한국어** · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md)

[pi](https://pi.dev) 트랜스크립트의 **파일 경로**, **URL**, **이미지 경로**를 클릭 가능하게 만듭니다 (Linux / macOS / Windows).

- **경로** → 확장자에 따라 적절한 앱으로 엽니다 (200+ 형식).
- **URL** → 기본 브라우저로 엽니다.
- **이미지 경로** → 터미널에는 클릭 가능한 경로 텍스트만 표시하고, 클릭하면 실제 이미지를 보여주는 네이티브 팝업 창이 열립니다 (클릭/Esc 닫기, Ctrl+C 또는 우클릭으로 복사).
- **폴더** → 파일 관리자 (Linux: Nautilus, macOS: Finder, Windows: 탐색기).

트랜스크립트에 이미지를 인라인으로 그리지 않아 레이아웃이 유지됩니다. 외부 전송은 없고 모델 컨텍스트도 바뀌지 않습니다.

## v1.7.0 신기능

- **줄/열 점프**: `path/file.ts:42`, `:42:7`, `#L42C7`을 클릭하면 VS Code가 해당 위치로 바로 엽니다 (`code --goto`).
- **상대 경로** (`src/main.ts`, `./README.md`)는 pi의 cwd 기준으로 해석됩니다. 기존 로컬 Markdown 링크(`[doc](/abs/path)`, `[doc](file:///abs/path)`)와 `file://` URL도 클릭 가능하게 변환됩니다.
- **이미지 팝업**: 휠 또는 `+`/`-`로 커서 중심 확대/축소, 드래그로 이동, `0`/`f` 맞춤, `1`은 100%; GIF/WebP 애니메이션 재생; `←`/`→` 같은 폴더 이미지 이동; `BackSpace`/`u` 최근 이미지; `Ctrl+C`/우클릭 이미지 복사; `Ctrl+Shift+C`/`p` 경로 복사; `e`/`Ctrl+O` 외부 앱; `r`/`Ctrl+E` 파일 관리자에서 보기.
- **스마트 감지**: 확장자 없는 파일은 shebang/텍스트로, 알 수 없는 확장자는 매직 바이트로 판별(PDF/PNG/ZIP 등); `.ts`는 TypeScript와 MPEG-TS 영상을 구분.
- **명령 추가**: `/reveal <경로>`, `/open-with <앱> <경로>`, `/copypath <경로>`, `/copyfile <경로>`, `/copypaths <경로>…`; `/open` 경로 자동완성 지원.
- **설정**: `~/.pi/agent/pi-clickable-links.json` (`openers`/`categories`/`unknown`); Windows용 `install.ps1`; CI `.github/workflows/ci.yml`.

## 설치

```bash
pi install npm:pi-clickable-links
# 또는:
pi install git:github.com/bbjson/pi-clickable-links
```

첫 세션에서 확장이 핸들러를 자동 설치/업데이트하고 `pi-open://` 프로토콜을 등록합니다 (Linux: `xdg-mime`, macOS: `~/Applications/PiOpen.app`, Windows: `HKCU\Software\Classes\pi-open`). Python 3가 필요하며, 이미지 팝업용 Pillow + tkinter와 `mpv`/`vlc`, `evince`, `file-roller`, `code`, `gedit` 등은 선택 사항입니다 (없으면 OS 기본 앱으로 폴백).

## 파일 형식별 동작

| 종류 | 예시 | 여는 앱 |
|---|---|---|
| 폴더 | — | 파일 관리자 |
| 이미지 (래스터) | png jpg gif webp bmp tif avif heic psd tga raw … | 네이티브 팝업 (불가 시 OS 이미지 뷰어) |
| 벡터 | svg svgz | `eog` → `display` → 기본 |
| 비디오/오디오 | mp4 mkv avi webm mp3 flac wav m4a m3u … | `mpv` → `vlc` → 기본 |
| PDF/문서 | pdf djvu ps eps xps ai | `evince` → 기본 |
| 전자책 | epub mobi azw3 fb2 cbz cbr | `ebook-viewer` → `calibre` → `foliate` → 기본 |
| 압축 파일 | zip tar gz 7z rar iso deb rpm apk … | `file-roller` → 기본 |
| 폰트 | ttf otf ttc woff woff2 | `gnome-font-viewer` → `fontforge` → 기본 |
| 3D/CAD | blend obj stl glb fbx step; dwg dxf | `blender`/`meshlab`; `librecad`/`qcad`/`freecad` → 기본 |
| 데이터베이스 | db sqlite sqlite3 | `sqlitebrowser` → 기본 |
| 텍스트 | txt log md rst srt ics vcf | `gedit` → `gnome-text-editor` → 기본 |
| 코드/설정 | py ts js go rs java c cpp sh json yaml toml Dockerfile Makefile .env … | `code` → `gedit` → 기본 |
| HTML/Office | html xhtml; doc docx xls xlsx ppt pptx odt csv vsd | OS 기본 앱 (브라우저/WPS) |
| 기타 | — | 텍스트 MIME → 편집기, 아니면 기본 앱 → 파일 관리자 |

확장자 없는 특수 파일명(`Dockerfile`, `Makefile`, `CMakeLists.txt`, `README`, `LICENSE`, `.gitignore`, `.env`, `.bashrc` 등)도 인식합니다. `.ts`는 TypeScript로 처리하며 스크립트는 편집기에서만 열고 실행하지 않습니다.

## 명령

```
/open /경로-또는-URL
/copyimg [이미지-경로]     # 이미지를 클립보드로 복사
```

클립보드: `xclip`/`wl-copy` (Linux), `pbcopy`/`osascript` (macOS), PowerShell (Windows).

## 환경 변수

| 변수 | 효과 |
|---|---|
| `PI_OPEN_DRY=1` | 실행 대신 수행할 동작만 출력 |
| `PI_OPEN_BIN` | 기본 위치가 아닐 때 핸들러 경로 |

## 테스트

```bash
npm test   # 193개 단언: linkify, setup, images, openers, platforms
```

## 라이선스

MIT — [LICENSE](LICENSE) 참조. 전체 영문 문서: [README.md](README.md).
