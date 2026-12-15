// Tests for extension slash commands, URI generation and path completion.
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import extension, { completePath, encodeTarget } from "../src/open-links.ts";

let passed = 0;
function eq(name, actual, expected) {
	assert.deepEqual(actual, expected, `${name}\n  got:      ${JSON.stringify(actual)}\n  expected: ${JSON.stringify(expected)}`);
	passed++;
}
function ok(name, cond, detail = "") {
	assert.ok(cond, `${name}${detail ? `: ${detail}` : ""}`);
	passed++;
}

const dir = mkdtempSync(join(tmpdir(), "pcl-cmd-"));
mkdirSync(join(dir, "sub"));
const app = join(dir, "sub", "app.txt");
writeFileSync(app, "hello");
const spaced = join(dir, "sub", "my file.txt");
writeFileSync(spaced, "world");
const png = join(dir, "sub", "shot.png");
writeFileSync(png, "x");
const dummy = join(dir, "pi-open");
writeFileSync(dummy, "#!/bin/sh\nexit 0\n");
chmodSync(dummy, 0o755);

const prevBin = process.env.PI_OPEN_BIN;
process.env.PI_OPEN_BIN = dummy;

const commands = new Map();
const execCalls = [];
const pi = {
	on: () => {},
	registerMarkdownTransformer: () => {},
	registerEntryRenderer: () => {},
	registerCommand: (name, options) => commands.set(name, options),
	exec: async (command, args) => {
		execCalls.push([command, ...args]);
		return { code: 0, stdout: "", stderr: "" };
	},
};
extension(pi);

const notes = [];
const ctx = { cwd: dir, ui: { notify: (msg, level) => notes.push([msg, level]) } };

async function run(name, args) {
	execCalls.length = 0;
	notes.length = 0;
	await commands.get(name).handler(args, ctx);
	return execCalls.at(-1);
}

// /open resolves relative paths but keeps URLs
eq("/open relative", (await run("open", "sub/app.txt"))[1], app);
eq("/open quoted relative", (await run("open", '"sub/my file.txt"'))[1], spaced);
eq("/open url", (await run("open", "https://example.com"))[1], "https://example.com");
eq("/open absolute", (await run("open", app))[1], app);

// /reveal, /copypath, /copyfile, /copyimg
eq("/reveal", (await run("reveal", "sub/app.txt"))[1], `pi-open://reveal?p=${encodeTarget(app)}`);
eq("/copypath", (await run("copypath", "sub/app.txt"))[1], `pi-open://copypath?p=${encodeTarget(app)}`);
eq("/copyfile", (await run("copyfile", "sub/app.txt"))[1], `pi-open://copyfile?p=${encodeTarget(app)}`);
eq("/copyimg", (await run("copyimg", "sub/shot.png"))[1], `pi-open://copy?p=${encodeTarget(png)}`);

// /open-with with quoted app and quoted path
eq(
	"/open-with configured app",
	(await run("open-with", '"code --reuse-window" "sub/my file.txt"'))[1],
	`pi-open://openwith?p=${encodeTarget(spaced)}&app=${encodeTarget("code --reuse-window")}`,
);
eq(
	"/open-with simple app",
	(await run("open-with", "myapp sub/app.txt"))[1],
	`pi-open://openwith?p=${encodeTarget(app)}&app=${encodeTarget("myapp")}`,
);

// /copypaths multiple paths
eq(
	"/copypaths",
	(await run("copypaths", '"sub/app.txt" "sub/my file.txt"'))[1],
	`pi-open://copylist?p=${encodeTarget(app)}&p=${encodeTarget(spaced)}`,
);

// missing args produce usage warning, no exec
execCalls.length = 0;
notes.length = 0;
await commands.get("reveal").handler("", ctx);
eq("/reveal usage no exec", execCalls.length, 0);
ok("/reveal usage warning", notes.some(([m]) => m.includes("Usage")), JSON.stringify(notes));

// path completions
const comp = completePath("sub/", dir) || [];
ok("completion lists sub entries", comp.some((item) => item.value === "sub/app.txt"), JSON.stringify(comp));
ok("completion lists spaced file", comp.some((item) => item.value === "sub/my file.txt"), JSON.stringify(comp));
const filtered = completePath("sub/ap", dir) || [];
eq("completion filters prefix", filtered.map((i) => i.value), ["sub/app.txt"]);

if (prevBin === undefined) delete process.env.PI_OPEN_BIN;
else process.env.PI_OPEN_BIN = prevBin;

console.log(`ok - ${passed} assertions passed`);
