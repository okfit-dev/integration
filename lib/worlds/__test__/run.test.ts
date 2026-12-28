import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { askServer } from "../mcp.ts";
import { run } from "../process.ts";
import type { Recipe } from "../recipe.ts";
import { runWorld } from "../world.ts";

const area = mkdtempSync(join(tmpdir(), "worlds-test-"));
after(() => rmSync(area, { recursive: true, force: true }));

const file = (name: string, text: string): string => {
	const path = join(area, name);
	writeFileSync(path, text);
	return path;
};

/** Prints where, when and as whom it runs, and writes a file when told to. */
const cli = file(
	"cli.mjs",
	`import { writeFileSync } from "node:fs";
if (process.argv[2] === "write") writeFileSync("new.md", "new\\n");
console.log(JSON.stringify({ cwd: process.cwd(), now: process.env.OKFIT_NOW, secret: process.env.WORLDS_TEST ?? null }));
process.exitCode = 3;
`,
);

/** Answers every request with the time it believes it is. */
const mcp = file(
	"mcp.mjs",
	`import { createInterface } from "node:readline";
createInterface({ input: process.stdin }).on("line", (line) => {
	const { id, method } = JSON.parse(line);
	if (id !== undefined) console.log(JSON.stringify({ jsonrpc: "2.0", id, result: { method, now: new Date().toISOString() } }));
});
`,
);

const source = join(area, "source");
execFileSync("git", ["init", "--quiet", source]);
writeFileSync(join(source, "a.md"), "a\n");
const git = (...args: ReadonlyArray<string>): string =>
	execFileSync("git", ["-c", "user.name=T", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], {
		cwd: source,
		encoding: "utf8",
	}).trim();
git("add", "a.md");
git("commit", "--quiet", "--no-verify", "-m", "one");

const recipe: Recipe = {
	description: "A test.",
	repository: "okfit-dev/none",
	branch: "main",
	commit: git("rev-parse", "HEAD"),
	now: "2026-12-28T00:00:00.000Z",
	reads: { read: ["read"] },
	writes: { write: ["write"] },
	tools: {},
};
const build = { label: "test", cli, mcp };

describe("runWorld", () => {
	it("reports the exit code, the output and the changes, with the fixed time and nothing of the person's", async () => {
		process.env.WORLDS_TEST = "leaked";
		const reports = await runWorld(recipe, source, build);
		const stdout = { cwd: "<project>", now: recipe.now, secret: null };
		assert.deepEqual(reports.get("read.json"), { command: "okfit read", exit: 3, stdout, stderr: [] });
		const write = reports.get("write.json") as { stdout: unknown; changes: ReadonlyArray<string> };
		assert.deepEqual(write.stdout, stdout);
		assert.ok(write.changes.includes("+new"));
		assert.deepEqual(reports.get("mcp-tools.json"), { method: "tools/list", now: recipe.now });
	});
	it("fails when a command listed as a read changes a file", async () => {
		await assert.rejects(runWorld({ ...recipe, reads: { read: ["write"] } }, source, build), /changed files/);
	});
});

describe("run", () => {
	it("ends a program that hangs, and says so", async () => {
		const hang = file("hang.mjs", "setInterval(() => {}, 1000);\n");
		await assert.rejects(run(process.execPath, [hang], { cwd: area, limit: 300 }), /ended by SIGKILL/);
	});
});

describe("askServer", () => {
	it("rejects with what the server said when it ends before it answers", async () => {
		const broken = file("broken.mjs", 'console.error("no config"); process.exit(1);\n');
		await assert.rejects(
			askServer(broken, [], { cwd: area, env: { PATH: process.env.PATH, OKFIT_NOW: recipe.now } }),
			/ended with 1: no config/,
		);
	});
});
