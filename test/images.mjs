// Tests for image paths: scanning, path-only transcript behaviour, /copyimg,
// and the pi-open image popup dispatch (dry-run).
// Run with: node test/images.mjs   (needs Node >= 22 for TypeScript stripping)
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import extension, {
	linkify,
	collectTurnImages,
	encodeTarget,
	findImagePaths,
	findImagesInText,
	imageMime,
} from "../src/open-links.ts";

let passed = 0;
function eq(name, actual, expected) {
	assert.deepEqual(actual, expected, `${name}\n  got:      ${JSON.stringify(actual)}\n  expected: ${JSON.stringify(expected)}`);
	passed++;
}

const dir = mkdtempSync(join(tmpdir(), "pcl-img-"));
const png = join(dir, "shot.png");
// minimal valid 1x1 PNG
writeFileSync(
	png,
	Buffer.from(
		"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
		"base64",
	),
);
const withSpace = join(dir, "my shot.png");
writeFileSync(withSpace, Buffer.from("not really png"));
const textFile = join(dir, "notes.txt");
writeFileSync(textFile, "hello");
const missing = join(dir, "nope.png");

// 1. findImagePaths finds existing images, ignores non-images and missing files
eq("finds png", findImagePaths(`see ${png}`), [png]);
eq("missing ignored", findImagePaths(missing), []);
eq("non-image ignored", findImagePaths(textFile), []);
eq("dedupe", findImagePaths(`${png} and ${png}`), [png]);
eq("space in filename", findImagePaths(withSpace), [withSpace]);
eq("inline code kept", findImagesInText(`\`${png}\``), [png]);
mkdirSync(join(dir, "sub"));
const relPng = join(dir, "sub", "rel.png");
writeFileSync(relPng, "x");
eq("relative image path", findImagePaths("see sub/rel.png", dir), [relPng]);
eq(
	"collect turn relative image",
	collectTurnImages({ role: "assistant", content: [{ type: "text", text: "sub/rel.png" }] }, [], dir),
	[relPng],
);

// 2. fenced code blocks are ignored
eq("fenced ignored", findImagesInText("```\n" + png + "\n```"), []);
eq("outside fence found", findImagesInText("```\n" + png + "\n```\n" + png), [png]);

// 2b. an inline-code span that is exactly an existing image path becomes a link
eq(
	"backticked image path linked",
	linkify("see `" + png + "` here"),
	`see [${png}](pi-open://open?p=${encodeTarget(png)}) here`,
);
eq("non-image inline code untouched", linkify("`cat " + textFile + "`"), "`cat " + textFile + "`");
eq("image in fence untouched", linkify("```\n" + png + "\n```"), "```\n" + png + "\n```");

// 3. extension mapping
eq("mime png", imageMime(png), "image/png");
eq("mime jpg", imageMime("/a/b.JPG"), "image/jpeg");
eq("mime tiff", imageMime("/a/b.tiff"), "image/tiff");
eq("mime unknown", imageMime(textFile), null);

// 4. collectTurnImages: assistant text + tool results, skips tools that already return images
const assistant = { role: "assistant", content: [{ type: "text", text: `done: ${png}` }] };
eq("assistant image", collectTurnImages(assistant, []), [png]);
eq(
	"tool result image",
	collectTurnImages({ role: "assistant", content: [] }, [
		{ toolName: "bash", content: [{ type: "text", text: withSpace }], isError: false },
	]),
	[withSpace],
);
eq(
	"read result skipped",
	collectTurnImages({ role: "assistant", content: [] }, [
		{ toolName: "read", content: [{ type: "text", text: png }], isError: false },
	]),
	[],
);
eq(
	"result with image block skipped",
	collectTurnImages({ role: "assistant", content: [] }, [
		{ toolName: "custom", content: [{ type: "image", data: "x", mimeType: "image/png" }], isError: false },
	]),
	[],
);

// 5. Wire the extension with a fake API: no inline preview renderer/entries anymore.
const handlers = new Map();
const renderers = new Map();
const commands = new Map();
const execCalls = [];
const pi = {
	on: (event, handler) => handlers.set(event, handler),
	registerMarkdownTransformer: () => {},
	registerEntryRenderer: (type, renderer) => renderers.set(type, renderer),
	registerCommand: (name, options) => commands.set(name, options),
	exec: async (command, args) => {
		execCalls.push([command, ...args]);
		return { code: 0, stdout: "", stderr: "" };
	},
};
extension(pi);

eq("no custom entry renderer registered", renderers.size, 0);

const dummyHandler = join(dir, "pi-open");
writeFileSync(dummyHandler, "#!/bin/sh\nexit 0\n");
chmodSync(dummyHandler, 0o755);
const prevBin = process.env.PI_OPEN_BIN;
process.env.PI_OPEN_BIN = dummyHandler;

const branch = [];
const ctx = {
	cwd: dir,
	ui: { notify: () => {} },
	sessionManager: { getBranch: () => branch },
};

// 6. turn_end does NOT append preview entries; it only remembers the last image
const turnEvent = { message: assistant, toolResults: [], entries: [] };
eq("turn_end appends nothing", await handlers.get("turn_end")(turnEvent, ctx), undefined);

// 7. /copyimg without arguments uses the last image path seen in turn_end
await commands.get("copyimg").handler("", { cwd: dir, ui: { notify: () => {} } });
eq("copyimg default target", execCalls.at(-1)?.[1], `pi-open://copy?p=${encodeTarget(png)}`);

// 8. /copyimg with an explicit path works too
await commands.get("copyimg").handler(withSpace, { cwd: dir, ui: { notify: () => {} } });
eq("copyimg explicit target", execCalls.at(-1)?.[1], `pi-open://copy?p=${encodeTarget(withSpace)}`);

// 9. Clicking an image path in pi-open dispatches to the popup viewer
const env = { ...process.env, PI_OPEN_DRY: "1" };
const dry = spawnSync("python3", ["bin/pi-open", png], { env, encoding: "utf8" });
eq("image open rc", dry.status, 0);
assert.ok(dry.stderr.includes("[dry] show image popup"), `stderr: ${dry.stderr}`);
passed++;


if (prevBin === undefined) delete process.env.PI_OPEN_BIN;
else process.env.PI_OPEN_BIN = prevBin;

console.log(`ok - ${passed} assertions passed`);
