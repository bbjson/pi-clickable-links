// Tests for the self-healing setup path: uses a throwaway HOME and a real shell.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { ensureHandler, hyperlinksEnabled } from "../src/open-links.ts";

const run = promisify(execFile);
let passed = 0;

const pi = {
  exec: async (command, args, options = {}) => {
    try {
      const { stdout, stderr } = await run(command, args, { timeout: options.timeout ?? 10_000 });
      return { code: 0, stdout, stderr };
    } catch (error) {
      return { code: error.code ?? 1, stdout: "", stderr: String(error.message ?? error) };
    }
  },
};

const home = mkdtempSync(join(tmpdir(), "pcl-home-"));
const root = new URL("..", import.meta.url).pathname;

// 1. missing handler gets installed from this checkout
const first = await ensureHandler(pi, { home, root });
assert.equal(first.reason, "installed", `unexpected: ${JSON.stringify(first)}`);
assert.ok(existsSync(join(home, ".local", "bin", "pi-open")), "handler should exist now");
passed++;

// 2. second run is a no-op
const second = await ensureHandler(pi, { home, root });
assert.equal(second.reason, "already-installed");
passed++;

// 2b. an outdated handler is refreshed automatically
const handlerPath = join(home, ".local", "bin", "pi-open");
const { readFileSync, writeFileSync: writeSync } = await import("node:fs");
writeSync(handlerPath, "#!/usr/bin/env python3\n# old handler\n");
const updated = await ensureHandler(pi, { home, root });
assert.equal(updated.reason, "updated", `unexpected: ${JSON.stringify(updated)}`);
assert.ok(readFileSync(handlerPath, "utf8").includes("pi-open://copy"), "new handler installed");
passed++;

// 3. hyperlinksEnabled() reads settings.json
assert.equal(hyperlinksEnabled(home), false, "no settings -> disabled");
passed++;

const { mkdirSync, writeFileSync } = await import("node:fs");
mkdirSync(join(home, ".pi", "agent"), { recursive: true });
writeFileSync(join(home, ".pi", "agent", "settings.json"), JSON.stringify({ terminal: { hyperlinks: true } }));
assert.equal(hyperlinksEnabled(home), true, "explicit true -> enabled");
passed++;

console.log(`ok - ${passed} assertions passed`);
