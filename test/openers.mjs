// Tests for per-extension dispatch in bin/pi-open (dry-run with fake binaries).
// Run with: node test/openers.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let passed = 0;
function check(name, stderr, expected) {
	assert.ok(
		stderr.includes(expected),
		`${name}: expected ${JSON.stringify(expected)} in stderr\n  got: ${JSON.stringify(stderr)}`,
	);
	passed++;
}

const dir = mkdtempSync(join(tmpdir(), "pcl-openers-"));
const fakeHome = mkdtempSync(join(tmpdir(), "pcl-home-"));
const fakeBin = join(dir, "bin");
mkdirSync(fakeBin);

const commands = [
	"mpv",
	"vlc",
	"xdg-open",
	"evince",
	"file-roller",
	"gedit",
	"gnome-text-editor",
	"code",
	"eog",
	"display",
	"nautilus",
];
for (const name of commands) {
	const file = join(fakeBin, name);
	writeFileSync(file, "#!/bin/sh\nexit 0\n");
	chmodSync(file, 0o755);
}

const env = {
	...process.env,
	HOME: fakeHome,
	PI_OPEN_DRY: "1",
	PATH: `${fakeBin}:/usr/bin:/bin`,
};

function dryRun(target) {
	const res = spawnSync("/usr/bin/python3", ["bin/pi-open", target], { env, encoding: "utf8" });
	assert.equal(res.status, 0, `pi-open failed for ${target}: ${res.stderr}`);
	return res.stderr;
}

function makeFile(name) {
	const file = join(dir, name);
	writeFileSync(file, "x");
	return file;
}

check("image png -> popup", dryRun(makeFile("shot.png")), "[dry] show image popup");
check("image svg -> eog", dryRun(makeFile("icon.svg")), `[dry] ${join(fakeBin, "eog")}`);
check("video mp4 -> mpv", dryRun(makeFile("clip.mp4")), `[dry] ${join(fakeBin, "mpv")} --force-window=yes`);
check("audio mp3 -> mpv", dryRun(makeFile("sound.mp3")), `[dry] ${join(fakeBin, "mpv")} --force-window=yes`);
check("pdf -> evince", dryRun(makeFile("book.pdf")), `[dry] ${join(fakeBin, "evince")}`);
check("archive zip -> file-roller", dryRun(makeFile("bundle.zip")), `[dry] ${join(fakeBin, "file-roller")}`);
check("text txt -> gedit", dryRun(makeFile("note.txt")), `[dry] ${join(fakeBin, "gedit")}`);
check("code ts -> code", dryRun(makeFile("index.ts")), `[dry] ${join(fakeBin, "code")}`);
check("markdown md -> code", dryRun(makeFile("README.md")), `[dry] ${join(fakeBin, "code")}`);
check("python py -> code", dryRun(makeFile("app.py")), `[dry] ${join(fakeBin, "code")}`);
check("html -> xdg-open", dryRun(makeFile("page.html")), `[dry] ${join(fakeBin, "xdg-open")}`);
check("office docx -> xdg-open", dryRun(makeFile("report.docx")), `[dry] ${join(fakeBin, "xdg-open")}`);
check("unknown -> xdg-open", dryRun(makeFile("data.weird")), `[dry] ${join(fakeBin, "xdg-open")}`);
check("directory -> nautilus", dryRun(dir), `[dry] ${join(fakeBin, "nautilus")} ${dir}`);

// Fallback: when preferred viewers are missing, xdg-open takes over.
const minimalBin = join(dir, "min-bin");
mkdirSync(minimalBin);
for (const name of ["xdg-open", "nautilus"]) {
	const file = join(minimalBin, name);
	writeFileSync(file, "#!/bin/sh\nexit 0\n");
	chmodSync(file, 0o755);
}
const fallbackEnv = { ...env, PATH: minimalBin };
const pdfFallback = spawnSync("/usr/bin/python3", ["bin/pi-open", makeFile("book2.pdf")], {
	env: fallbackEnv,
	encoding: "utf8",
});
assert.equal(pdfFallback.status, 0);
check("pdf fallback -> xdg-open", pdfFallback.stderr, `[dry] ${join(minimalBin, "xdg-open")}`);

console.log(`ok - ${passed} assertions passed`);
