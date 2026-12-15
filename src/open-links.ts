/**
 * pi-clickable-links
 *
 * Makes file paths and URLs in pi transcripts clickable.
 *
 * - URLs (http/https): wrapped in explicit Markdown links so the terminal
 *   emits an OSC 8 hyperlink; clicking opens the default browser.
 * - Local paths (`/abs/...`, `~/...`): rewritten to `pi-open://open?p=...`
 *   links handled by `bin/pi-open`:
 *     - ordinary files/directories are revealed in the file manager;
 *     - image files pop up a native window showing the real image
 *       (click / Esc closes, Ctrl+C copies the image to the clipboard).
 * - The transcript itself only shows the path text; no inline image previews
 *   are drawn in the terminal, so the layout stays compact and the image is
 *   pixel-accurate in its popup window.
 *
 * Display-only: the session and the model context are never modified by the
 * Markdown transformer. Code fences, inline code and pre-existing Markdown
 * links are left alone.
 */

import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, extname, isAbsolute, join, resolve as resolvePath } from "node:path";
import { fileURLToPath } from "node:url";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const MAX_LINKS_PER_MESSAGE = 80;
const SCHEME = "pi-open://open?p=";

/** Candidate path: Unix absolute/~/relative, Windows drive/UNC/relative. */
const PATH_RE = /(?:~[\\/]|[A-Za-z]:[\\/](?![\\/])|\\\\[^\\/\s"'`<>|*?\[\]{}()，。；：！？、]+\\|\/|(?:\.{1,2}[\\/]|[A-Za-z0-9_.@~-]+[\\/]))[^\s"'`<>|\[\]{}()，。；：！？、]+/g;

/** Characters that would otherwise break a Markdown link label. */
function escapeLabel(text: string): string {
  return text.replace(/([\\`*_[\]|<>])/g, "\\$1");
}

/** Encode a path so it survives inside a Markdown link target. */
export function encodeTarget(path: string): string {
  return encodeURIComponent(path)
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29")
    .replace(/'/g, "%27")
    .replace(/%2F/g, "/");
}

function expand(path: string): string {
  if (path.startsWith("~/") || path.startsWith("~\\")) return join(homedir(), path.slice(2));
  return path;
}

/** Absolute on the current OS, or a Windows drive/UNC path (for cross-platform tests). */
function isAbsPath(path: string): boolean {
  return isAbsolute(path) || /^[A-Za-z]:[\\/]/.test(path) || path.startsWith("\\\\");
}

/** Resolve a path candidate: absolute/~/Windows drive stay, relative joins cwd. */
function resolveCandidate(path: string, cwd: string): string | null {
  const expanded = expand(path);
  if (isAbsPath(expanded)) return expanded;
  if (!/[\\/]/.test(path)) return null;
  try {
    return resolvePath(cwd, expanded);
  } catch {
    return null;
  }
}

/** Raw path candidates found by the scanner (exported for tests). */
export function pathCandidates(text: string): string[] {
  return Array.from(text.matchAll(new RegExp(PATH_RE.source, "g")), (match) => match[0]);
}

/** Strip sentence punctuation and split a trailing `:line[:col]` or `#L42[C3]` suffix. */
function splitTrailing(raw: string): { path: string; suffix: string } {
  let path = raw.replace(/[.,;:!?，。；：！？、]+$/, "");
  let suffix = "";
  const match = /^(.*?)(:\d+(?::\d+)?)$/.exec(path);
  if (match) {
    path = match[1];
    suffix = match[2];
  } else {
    const hash = /^(.*?)(#L\d+(?:C\d+)?)$/.exec(path);
    if (hash) {
      path = hash[1];
      suffix = hash[2];
    }
  }
  return { path, suffix };
}

/** URI query fragment for `:42[:col]` / `#L42[C3]` locations. */
function locationQuery(suffix: string): string {
  let match = /^:(\d+)(?::(\d+))?$/.exec(suffix);
  if (match) return `&line=${match[1]}${match[2] ? `&col=${match[2]}` : ""}`;
  match = /^#L(\d+)(?:C(\d+))?$/.exec(suffix);
  if (match) return `&line=${match[1]}${match[2] ? `&col=${match[2]}` : ""}`;
  return "";
}

/** Analyse a candidate: build the link and report how many source chars it used. */
function analyze(raw: string, cwd: string): { markdown: string; used: number; absolute: string } | null {
  const { path, suffix } = splitTrailing(raw);
  if (!path || path.length < 3) return null;
  const absolute = resolveCandidate(path, cwd);
  if (!absolute || !existsSync(absolute)) return null;
  return {
    markdown: `[${escapeLabel(path + suffix)}](${SCHEME}${encodeTarget(absolute)}${locationQuery(suffix)})`,
    used: path.length + suffix.length,
    absolute,
  };
}

const TRAILING_WORDS = /^(?:\s+[^\s"'`<>|?*\[\]{}]+)+/;

function replacePaths(text: string, budget: { left: number }, cwd: string): string {
  const scanner = new RegExp(PATH_RE.source, "g");
  let out = "";
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = scanner.exec(text)) !== null) {
    if (budget.left <= 0) break;
    const start = match.index;
    let result = analyze(match[0], cwd);

    // Paths may contain spaces ("Application Support"). Grow the candidate word
    // by word and keep the first extension that exists on disk.
    if (!result) {
      const tail = text.slice(start + match[0].length).match(TRAILING_WORDS)?.[0] ?? "";
      let grown = match[0];
      for (const word of tail.match(/\s+\S+/g) ?? []) {
        grown += word;
        if (grown.length - match[0].length > 200) break;
        const extended = analyze(grown.trimEnd(), cwd);
        if (extended) {
          result = extended;
          break;
        }
      }
    }

    if (!result) continue;
    const end = start + result.used;
    budget.left -= 1;
    out += text.slice(cursor, start) + result.markdown;
    cursor = end;
    scanner.lastIndex = end;
  }

  return out + text.slice(cursor);
}

/** Decode a local href/path (`file://` URL or percent-encoded path). */
function decodeLocalHref(href: string): string | null {
  let raw = href.trim();
  if (!raw || raw.startsWith("#")) return null;
  if (/^[A-Za-z]:[\\/]/.test(raw)) {
    // Windows drive path in a Markdown link is a local path, not a URL scheme.
  } else if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(raw)) {
    if (!/^file:/i.test(raw)) return null;
    try {
      const url = new URL(raw);
      let p = decodeURIComponent(url.pathname);
      if (/^\/[A-Za-z]:/.test(p)) p = p.slice(1);
      if (url.hostname) p = process.platform === "win32" ? `\\\\${url.hostname}${p.replace(/\//g, "\\")}` : `//${url.hostname}${p}`;
      return p;
    } catch {
      return null;
    }
  }
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function localTargetFromHref(href: string, cwd: string): { absolute: string; suffix: string; shown: string } | null {
  const decoded = decodeLocalHref(href);
  if (!decoded) return null;
  const { path, suffix } = splitTrailing(decoded);
  const absolute = resolveCandidate(path, cwd);
  if (!absolute || !existsSync(absolute)) return null;
  return { absolute, suffix, shown: path };
}

/** Rewrite an existing Markdown link to a local file/folder so it uses pi-open. */
function linkifyLocalMarkdownLink(
  token: string,
  budget: { left: number },
  cwd: string,
): string {
  const match = /^!?\[([^\]]*)\]\(([\s\S]*)\)$/.exec(token);
  if (!match || budget.left <= 0) return token;
  const label = match[1];
  let inside = match[2].trim();
  let href = inside;
  if (inside.startsWith("<")) {
    const close = inside.indexOf(">");
    if (close < 0) return token;
    href = inside.slice(1, close);
  } else {
    const titleMatch = /^([^\s]+)(?:\s+["'][\s\S]*["'])?$/.exec(inside);
    href = titleMatch ? titleMatch[1] : inside;
  }
  const resolved = localTargetFromHref(href, cwd);
  if (!resolved) return token;
  budget.left -= 1;
  const display = label && label.trim() ? label : escapeLabel(resolved.shown + resolved.suffix);
  return `[${display}](${SCHEME}${encodeTarget(resolved.absolute)}${locationQuery(resolved.suffix)})`;
}

const FILE_URL_RE = /file:\/\/[^\s"'`<>]+/g;

function replaceFileUrls(text: string, budget: { left: number }, cwd: string): string {
  return text
    .split(/(file:\/\/[^\s"'`<>]+)/g)
    .map((chunk, index) => {
      if (index % 2 === 0) return replacePaths(chunk, budget, cwd);
      if (budget.left <= 0) return chunk;
      const trailing = chunk.match(/[.,;:!?]+$/)?.[0] ?? "";
      const raw = trailing ? chunk.slice(0, -trailing.length) : chunk;
      const resolved = localTargetFromHref(raw, cwd);
      if (!resolved) return chunk;
      budget.left -= 1;
      return `[${escapeLabel(resolved.shown + resolved.suffix)}](${SCHEME}${encodeTarget(resolved.absolute)}${locationQuery(resolved.suffix)})${trailing}`;
    })
    .join("");
}

/** An inline code span that is exactly one existing image path becomes a link. */
function linkImageCodeSpan(token: string, cwd: string): string | null {
  if (!token.startsWith("`") || token.startsWith("```") || token.length < 3) return null;
  const inner = token.slice(1, -1).trim();
  if (!inner || /[\r\n]/.test(inner)) return null;
  const { path, suffix } = splitTrailing(inner);
  if (!path || suffix) return null;
  const absolute = resolveCandidate(path, cwd);
  if (!absolute || !imageMime(absolute)) return null;
  try {
    if (!statSync(absolute).isFile()) return null;
  } catch {
    return null;
  }
  return `[${escapeLabel(path)}](${SCHEME}${encodeTarget(absolute)})`;
}

/** Protect inline code and rewrite local Markdown links; linkify the rest. */
function linkifyInline(text: string, budget: { left: number }, cwd: string): string {
  const tokens = text.split(/(`[^`\n]*`|!?\[[^\]]*\]\([^)]*\))/g);
  return tokens
    .map((token, i) => {
      if (i % 2 === 0) return replaceFileUrls(token, budget, cwd);
      if (budget.left <= 0) return token;
      if (token.startsWith("`")) {
        const linked = linkImageCodeSpan(token, cwd);
        if (linked) {
          budget.left -= 1;
          return linked;
        }
        return token;
      }
      return linkifyLocalMarkdownLink(token, budget, cwd);
    })
    .join("");
}

/** Protect fenced code blocks, then apply the inline rules. */
export function linkify(markdown: string, cwd: string = process.cwd()): string {
  const budget = { left: MAX_LINKS_PER_MESSAGE };
  const parts = markdown.split(/(```[\s\S]*?```|~~~[\s\S]*?~~~)/g);
  return parts.map((chunk, i) => (i % 2 === 1 ? chunk : linkifyInline(chunk, budget, cwd))).join("");
}

// ---------------------------------------------------------------------------
// Image path detection (used by /copyimg and the legacy preview-entry lookup;
// clicking an image path itself is handled by bin/pi-open's popup viewer)
// ---------------------------------------------------------------------------

export const MAX_IMAGES_PER_TURN = 6;

export const IMAGE_MIMES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".bmp": "image/bmp",
  ".tif": "image/tiff",
  ".tiff": "image/tiff",
  ".ico": "image/x-icon",
  ".cur": "image/x-icon",
  ".jfif": "image/jpeg",
  ".avif": "image/avif",
  ".heic": "image/heic",
  ".heif": "image/heif",
  ".jxl": "image/jxl",
  ".jp2": "image/jp2",
  ".j2k": "image/jp2",
  ".qoi": "image/qoi",
  ".psd": "image/vnd.adobe.photoshop",
  ".xcf": "image/x-xcf",
  ".tga": "image/x-tga",
  ".pcx": "image/x-pcx",
  ".ppm": "image/x-portable-pixmap",
  ".pgm": "image/x-portable-graymap",
  ".pbm": "image/x-portable-bitmap",
  ".pnm": "image/x-portable-anymap",
  ".dds": "image/vnd-ms.dds",
  ".hdr": "image/vnd.radiance",
  ".exr": "image/x-exr",
  ".icns": "image/icns",
  ".sgi": "image/x-sgi",
  ".wmf": "image/wmf",
  ".cr2": "image/x-canon-cr2",
  ".cr3": "image/x-canon-cr3",
  ".nef": "image/x-nikon-nef",
  ".arw": "image/x-sony-arw",
  ".dng": "image/x-adobe-dng",
  ".orf": "image/x-olympus-orf",
  ".raf": "image/x-fuji-raf",
  ".rw2": "image/x-panasonic-rw2",
  ".pef": "image/x-pentax-pef",
  ".srw": "image/x-samsung-srw",
};

const TOOLS_WITH_OWN_IMAGE_RENDERING = new Set(["read", "ls", "find", "grep"]);

/** MIME type for supported image extensions, or null. */
export function imageMime(path: string): string | null {
  return IMAGE_MIMES[extname(path).toLowerCase()] ?? null;
}

type PathHit = { path: string; absolute: string; start: number; end: number };

/** Scan path candidates like replacePaths, but collect every accepted hit. */
function scanPaths(text: string, accept: (absolute: string, path: string) => boolean, cwd: string): PathHit[] {
  const hits: PathHit[] = [];
  const scanner = new RegExp(PATH_RE.source, "g");
  let match: RegExpExecArray | null;

  while ((match = scanner.exec(text)) !== null) {
    const start = match.index;
    let hit: PathHit | null = null;
    const base = splitTrailing(match[0]);
    if (base.path) {
      const absolute = resolveCandidate(base.path, cwd);
      if (absolute && accept(absolute, base.path)) {
        hit = { path: base.path, absolute, start, end: start + base.path.length };
      }
    }

    if (!hit) {
      const tail = text.slice(start + match[0].length).match(TRAILING_WORDS)?.[0] ?? "";
      let grown = match[0];
      for (const word of tail.match(/\s+\S+/g) ?? []) {
        grown += word;
        if (grown.length - match[0].length > 200) break;
        const candidate = grown.trimEnd();
        const parts = splitTrailing(candidate);
        if (!parts.path) continue;
        const absolute = resolveCandidate(parts.path, cwd);
        if (!absolute || !accept(absolute, parts.path)) continue;
        hit = { path: parts.path, absolute, start, end: start + candidate.length };
        break;
      }
    }

    if (!hit) continue;
    hits.push(hit);
    scanner.lastIndex = hit.end;
  }

  return hits;
}

/** Existing image files referenced by absolute or ~/ paths in text. */
export function findImagePaths(text: string, cwd: string = process.cwd()): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const hit of scanPaths(
    text,
    (absolute) => {
      if (!imageMime(absolute)) return false;
      try {
        return statSync(absolute).isFile();
      } catch {
        return false;
      }
    },
    cwd,
  )) {
    if (seen.has(hit.absolute)) continue;
    seen.add(hit.absolute);
    out.push(hit.absolute);
  }
  return out;
}

/** Image paths in message text. Fenced code blocks are ignored; inline code is kept. */
export function findImagesInText(text: string, cwd: string = process.cwd()): string[] {
  const withoutFences = text.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, " ");
  return findImagePaths(withoutFences, cwd);
}

function textFromContent(content: unknown): string {
  if (!Array.isArray(content)) return "";
  return content
    .filter((part): part is { type?: string; text?: string } => !!part && typeof part === "object")
    .filter((part) => part.type === "text" && typeof part.text === "string")
    .map((part) => part.text as string)
    .join("\n");
}

/** Collect image paths from an assistant message and its tool results. */
export function collectTurnImages(
  message: unknown,
  toolResults: unknown,
  cwd: string = process.cwd(),
): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const add = (paths: string[]) => {
    for (const path of paths) {
      if (found.length >= MAX_IMAGES_PER_TURN) return;
      if (seen.has(path)) continue;
      seen.add(path);
      found.push(path);
    }
  };

  const msg = message as { role?: string; content?: unknown } | undefined;
  if (msg?.role === "assistant") add(findImagesInText(textFromContent(msg.content), cwd));

  if (Array.isArray(toolResults)) {
    for (const raw of toolResults) {
      if (found.length >= MAX_IMAGES_PER_TURN) break;
      const result = raw as { content?: unknown; toolName?: string; isError?: boolean };
      if (result?.isError) continue;
      if (Array.isArray(result?.content) && result.content.some((part: any) => part?.type === "image")) continue;
      if (result?.toolName && TOOLS_WITH_OWN_IMAGE_RENDERING.has(result.toolName)) continue;
      add(findImagesInText(textFromContent(result?.content), cwd));
    }
  }

  return found;
}

function copyUri(abs: string): string {
  return `pi-open://copy?p=${encodeTarget(abs)}`;
}

function copyPathUri(abs: string): string {
  return `pi-open://copypath?p=${encodeTarget(abs)}`;
}

function revealUri(abs: string): string {
  return `pi-open://reveal?p=${encodeTarget(abs)}`;
}

function openWithUri(abs: string, app: string): string {
  return `pi-open://openwith?p=${encodeTarget(abs)}&app=${encodeTarget(app)}`;
}

function copyFileUri(abs: string): string {
  return `pi-open://copyfile?p=${encodeTarget(abs)}`;
}

function copyListUri(paths: string[]): string {
  return "pi-open://copylist?" + paths.map((p) => `p=${encodeTarget(p)}`).join("&");
}

/** Split a command argument string honoring single/double quotes. */
export function splitCommandArgs(input: string): string[] {
  const out: string[] = [];
  let current = "";
  let quote: string | null = null;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else if (ch === "\\" && quote === '"' && i + 1 < input.length) {
        i += 1;
        current += input[i];
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current) {
        out.push(current);
        current = "";
      }
    } else {
      current += ch;
    }
  }
  if (current) out.push(current);
  return out;
}

/** Resolve a user-typed path for a slash command (relative to pi cwd). */
function resolveForCommand(raw: string, cwd: string): string {
  const text = raw.trim().replace(/^["']|["']$/g, "");
  const expanded = expand(text);
  if (isAbsPath(expanded)) return expanded;
  return resolvePath(cwd, expanded);
}

/** Filesystem argument completion for /open and friends. */
export function completePath(prefix: string, cwd: string = process.cwd()): Array<{ value: string; label: string }> | null {
  try {
    const raw = prefix || "";
    const slash = Math.max(raw.lastIndexOf("/"), raw.lastIndexOf("\\"));
    const dirPart = slash >= 0 ? raw.slice(0, slash + 1) : "";
    const namePrefix = slash >= 0 ? raw.slice(slash + 1) : raw;
    const expandedDir = dirPart ? expand(dirPart) : "";
    const dir = dirPart ? (isAbsPath(expandedDir) ? expandedDir : resolvePath(cwd, expandedDir)) : cwd;
    const entries = readdirSync(dir, { withFileTypes: true });
    const items: Array<{ value: string; label: string }> = [];
    for (const entry of entries) {
      if (!entry.name.startsWith(namePrefix)) continue;
      const isDir = entry.isDirectory();
      const suffix = isDir ? "/" : "";
      const value = `${dirPart}${entry.name}${suffix}`;
      items.push({ value, label: value });
      if (items.length >= 60) break;
    }
    return items.length ? items : null;
  } catch {
    return null;
  }
}

type ExecLike = {
  exec: (
    command: string,
    args: string[],
    options?: { timeout?: number },
  ) => Promise<{ code: number; stderr?: string; stdout?: string }>;
};

export type Platform = "linux" | "mac" | "win";

/** OS we are running on (pi itself). */
export function currentPlatform(): Platform {
  if (process.platform === "win32") return "win";
  if (process.platform === "darwin") return "mac";
  return "linux";
}

/** Where the installed pi-open handler lives. */
export function handlerPath(
  options: { platform?: Platform; home?: string; env?: NodeJS.ProcessEnv } = {},
): string {
  const platform = options.platform ?? currentPlatform();
  const home = options.home ?? homedir();
  const env = options.env ?? process.env;
  if (platform === "win") {
    const localAppData = env.LOCALAPPDATA || join(home, "AppData", "Local");
    return join(localAppData, "pi-clickable-links", "pi-open.py");
  }
  return join(home, ".local", "bin", "pi-open");
}

export const HANDLER_RELATIVE = join(".local", "bin", "pi-open");

/** Is pi allowed to emit OSC 8 hyperlinks? */
export function hyperlinksEnabled(home = homedir()): boolean {
  try {
    const settings = JSON.parse(readFileSync(join(home, ".pi", "agent", "settings.json"), "utf8"));
    return settings?.terminal?.hyperlinks === true;
  } catch {
    return false;
  }
}

async function findPythonExecutable(pi: ExecLike): Promise<string | null> {
  const probe = ["-c", "import sys; print(sys.executable)"];
  const attempts: Array<[string, string[]]> = [
    ["python3", probe],
    ["python", probe],
    ["py", ["-3", ...probe]],
  ];
  for (const [command, args] of attempts) {
    try {
      const result = await pi.exec(command, args, { timeout: 10_000 });
      if (result.code === 0 && result.stdout) {
        const found = result.stdout.trim().split(/\r?\n/)[0];
        if (found) return found;
      }
    } catch {
      // Try the next launcher name.
    }
  }
  return null;
}

/**
 * Install or refresh the `pi-open` URI handler on first use, so `pi install`
 * alone is enough. An outdated installed handler is replaced automatically.
 * On macOS it also creates ~/Applications/PiOpen.app; on Windows it writes the
 * pi-open:// protocol into HKCU\Software\Classes.
 * Returns what happened so callers (and tests) can report it.
 */
export async function ensureHandler(
  pi: ExecLike,
  options: { home?: string; root?: string; platform?: Platform; env?: NodeJS.ProcessEnv } = {},
): Promise<{ installed: boolean; reason: string; stderr?: string; python?: string }> {
  const platform = options.platform ?? currentPlatform();
  const home = options.home ?? homedir();
  const env = options.env ?? process.env;
  const root = options.root ?? fileURLToPath(new URL("..", import.meta.url));
  const packagedPath = join(root, "bin", "pi-open");
  const handler = handlerPath({ platform, home, env });

  if (platform === "linux") {
    let reason = "installed";
    if (existsSync(handler)) {
      try {
        const packaged = readFileSync(packagedPath);
        const installed = readFileSync(handler);
        if (Buffer.compare(packaged, installed) === 0) return { installed: false, reason: "already-installed" };
        reason = "updated";
      } catch {
        return { installed: false, reason: "already-installed" };
      }
    }

    const installer = join(root, "install.sh");
    if (!existsSync(installer)) return { installed: false, reason: "installer-missing" };

    // Scoping HOME keeps the installer writing into `home` (used by tests).
    const result = await pi.exec("env", [`HOME=${home}`, "bash", installer, "--no-settings"], {
      timeout: 30_000,
    });
    return {
      installed: result.code === 0,
      reason: result.code === 0 ? reason : `exit-${result.code}`,
      stderr: result.stderr,
    };
  }

  // macOS / Windows: copy the handler, then register the custom URL scheme via Python.
  const python = await findPythonExecutable(pi);
  let reason = "installed";
  let needsInstall = true;
  if (existsSync(handler)) {
    try {
      const packaged = readFileSync(packagedPath);
      const installed = readFileSync(handler);
      if (Buffer.compare(packaged, installed) === 0) {
        needsInstall = false;
        reason = "already-installed";
      } else {
        reason = "updated";
      }
    } catch {
      reason = "installed";
    }
  }
  if (!needsInstall) {
    return { installed: false, reason, python: python ?? undefined };
  }
  if (!python) return { installed: false, reason: "python-missing" };

  try {
    mkdirSync(dirname(handler), { recursive: true });
    copyFileSync(packagedPath, handler);
    if (platform === "mac") chmodSync(handler, 0o755);
  } catch (error) {
    return { installed: false, reason: "copy-failed", stderr: String(error), python };
  }

  let appVersion = "1.0.0";
  try {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    if (typeof pkg?.version === "string" && pkg.version) appVersion = pkg.version;
  } catch {
    // Keep the fallback version.
  }
  const registered = await pi.exec(python, [handler, "--install-protocol", `--app-version=${appVersion}`], {
    timeout: 30_000,
  });
  if (registered.code !== 0) {
    return { installed: false, reason: "register-failed", stderr: registered.stderr, python };
  }
  return { installed: true, reason, stderr: registered.stderr, python };
}

export default function (pi: ExtensionAPI) {
  let lastImagePath: string | undefined;
  let handlerPython: string | undefined;

  function handlerCall(targetArgs: string[]): { command: string; args: string[]; script: string } {
    const platform = currentPlatform();
    const override = process.env.PI_OPEN_BIN;
    const script = override || handlerPath({ platform });
    if (override || platform === "linux") return { command: script, args: targetArgs, script };
    if (handlerPython) return { command: handlerPython, args: [script, ...targetArgs], script };
    if (platform === "mac") return { command: script, args: targetArgs, script };
    return { command: "python", args: [script, ...targetArgs], script };
  }

  function installHint(): string {
    const platform = currentPlatform();
    if (platform === "linux") return "Run install.sh from pi-clickable-links";
    return "Python 3 is required; restart pi after installing it";
  }

  async function runHandler(actionArgs: string[], ctx: { ui: any }, success: string): Promise<boolean> {
    const call = handlerCall(actionArgs);
    if (!existsSync(call.script)) {
      ctx.ui.notify(`Missing ${call.script} — ${installHint()}`, "error");
      return false;
    }
    const result = await pi.exec(call.command, call.args, { timeout: 10_000 });
    if (result.code === 0) {
      if (success) ctx.ui.notify(success, "info");
      return true;
    }
    ctx.ui.notify(`Failed: ${result.stderr || result.stdout || `exit ${result.code}`}`, "error");
    return false;
  }

  // Self-healing setup: the URI handler and the hyperlink setting are required
  // for clicks to work, so check them once per session.
  pi.on("session_start", async (_event, ctx) => {
    const result = await ensureHandler(pi);
    if (result.python) handlerPython = result.python;
    if (result.installed) {
      ctx.ui.notify(
        `pi-clickable-links: ${result.reason === "updated" ? "updated" : "installed"} the pi-open URI handler`,
        "info",
      );
    } else if (result.reason !== "already-installed") {
      const detail =
        result.reason === "python-missing"
          ? "Python 3 was not found in PATH (needed for the pi-open handler on macOS/Windows)"
          : `could not install the handler (${result.reason})`;
      ctx.ui.notify(`pi-clickable-links: ${detail}. ${installHint()}.`, "warning");
    }
    if (!hyperlinksEnabled()) {
      ctx.ui.notify(
        "pi-clickable-links: terminal.hyperlinks is not enabled — links will not be clickable. Run install.sh.",
        "warning",
      );
    }

    // Recover the latest image path from older sessions' preview entries so
    // `/copyimg` without arguments keeps working after /resume.
    try {
      const branch = (ctx.sessionManager as any)?.getBranch?.() ?? [];
      for (const entry of branch) {
        if (entry?.type === "custom" && entry.customType === "image-preview") {
          const path = entry.data?.path;
          if (typeof path === "string") lastImagePath = path;
        }
      }
    } catch {
      // Session manager may not expose a branch during early startup.
    }
  });

  // The transcript only shows the path text; clicking it opens the popup.
  // This observer just remembers the latest image for `/copyimg`.
  pi.on("turn_end", (event, ctx) => {
    const found = collectTurnImages(event.message, event.toolResults, ctx.cwd);
    if (found.length) lastImagePath = found[found.length - 1];
  });

  pi.registerMarkdownTransformer((markdown, ctx) => {
    // Streaming updates are re-rendered constantly; thinking blocks are not worth clicking.
    if (ctx.isStreaming) return markdown;
    if (ctx.messageType === "assistant-thinking") return markdown;
    return linkify(markdown, process.cwd());
  });

  pi.registerCommand("open", {
    description: "Open a path (by file type), reveal in file manager (/reveal), or open a URL",
    getArgumentCompletions: (prefix: string) => completePath(prefix),
    handler: async (args, ctx) => {
      const raw = (args || "").trim();
      const token = raw.replace(/^["']|["']$/g, "");
      if (!token) {
        ctx.ui.notify("Usage: /open <path or URL>", "warning");
        return;
      }
      const isUrlLike = /^[A-Za-z][A-Za-z0-9+.-]*:/.test(token) && !/^[A-Za-z]:[\\/]/.test(token);
      const target = isUrlLike ? token : resolveForCommand(token, ctx.cwd);
      await runHandler([target], ctx, `Opened: ${target}`);
    },
  });

  pi.registerCommand("reveal", {
    description: "Reveal a file or folder in the file manager",
    getArgumentCompletions: (prefix: string) => completePath(prefix),
    handler: async (args, ctx) => {
      const raw = (args || "").trim().replace(/^["']|["']$/g, "");
      if (!raw) {
        ctx.ui.notify("Usage: /reveal <path>", "warning");
        return;
      }
      const target = resolveForCommand(raw, ctx.cwd);
      await runHandler([revealUri(target)], ctx, `Revealed: ${target}`);
    },
  });

  pi.registerCommand("open-with", {
    description: "Open a path with a specific application: /open-with <app> <path>",
    getArgumentCompletions: (prefix: string) => completePath(prefix),
    handler: async (args, ctx) => {
      const parts = splitCommandArgs(args || "");
      if (parts.length < 2) {
        ctx.ui.notify("Usage: /open-with <app> <path>", "warning");
        return;
      }
      const app = parts[0];
      const rawPath = parts.slice(1).join(" ");
      const target = resolveForCommand(rawPath, ctx.cwd);
      await runHandler([openWithUri(target, app)], ctx, `Opened with ${app}: ${target}`);
    },
  });

  pi.registerCommand("copypath", {
    description: "Copy an absolute path to the clipboard",
    getArgumentCompletions: (prefix: string) => completePath(prefix),
    handler: async (args, ctx) => {
      const raw = (args || "").trim().replace(/^["']|["']$/g, "");
      if (!raw) {
        ctx.ui.notify("Usage: /copypath <path>", "warning");
        return;
      }
      const target = resolveForCommand(raw, ctx.cwd);
      await runHandler([copyPathUri(target)], ctx, `已复制路径：${target}`);
    },
  });

  pi.registerCommand("copyfile", {
    description: "Copy the text content of a file to the clipboard",
    getArgumentCompletions: (prefix: string) => completePath(prefix),
    handler: async (args, ctx) => {
      const raw = (args || "").trim().replace(/^["']|["']$/g, "");
      if (!raw) {
        ctx.ui.notify("Usage: /copyfile <path>", "warning");
        return;
      }
      const target = resolveForCommand(raw, ctx.cwd);
      await runHandler([copyFileUri(target)], ctx, `已复制文件内容：${target}`);
    },
  });

  pi.registerCommand("copypaths", {
    description: "Copy multiple absolute paths (one per line) to the clipboard",
    handler: async (args, ctx) => {
      const parts = splitCommandArgs(args || "");
      if (!parts.length) {
        ctx.ui.notify("Usage: /copypaths <path> [path...]", "warning");
        return;
      }
      const targets = parts.map((part) => resolveForCommand(part, ctx.cwd));
      await runHandler([copyListUri(targets)], ctx, `已复制 ${targets.length} 个路径到剪贴板`);
    },
  });

  pi.registerCommand("copyimg", {
    description: "Copy an image to the clipboard (default: the last image path seen)",
    getArgumentCompletions: (prefix: string) => completePath(prefix),
    handler: async (args, ctx) => {
      const raw = (args || "").trim().replace(/^["']|["']$/g, "");
      let target = raw;
      if (target) {
        target = resolveForCommand(target, ctx.cwd);
      } else {
        target = lastImagePath || "";
      }
      if (!target) {
        ctx.ui.notify("Usage: /copyimg <image path> (or mention an image first)", "warning");
        return;
      }
      if (!imageMime(target)) {
        ctx.ui.notify(`Not a supported image: ${target}`, "warning");
        return;
      }
      await runHandler([copyUri(target)], ctx, `已复制图片到剪贴板：${target}`);
    },
  });
}
