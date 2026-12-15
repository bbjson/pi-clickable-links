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
	"gnome-font-viewer",
	"blender",
	"ebook-viewer",
	"sqlitebrowser",
	"librecad",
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

// Expanded formats
check("avif/heic -> popup", dryRun(makeFile("photo.heic")), "[dry] show image popup");
check("psd -> popup", dryRun(makeFile("art.psd")), "[dry] show image popup");
check("raw cr2 -> popup", dryRun(makeFile("shot.cr2")), "[dry] show image popup");
check("postscript ps -> evince", dryRun(makeFile("paper.ps")), `[dry] ${join(fakeBin, "evince")}`);
check("djvu -> evince", dryRun(makeFile("book.djvu")), `[dry] ${join(fakeBin, "evince")}`);
check("epub -> ebook-viewer", dryRun(makeFile("book.epub")), `[dry] ${join(fakeBin, "ebook-viewer")}`);
check("cbz -> ebook-viewer", dryRun(makeFile("comic.cbz")), `[dry] ${join(fakeBin, "ebook-viewer")}`);
check("7z/iso -> file-roller", dryRun(makeFile("disk.iso")), `[dry] ${join(fakeBin, "file-roller")}`);
check("ttf -> font viewer", dryRun(makeFile("font.ttf")), `[dry] ${join(fakeBin, "gnome-font-viewer")}`);
check("blend -> blender", dryRun(makeFile("scene.blend")), `[dry] ${join(fakeBin, "blender")}`);
check("stl -> blender", dryRun(makeFile("model.stl")), `[dry] ${join(fakeBin, "blender")}`);
check("dxf -> librecad", dryRun(makeFile("plan.dxf")), `[dry] ${join(fakeBin, "librecad")}`);
check("sqlite -> sqlitebrowser", dryRun(makeFile("data.sqlite")), `[dry] ${join(fakeBin, "sqlitebrowser")}`);
check("zig -> code", dryRun(makeFile("main.zig")), `[dry] ${join(fakeBin, "code")}`);
check("solidity -> code", dryRun(makeFile("token.sol")), `[dry] ${join(fakeBin, "code")}`);
check("jsonc -> code", dryRun(makeFile("settings.jsonc")), `[dry] ${join(fakeBin, "code")}`);
check("ics -> gedit", dryRun(makeFile("cal.ics")), `[dry] ${join(fakeBin, "gedit")}`);
check("Dockerfile -> code", dryRun(makeFile("Dockerfile")), `[dry] ${join(fakeBin, "code")}`);
check("Makefile -> code", dryRun(makeFile("Makefile")), `[dry] ${join(fakeBin, "code")}`);
check(".env -> code", dryRun(makeFile(".env")), `[dry] ${join(fakeBin, "code")}`);
check("README (no ext) -> gedit", dryRun(makeFile("README")), `[dry] ${join(fakeBin, "gedit")}`);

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
