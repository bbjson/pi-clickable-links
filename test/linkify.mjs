// Minimal assertions for the Markdown transformer.
// Run with: node test/linkify.mjs   (needs Node >= 22 for TypeScript stripping)
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { linkify, encodeTarget } from "../src/open-links.ts";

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

// 1. existing absolute path becomes a pi-open link
eq("absolute path", linkify(`see ${dir} here`), `see [${dir}](${target(dir)}) here`);

// 2. missing path stays plain text
eq("missing path", linkify("/definitely/not/here.txt"), "/definitely/not/here.txt");

// 3. fenced code blocks untouched
const fence = "```\nls " + dir + "\n```";
eq("fenced code", linkify(fence), fence);

// 4. inline code untouched
const inline = "`cat " + dir + "`";
eq("inline code", linkify(inline), inline);

// 5. existing markdown link untouched
const existing = `[dir](${dir})`;
eq("existing link", linkify(existing), existing);

// 6. URLs are not rewritten (pi autolinks them)
eq("url untouched", linkify("https://pi.dev/docs"), "https://pi.dev/docs");

// 7. `:42` line suffix stays in the label, not in the target
eq("line suffix", linkify(`${dir}:42`), `[${dir}:42](${target(dir)})`);

// 8. paths with spaces are encoded in the target
eq("space in path", linkify(fileWithSpace), `[${fileWithSpace}](${target(fileWithSpace)})`);

// 9. non-ASCII paths are percent-encoded but readable in the label
eq("cjk path", linkify(cjkDir), `[${cjkDir}](${target(cjkDir)})`);

// 10. ~ is expanded for the target, kept in the label
const tilde = "~/";
eq("tilde", linkify("~/Desktop"), `[~/Desktop](pi-open://open?p=${encodeTarget(join(homedir(), "Desktop"))})`);

// 11. encodeTarget keeps slashes, escapes parentheses and spaces
eq("encoded slashes", encodeTarget("/a b/c(1).mp4"), "/a%20b/c%281%29.mp4");

// 12. trailing sentence punctuation is not part of the path
eq("trailing dot", linkify(`look at ${dir}.`), `look at [${dir}](${target(dir)}).`);

assert.ok(existsSync(dir));

console.log(`ok - ${passed} assertions passed`);
