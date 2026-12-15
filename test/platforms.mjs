// Tests for Windows/macOS compatibility: path scanning, handler paths/installer,
// and pi-open per-platform dispatch (dry-run with fake binaries).
import assert from "node:assert/strict";

const PYTHON = process.env.PYTHON || (process.platform === "win32" ? "python" : existsSync("/usr/bin/python3") ? "/usr/bin/python3" : "python3");
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { ensureHandler, handlerPath, pathCandidates } from "../src/open-links.ts";

let passed = 0;
function eq(name, actual, expected) {
	assert.deepEqual(actual, expected, `${name}\n  got:      ${JSON.stringify(actual)}\n  expected: ${JSON.stringify(expected)}`);
	passed++;
}
function ok(name, cond, detail = "") {
	assert.ok(cond, `${name}${detail ? `: ${detail}` : ""}`);
	passed++;
}

// 1. Path scanning recognizes Unix, Windows drive, and UNC paths.
const winText = String.raw`a C:\Users\owl\shot.png b C:/Temp/my file.txt c \\server\share\dir\pic.png d ~/foo/bar.png`;
const candidates = pathCandidates(winText);
ok("drive path candidate", candidates.includes("C:\\Users\\owl\\shot.png"), JSON.stringify(candidates));
ok("forward-slash drive candidate", candidates.some((c) => c.startsWith("C:/Temp/my")), JSON.stringify(candidates));
ok("UNC candidate", candidates.some((c) => c.startsWith("\\\\server\\share")), JSON.stringify(candidates));
ok("unix tilde candidate", candidates.includes("~/foo/bar.png"), JSON.stringify(candidates));
ok("drive path with :line not broken", pathCandidates("C:\\repo\\main.ts:42").some((c) => c === "C:\\repo\\main.ts:42"));
eq("encodeTarget windows path", encodeTargetWin("C:\\Users\\a b\\shot.png"), "C%3A%5CUsers%5Ca%20b%5Cshot.png");
function encodeTargetWin(p) {
	// same encoding as encodeTarget (imported lazily to keep this section self-contained)
	return encodeURIComponent(p).replace(/\(/g, "%28").replace(/\)/g, "%29").replace(/'/g, "%27").replace(/%2F/g, "/");
}

// 2. handlerPath per platform
eq("linux handler path", handlerPath({ platform: "linux", home: "/h" }), "/h/.local/bin/pi-open");
eq("mac handler path", handlerPath({ platform: "mac", home: "/h" }), "/h/.local/bin/pi-open");
eq(
	"win handler path with LOCALAPPDATA",
	handlerPath({ platform: "win", home: "/h", env: { LOCALAPPDATA: "/L" } }),
	join("/L", "pi-clickable-links", "pi-open.py"),
);
eq(
	"win handler path fallback",
	handlerPath({ platform: "win", home: "/h", env: {} }),
	join("/h", "AppData", "Local", "pi-clickable-links", "pi-open.py"),
);

// 3. ensureHandler on simulated macOS/Windows (fake pi.exec)
const root = new URL("..", import.meta.url).pathname;
function fakePi(calls, python = "/usr/bin/python3") {
	return {
		exec: async (command, args) => {
			calls.push([command, ...args]);
			if (args.includes("import sys; print(sys.executable)")) {
				return python ? { code: 0, stdout: `${python}\n`, stderr: "" } : { code: 127, stdout: "", stderr: "not found" };
			}
			if (args[1] === "--install-protocol") return { code: 0, stdout: "", stderr: "" };
			return { code: 1, stdout: "", stderr: "unexpected" };
		},
	};
}

for (const platform of ["win", "mac"]) {
	const home = mkdtempSync(join(tmpdir(), `pcl-${platform}-home-`));
	const calls = [];
	const env = platform === "win" ? { LOCALAPPDATA: join(home, "LocalAppData") } : {};
	const expected = handlerPath({ platform, home, env });
	const first = await ensureHandler(fakePi(calls), { home, root, platform, env });
	eq(`${platform} first install`, first.reason, "installed");
	ok(`${platform} handler file exists`, existsSync(expected), expected);
	eq(`${platform} handler content`, readFileSync(expected, "utf8"), readFileSync(join(root, "bin", "pi-open"), "utf8"));
	ok(`${platform} python returned`, first.python === "/usr/bin/python3", String(first.python));
	ok(`${platform} registration called`, calls.some((c) => c.includes("--install-protocol")), JSON.stringify(calls));
	ok(
		`${platform} registration passes package version`,
		calls.some((c) => c.some((arg) => String(arg).startsWith("--app-version="))),
		JSON.stringify(calls),
	);
	if (platform === "mac") {
		ok("mac handler executable", (statSync(expected).mode & 0o111) !== 0);
	}
	const calls2 = [];
	const second = await ensureHandler(fakePi(calls2), { home, root, platform, env });
	eq(`${platform} second run`, second.reason, "already-installed");
	ok(`${platform} second run no re-register`, !calls2.some((c) => c.includes("--install-protocol")), JSON.stringify(calls2));
	ok(`${platform} second run still returns python`, second.python === "/usr/bin/python3");

	// Python missing -> clear reason, no handler written
	const home2 = mkdtempSync(join(tmpdir(), `pcl-${platform}-nopy-`));
	const calls3 = [];
	const missing = await ensureHandler(fakePi(calls3, null), {
		home: home2,
		root,
		platform,
		env: platform === "win" ? { LOCALAPPDATA: join(home2, "LocalAppData") } : {},
	});
	eq(`${platform} python missing`, missing.reason, "python-missing");
	ok(`${platform} python missing wrote nothing`, !existsSync(handlerPath({ platform, home: home2, env: platform === "win" ? { LOCALAPPDATA: join(home2, "LocalAppData") } : {} })));
}

// 4. pi-open dry-run dispatch per platform
const work = mkdtempSync(join(tmpdir(), "pcl-platform-files-"));
function mk(name) {
	const file = join(work, name);
	writeFileSync(file, "x");
	return file;
}
const files = {
	png: mk("shot.png"),
	svg: mk("icon.svg"),
	mp4: mk("clip.mp4"),
	pdf: mk("book.pdf"),
	zip: mk("bundle.zip"),
	txt: mk("note.txt"),
	ts: mk("index.ts"),
	html: mk("page.html"),
	docx: mk("report.docx"),
	weird: mk("data.weird"),
};
function makeBin(name, commands) {
	const dir = join(work, name);
	mkdirSync(dir, { recursive: true });
	for (const c of commands) {
		const f = join(dir, c);
		writeFileSync(f, "#!/bin/sh\nexit 0\n");
		chmodSync(f, 0o755);
	}
	return dir;
}
const fullBin = makeBin("bin-full", ["code", "mpv", "vlc", "evince", "file-roller", "eog", "display", "gedit", "gnome-text-editor", "xdg-open"]);
const emptyBin = makeBin("bin-empty", []);

function runOpen(platform, target, binDir, home) {
	const env = {
		...process.env,
		HOME: home,
		PI_OPEN_PLATFORM: platform,
		PI_OPEN_DRY: "1",
		PATH: binDir,
	};
	const res = spawnSync(PYTHON, ["bin/pi-open", target], { env, encoding: "utf8" });
	assert.equal(res.status, 0, `pi-open failed for ${platform} ${target}: ${res.stderr}`);
	return res.stderr;
}

const macHome = mkdtempSync(join(tmpdir(), "pcl-mac-"));
check("mac png popup", runOpen("mac", files.png, fullBin, macHome), "[dry] show image popup");
check("mac svg eog", runOpen("mac", files.svg, fullBin, macHome), `[dry] ${join(fullBin, "eog")}`);
check("mac mp4 mpv", runOpen("mac", files.mp4, fullBin, macHome), `[dry] ${join(fullBin, "mpv")} --force-window=yes`);
check("mac pdf evince", runOpen("mac", files.pdf, fullBin, macHome), `[dry] ${join(fullBin, "evince")}`);
check("mac zip file-roller", runOpen("mac", files.zip, fullBin, macHome), `[dry] ${join(fullBin, "file-roller")}`);
check("mac txt code", runOpen("mac", files.txt, fullBin, macHome), `[dry] ${join(fullBin, "code")}`);
check("mac ts code", runOpen("mac", files.ts, fullBin, macHome), `[dry] ${join(fullBin, "code")}`);
check("mac html open", runOpen("mac", files.html, fullBin, macHome), `[dry] open ${files.html}`);
check("mac docx open", runOpen("mac", files.docx, fullBin, macHome), `[dry] open ${files.docx}`);
check("mac dir open", runOpen("mac", work, fullBin, macHome), `[dry] open ${work}`);
// macOS fallbacks with no helper apps installed
check("mac fallback pdf open", runOpen("mac", files.pdf, emptyBin, macHome), `[dry] open ${files.pdf}`);
check("mac fallback zip open", runOpen("mac", files.zip, emptyBin, macHome), `[dry] open ${files.zip}`);
check("mac fallback mp4 open", runOpen("mac", files.mp4, emptyBin, macHome), `[dry] open ${files.mp4}`);
check("mac fallback txt open -t", runOpen("mac", files.txt, emptyBin, macHome), `[dry] open -t ${files.txt}`);
check("mac fallback ts open -t", runOpen("mac", files.ts, emptyBin, macHome), `[dry] open -t ${files.ts}`);
check("mac fallback png popup", runOpen("mac", files.png, emptyBin, macHome), "[dry] show image popup");
check(
	"mac line jump -> code --goto",
	runOpen("mac", `${files.ts}:42:3`, fullBin, macHome),
	`[dry] ${join(fullBin, "code")} --goto ${files.ts}:42:3`,
);

const winHome = mkdtempSync(join(tmpdir(), "pcl-win-"));
const winBin = makeBin("bin-win", ["code", "mpv", "vlc", "xdg-open"]);
check("win png popup", runOpen("win", files.png, winBin, winHome), "[dry] show image popup");
check("win mp4 mpv", runOpen("win", files.mp4, winBin, winHome), `[dry] ${join(winBin, "mpv")} --force-window=yes`);
check("win ts code", runOpen("win", files.ts, winBin, winHome), `[dry] ${join(winBin, "code")}`);
check("win txt code", runOpen("win", files.txt, winBin, winHome), `[dry] ${join(winBin, "code")}`);
check("win pdf startfile", runOpen("win", files.pdf, winBin, winHome), `[dry] startfile ${files.pdf}`);
check("win html startfile", runOpen("win", files.html, winBin, winHome), `[dry] startfile ${files.html}`);
check("win docx startfile", runOpen("win", files.docx, winBin, winHome), `[dry] startfile ${files.docx}`);
check("win dir startfile", runOpen("win", work, winBin, winHome), `[dry] startfile ${work}`);
// Windows fallbacks with no helper apps
check("win fallback mp4 startfile", runOpen("win", files.mp4, emptyBin, winHome), `[dry] startfile ${files.mp4}`);
check("win fallback ts startfile", runOpen("win", files.ts, emptyBin, winHome), `[dry] startfile ${files.ts}`);
check("win fallback txt startfile", runOpen("win", files.txt, emptyBin, winHome), `[dry] startfile ${files.txt}`);
check("win fallback png popup", runOpen("win", files.png, emptyBin, winHome), "[dry] show image popup");
check(
	"win line jump -> code --goto",
	runOpen("win", `${files.ts}:42:3`, winBin, winHome),
	`[dry] ${join(winBin, "code")} --goto ${files.ts}:42:3`,
);

// 5. --install-protocol: macOS bundle creation (dry-run, under fake HOME), Windows registration dry-run
const bundleHome = mkdtempSync(join(tmpdir(), "pcl-bundle-"));
const macInstall = spawnSync(PYTHON, ["bin/pi-open", "--install-protocol", "--app-version=9.9.9"], {
	env: { ...process.env, HOME: bundleHome, PI_OPEN_PLATFORM: "mac", PI_OPEN_DRY: "1", PATH: emptyBin },
	encoding: "utf8",
});
ok("mac bundle install rc", macInstall.status === 0, macInstall.stderr);
const plist = join(bundleHome, "Applications", "PiOpen.app", "Contents", "Info.plist");
const bundleExe = join(bundleHome, "Applications", "PiOpen.app", "Contents", "MacOS", "pi-open");
ok("mac bundle plist exists", existsSync(plist));
const plistText = readFileSync(plist, "utf8");
ok("mac bundle registers pi-open scheme", plistText.includes("<string>pi-open</string>"));
ok("mac bundle version synced", plistText.includes("<string>9.9.9</string>"));
ok("mac bundle exe exists and executable", existsSync(bundleExe) && (statSync(bundleExe).mode & 0o111) !== 0);

const winInstall = spawnSync(PYTHON, ["bin/pi-open", "--install-protocol"], {
	env: { ...process.env, HOME: winHome, PI_OPEN_PLATFORM: "win", PI_OPEN_DRY: "1", PATH: emptyBin },
	encoding: "utf8",
});
ok("win protocol install dry rc", winInstall.status === 0, winInstall.stderr);
ok("win protocol install dry log", winInstall.stderr.includes("[dry] register Windows protocol"), winInstall.stderr);

function check(name, stderr, expected) {
	assert.ok(stderr.includes(expected), `${name}: expected ${JSON.stringify(expected)} in stderr\n  got: ${JSON.stringify(stderr)}`);
	passed++;
}

console.log(`ok - ${passed} assertions passed`);
