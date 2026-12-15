// Minimal assertions for the Markdown transformer.
// Run with: node test/linkify.mjs   (needs Node >= 22 for TypeScript stripping)
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { linkify, encodeTarget } from "../src/open-links.ts";

const esc = (text) => text.replace(/([\\`*_[\]|<>])/g, "\\$1");

const target = (p) => `pi-open://open?p=${encodeTarget(p)}`;
let passed = 0;

function eq(name, actual, expected) {
  assert.equal(actual, expected, `${name}\n  got:      ${actual}\n  expected: ${expected}`);
  passed++;
}

// Fixtures that exist on any machine running the test.
const dir = mkdtempSync(join(tmpdir(), "pcl-"));
const fileWithSpace = join(dir, "my file.md");
writeFileSync(fileWithSpace, "x");
const cjkDir = join(dir, "视频");
mkdirSync(cjkDir);
const parenFile = join(dir, "foo (1).txt");
writeFileSync(parenFile, "x");
mkdirSync(join(dir, "sub"));
const subFile = join(dir, "sub", "app.txt");
writeFileSync(subFile, "x");

// 1. existing absolute path becomes a pi-open link
eq("absolute path", linkify(`see ${dir} here`), `see [${esc(dir)}](${target(dir)}) here`);

// 2. missing path stays plain text
eq("missing path", linkify("/definitely/not/here.txt"), "/definitely/not/here.txt");

// 3. fenced code blocks untouched
const fence = "```\nls " + dir + "\n```";
eq("fenced code", linkify(fence), fence);

// 4. inline code untouched
const inline = "`cat " + dir + "`";
eq("inline code", linkify(inline), inline);

// 5. existing local markdown link is rewritten to pi-open (label preserved)
const existing = `[dir](${dir})`;
eq("existing local link", linkify(existing), `[dir](${target(dir)})`);
eq("external markdown link untouched", linkify("[pi](https://pi.dev/docs)"), "[pi](https://pi.dev/docs)");
const urlPath = (p) => (process.platform === "win32" ? p.replace(/\\/g, "/") : p);
eq("markdown file url link", linkify(`[f](file://${fileWithSpace})`), `[f](${target(urlPath(fileWithSpace))})`);

// 6. URLs are not rewritten (pi autolinks them)
eq("url untouched", linkify("https://pi.dev/docs"), "https://pi.dev/docs");

// 7. `:42[:col]` and `#L42[C3]` stay in the label and add line/col to the target
eq("line suffix", linkify(`${dir}:42`), `[${esc(`${dir}:42`)}](${target(dir)}&line=42)`);
eq("line+col suffix", linkify(`${dir}:42:7`), `[${esc(`${dir}:42:7`)}](${target(dir)}&line=42&col=7)`);
eq("github line suffix", linkify(`${dir}#L42C7`), `[${esc(`${dir}#L42C7`)}](${target(dir)}&line=42&col=7)`);

// 8. paths with spaces are encoded in the target
eq("space in path", linkify(fileWithSpace), `[${esc(fileWithSpace)}](${target(fileWithSpace)})`);

// 9. non-ASCII paths are percent-encoded but readable in the label
eq("cjk path", linkify(cjkDir), `[${esc(cjkDir)}](${target(cjkDir)})`);

// 10. ~ is expanded for the target, kept in the label (temp dir inside $HOME)
const homeDir = mkdtempSync(join(homedir(), "pcl-tilde-"));
const tildeShown = `~/${homeDir.split(/[\\/]/).pop()}`;
eq("tilde", linkify(tildeShown), `[${tildeShown}](pi-open://open?p=${encodeTarget(homeDir)})`);

// 11. encodeTarget keeps slashes, escapes parentheses and spaces
eq("encoded slashes", encodeTarget("/a b/c(1).mp4"), "/a%20b/c%281%29.mp4");

// 12. trailing sentence punctuation is not part of the path
eq("trailing dot", linkify(`look at ${dir}.`), `look at [${esc(dir)}](${target(dir)}).`);

// 13. relative paths resolve against the supplied cwd
eq("relative path", linkify("see sub/app.txt here", dir), `see [sub/app.txt](${target(subFile)}) here`);
eq("./ relative path", linkify("see ./sub/app.txt", dir), `see [./sub/app.txt](${target(subFile)})`);

// 14. paths containing parentheses + space
eq("paren path", linkify(`see ${parenFile} here`), `see [${esc(parenFile)}](${target(parenFile)}) here`);

// 15. file:// URL in plain text becomes a local link
eq("file url", linkify(`open file://${subFile}.`), `open [${esc(urlPath(subFile))}](${target(urlPath(subFile))}).`);

// 16. markdown image pointing to a local image becomes a clickable link
const png = join(dir, "shot.png");
writeFileSync(png, "x");
eq("local markdown image", linkify(`![shot](${png})`), `[shot](${target(png)})`);

assert.ok(existsSync(dir));

console.log(`ok - ${passed} assertions passed`);
