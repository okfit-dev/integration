import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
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
	`import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const steps = join(process.env.HOME, "steps");
if (process.argv[2] === "step") appendFileSync(steps, process.argv[3]);
if (process.argv[2] === "seen") {
	console.log(existsSync(steps) ? readFileSync(steps, "utf8") : "nothing");
	console.log(existsSync("node_modules/dep/package.json") ? "installed" : "not installed");
	process.exit(0);
}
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
	packages: false,
	setup: {},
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
	it("fails when a command listed as a read or as setup changes a file", async () => {
		await assert.rejects(runWorld({ ...recipe, reads: { read: ["write"] } }, source, build), /changed files/);
		await assert.rejects(runWorld({ ...recipe, setup: { set: ["write"] } }, source, build), /changed files/);
	});
	it("runs the setup in order before everything else, and reports it", async () => {
		const setup = { before: ["seen"], first: ["step", "1"], second: ["step", "2"] };
		const reports = await runWorld(
			{ ...recipe, setup, reads: { read: ["seen"] }, writes: { write: ["seen"] } },
			source,
			build,
		);
		const stdout = (name: string): unknown => (reports.get(name) as { stdout: unknown }).stdout;
		assert.deepEqual(stdout("before.json"), ["nothing", "not installed"]);
		assert.deepEqual(stdout("read.json"), ["12", "not installed"]);
		assert.deepEqual(stdout("write.json"), ["12", "not installed"]);
		assert.ok(reports.has("first.json") && reports.has("second.json"));
	});
	it("installs the project's packages in every copy of it", async () => {
		writeFileSync(join(source, ".gitignore"), "node_modules/\n");
		mkdirSync(join(source, "dep"));
		writeFileSync(join(source, "dep", "package.json"), '{ "name": "dep", "version": "1.0.0" }\n');
		writeFileSync(join(source, "package.json"), '{ "name": "p", "dependencies": { "dep": "file:dep" } }\n');
		execFileSync("npm", ["install", "--package-lock-only", "--no-audit", "--no-fund"], {
			cwd: source,
			stdio: "ignore",
		});
		git("add", "--all");
		git("commit", "--quiet", "--no-verify", "-m", "two");
		const reports = await runWorld(
			{
				...recipe,
				commit: git("rev-parse", "HEAD"),
				packages: true,
				setup: { set: ["seen"] },
				reads: { read: ["seen"] },
				writes: { write: ["seen"] },
			},
			source,
			build,
		);
		for (const name of ["set.json", "read.json", "write.json"]) {
			assert.deepEqual((reports.get(name) as { stdout: unknown }).stdout, ["nothing", "installed"], name);
		}
		assert.deepEqual((reports.get("write.json") as { changes: unknown }).changes, []);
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
