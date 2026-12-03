/**
 * pi-clickable-links
 *
 * Makes file paths and URLs in pi transcripts clickable.
 *
 * - URLs (http/https): wrapped in explicit Markdown links so the terminal
 *   emits an OSC 8 hyperlink; clicking opens the default browser.
 * - Local paths (`/abs/...`, `~/...`): rewritten to `pi-open://open?p=...`
 *   links handled by `bin/pi-open`, which reveals the path in the file
 *   manager (file selected) instead of guessing an application.
 *
 * Display-only: the session and the model context are never modified.
 * Code fences, inline code and pre-existing Markdown links are left alone.
 */

import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const MAX_LINKS_PER_MESSAGE = 80;
const SCHEME = "pi-open://open?p=";

/** Candidate path: starts with "/" or "~/", stops at whitespace and common wrappers. */
const PATH_RE = /(?:~\/|\/)[^\s"'`<>|*?\\[\]{}()，。；：！？、]+/g;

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
  if (path.startsWith("~/")) return join(homedir(), path.slice(2));
  return path;
}

/** Strip sentence punctuation and split a trailing `:line[:col]` suffix. */
function splitTrailing(raw: string): { path: string; suffix: string } {
  let path = raw.replace(/[.,;:!?，。；：！？、]+$/, "");
  let suffix = "";
  const match = /^(.*?)(:\d+(?::\d+)?)$/.exec(path);
  if (match) {
    path = match[1];
    suffix = match[2];
  }
  return { path, suffix };
}

/** Analyse a candidate: build the link and report how many source chars it used. */
function analyze(raw: string): { markdown: string; used: number } | null {
  const { path, suffix } = splitTrailing(raw);
  if (!path || path.length < 3) return null;
  const absolute = expand(path);
  if (!isAbsolute(absolute) || !existsSync(absolute)) return null;
  return {
    markdown: `[${escapeLabel(path + suffix)}](${SCHEME}${encodeTarget(absolute)})`,
    used: path.length + suffix.length,
  };
}

const TRAILING_WORDS = /^(?:\s+[^\s"'`<>|*?\\[\]{}()]+)+/;

function replacePaths(text: string, budget: { left: number }): string {
  const scanner = new RegExp(PATH_RE.source, "g");
  let out = "";
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = scanner.exec(text)) !== null) {
    if (budget.left <= 0) break;
    const start = match.index;
    let result = analyze(match[0]);

    // Paths may contain spaces ("Application Support"). Grow the candidate word
    // by word and keep the first extension that exists on disk.
    if (!result) {
      const tail = text.slice(start + match[0].length).match(TRAILING_WORDS)?.[0] ?? "";
      let grown = match[0];
      for (const word of tail.match(/\s+\S+/g) ?? []) {
        grown += word;
        if (grown.length - match[0].length > 200) break;
        const extended = analyze(grown.trimEnd());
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

/** Protect inline code and existing Markdown links, linkify the rest. */
function linkifyInline(text: string, budget: { left: number }): string {
  const tokens = text.split(/(`[^`\n]*`|!?\[[^\]]*\]\([^)]*\))/g);
  return tokens.map((token, i) => (i % 2 === 1 ? token : replacePaths(token, budget))).join("");
}

/** Protect fenced code blocks, then apply the inline rules. */
export function linkify(markdown: string): string {
  const budget = { left: MAX_LINKS_PER_MESSAGE };
  const parts = markdown.split(/(```[\s\S]*?```|~~~[\s\S]*?~~~)/g);
  return parts.map((chunk, i) => (i % 2 === 1 ? chunk : linkifyInline(chunk, budget))).join("");
}

type ExecLike = {
  exec: (
    command: string,
    args: string[],
    options?: { timeout?: number },
  ) => Promise<{ code: number; stderr?: string; stdout?: string }>;
};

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

/**
 * Install the `pi-open` URI handler on first use, so `pi install` alone is enough.
 * Returns what happened so callers (and tests) can report it.
 */
export async function ensureHandler(
  pi: ExecLike,
  options: { home?: string; root?: string } = {},
): Promise<{ installed: boolean; reason: string; stderr?: string }> {
  const home = options.home ?? homedir();
  const handler = join(home, HANDLER_RELATIVE);
  if (existsSync(handler)) return { installed: false, reason: "already-installed" };

  const root = options.root ?? fileURLToPath(new URL("..", import.meta.url));
  const installer = join(root, "install.sh");
  if (!existsSync(installer)) return { installed: false, reason: "installer-missing" };

  // Scoping HOME keeps the installer writing into `home` (used by tests).
  const result = await pi.exec("env", [`HOME=${home}`, "bash", installer, "--no-settings"], {
    timeout: 30_000,
  });
  return {
    installed: result.code === 0,
    reason: result.code === 0 ? "installed" : `exit-${result.code}`,
    stderr: result.stderr,
  };
}

export default function (pi: ExtensionAPI) {
  // Self-healing setup: the URI handler and the hyperlink setting are required
  // for clicks to work, so check them once per session.
  pi.on("session_start", async (_event, ctx) => {
    const result = await ensureHandler(pi);
    if (result.installed) {
      ctx.ui.notify("pi-clickable-links: installed the pi-open URI handler", "info");
    } else if (result.reason !== "already-installed") {
      ctx.ui.notify(
        `pi-clickable-links: could not install the handler (${result.reason}). Run install.sh manually.`,
        "warning",
      );
    }
    if (!hyperlinksEnabled()) {
      ctx.ui.notify(
        "pi-clickable-links: terminal.hyperlinks is not enabled — links will not be clickable. Run install.sh.",
        "warning",
      );
    }
  });

  pi.registerMarkdownTransformer((markdown, ctx) => {
    // Streaming updates are re-rendered constantly; thinking blocks are not worth clicking.
    if (ctx.isStreaming) return markdown;
    if (ctx.messageType === "assistant-thinking") return markdown;
    return linkify(markdown);
  });

  // Keyboard fallback: works even when the terminal does not support OSC 8.
  pi.registerCommand("open", {
    description: "Reveal a path in the file manager, or open a URL in the browser",
    handler: async (args, ctx) => {
      const target = (args || "").trim().replace(/^["']|["']$/g, "");
      if (!target) {
        ctx.ui.notify("Usage: /open <path or URL>", "warning");
        return;
      }
      const script = process.env.PI_OPEN_BIN || join(homedir(), HANDLER_RELATIVE);
      if (!existsSync(script)) {
        ctx.ui.notify(`Missing ${script} — run install.sh from pi-clickable-links`, "error");
        return;
      }
      const result = await pi.exec(script, [target], { timeout: 10_000 });
      if (result.code === 0) ctx.ui.notify(`Opened: ${target}`, "info");
      else ctx.ui.notify(`Failed: ${result.stderr || result.stdout || `exit ${result.code}`}`, "error");
    },
  });
}
