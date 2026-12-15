// Tests for per-extension dispatch in bin/pi-open (dry-run with fake binaries).
// Run with: node test/openers.mjs
import assert from "node:assert/strict";

const PYTHON = process.env.PYTHON || (process.platform === "win32" ? "python" : existsSync("/usr/bin/python3") ? "/usr/bin/python3" : "python3");
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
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
	"myapp",
	"myarchive",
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

function dryRunWith(target, customEnv) {
	const res = spawnSync(PYTHON, ["bin/pi-open", target], { env: customEnv, encoding: "utf8" });
	assert.equal(res.status, 0, `pi-open failed for ${target}: ${res.stderr}`);
	return res.stderr;
}

function dryRun(target) {
	return dryRunWith(target, env);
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


// Line/column jump
const tsFile = join(dir, "line.ts");
writeFileSync(tsFile, "const x = 1;\n");
check("direct :line:col -> code --goto", dryRun(`${tsFile}:42:7`), `[dry] ${join(fakeBin, "code")} --goto ${tsFile}:42:7`);
check(
	"URI line/col -> code --goto",
	dryRun(`pi-open://open?p=${encodeURIComponent(tsFile)}&line=10&col=2`),
	`[dry] ${join(fakeBin, "code")} --goto ${tsFile}:10:2`,
);

// Custom config (openers/categories/unknown)
const configHome = mkdtempSync(join(tmpdir(), "pcl-config-home-"));
mkdirSync(join(configHome, ".pi", "agent"), { recursive: true });
writeFileSync(
	join(configHome, ".pi", "agent", "pi-clickable-links.json"),
	JSON.stringify({
		openers: { ".weird": "myapp --flag {path} {line}", ".png": "eog", ".bad": "missing-app-xyz" },
		categories: { archive: "myarchive" },
		unknown: "reveal",
	}),
);
const configEnv = { ...env, HOME: configHome };
const weirdFile = join(dir, "sample.weird");
writeFileSync(weirdFile, "x");
check("config openers ext", dryRunWith(weirdFile, configEnv), `[dry] ${join(fakeBin, "myapp")} --flag ${weirdFile} 1`);
const cfgPng = join(dir, "cfg.png");
writeFileSync(cfgPng, "x");
check("config openers image -> eog", dryRunWith(cfgPng, configEnv), `[dry] ${join(fakeBin, "eog")} ${cfgPng}`);
const cfgZip = join(dir, "cfg.zip");
writeFileSync(cfgZip, "x");
check("config category archive", dryRunWith(cfgZip, configEnv), `[dry] ${join(fakeBin, "myarchive")} ${cfgZip}`);
const cfgBad = join(dir, "cfg.bad");
writeFileSync(cfgBad, "x");
check("config missing app falls back", dryRunWith(cfgBad, configEnv), `[dry] ${join(fakeBin, "xdg-open")} ${cfgBad}`);
const cfgUnknown = join(dir, "cfg.zzz");
writeFileSync(cfgUnknown, "plain text");
check("config unknown -> reveal", dryRunWith(cfgUnknown, configEnv), `[dry] ${join(fakeBin, "nautilus")} --select ${cfgUnknown}`);

// Smart detection: .ts disambiguation, shebang, plain extensionless, magic bytes
const tsVideo = join(dir, "stream.ts");
const tsBytes = Buffer.alloc(400);
tsBytes[0] = 0x47;
tsBytes[188] = 0x47;
writeFileSync(tsVideo, tsBytes);
check(".ts mpeg stream -> mpv", dryRun(tsVideo), `[dry] ${join(fakeBin, "mpv")} --force-window=yes`);
const shebang = join(dir, "runme");
writeFileSync(shebang, "#!/usr/bin/env python3\nprint(1)\n");
check("shebang extensionless -> code", dryRun(shebang), `[dry] ${join(fakeBin, "code")} ${shebang}`);
const plainNoExt = join(dir, "notesfile");
writeFileSync(plainNoExt, "just some notes\n");
check("plain extensionless -> gedit", dryRun(plainNoExt), `[dry] ${join(fakeBin, "gedit")} ${plainNoExt}`);
const magicPdf = join(dir, "mystery.bin");
writeFileSync(magicPdf, "%PDF-1.4\n...");
check("magic PDF -> evince", dryRun(magicPdf), `[dry] ${join(fakeBin, "evince")} ${magicPdf}`);
const magicPng = join(dir, "mystery.dat");
writeFileSync(magicPng, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
check("magic PNG -> popup", dryRun(magicPng), "[dry] show image popup");
const magicElf = join(dir, "mystery;elf");
writeFileSync(magicElf, Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01]));
check("magic ELF -> reveal", dryRun(magicElf), `[dry] ${join(fakeBin, "nautilus")} --select ${magicElf}`);

// Extra URI actions: reveal, openwith, copypath, copyfile, copylist
check(
	"reveal URI",
	dryRun(`pi-open://reveal?p=${encodeURIComponent(tsFile)}`),
	`[dry] ${join(fakeBin, "nautilus")} --select ${tsFile}`,
);
check(
	"openwith URI",
	dryRun(`pi-open://openwith?p=${encodeURIComponent(tsFile)}&app=${encodeURIComponent("myapp --flag")}`),
	`[dry] ${join(fakeBin, "myapp")} --flag ${tsFile}`,
);
check("copypath URI", dryRun(`pi-open://copypath?p=${encodeURIComponent(tsFile)}`), "[dry] copy text (");
const txtForCopy = join(dir, "copy-me.txt");
writeFileSync(txtForCopy, "hello world");
check("copyfile URI", dryRun(`pi-open://copyfile?p=${encodeURIComponent(txtForCopy)}`), "[dry] copy text (11 chars)");
check(
	"copylist URI",
	dryRun(`pi-open://copylist?p=${encodeURIComponent(tsFile)}&p=${encodeURIComponent(txtForCopy)}`),
	"[dry] copy text (",
);

// Fallback: when preferred viewers are missing, xdg-open takes over.
const minimalBin = join(dir, "min-bin");
mkdirSync(minimalBin);
for (const name of ["xdg-open", "nautilus"]) {
	const file = join(minimalBin, name);
	writeFileSync(file, "#!/bin/sh\nexit 0\n");
	chmodSync(file, 0o755);
}
const fallbackEnv = { ...env, PATH: minimalBin };
const pdfFallback = spawnSync(PYTHON, ["bin/pi-open", makeFile("book2.pdf")], {
	env: fallbackEnv,
	encoding: "utf8",
});
assert.equal(pdfFallback.status, 0);
check("pdf fallback -> xdg-open", pdfFallback.stderr, `[dry] ${join(minimalBin, "xdg-open")}`);

console.log(`ok - ${passed} assertions passed`);
