import { existsSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { checkoutBuild, publishedBuild } from "./build.ts";
import { run } from "./process.ts";
import { sourceOf } from "./project.ts";
import { listWorlds, readBaseline, readRecipe } from "./recipe.ts";
import { runWorld, writeReports } from "./world.ts";

const USAGE = `Usage: pnpm worlds <check|record|list> [world...] [options]

  check     run each world and compare its reports with worlds/<world>/expected
  record    write worlds/<world>/expected from the baseline versions
  list      name each world and what it shows

Options of check (default: the baseline versions in worlds/baseline.json)
  --cli <version>      the published @okfit/cli to run
  --mcp <version>      the published @okfit/mcp to run
  --checkout <path>    the programs built in an okfit checkout
  --full               print every difference, not the first 60 lines of each world
`;

const SHOWN_LINES = 60;

const home = resolve(import.meta.dirname, "..", "..");
const worlds = join(home, "worlds");
const cache = join(home, ".cache", "worlds");

const main = async (): Promise<number> => {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: {
			cli: { type: "string" },
			mcp: { type: "string" },
			checkout: { type: "string" },
			full: { type: "boolean", default: false },
			help: { type: "boolean", short: "h", default: false },
		},
	});
	const [action, ...named] = positionals;
	if (values.help) {
		process.stdout.write(USAGE);
		return 0;
	}
	if (action !== "check" && action !== "record" && action !== "list") {
		process.stderr.write(USAGE);
		return 2;
	}
	const known = listWorlds(worlds);
	const unknown = named.filter((name) => !known.includes(name));
	if (unknown.length > 0) throw new Error(`no world named ${unknown.join(", ")}; there are ${known.join(", ")}`);
	const chosen = named.length > 0 ? known.filter((name) => named.includes(name)) : known;
	if (action === "list") {
		for (const name of chosen) process.stdout.write(`${name}: ${readRecipe(worlds, name).description}\n`);
		return 0;
	}
	const picksVersion = values.cli !== undefined || values.mcp !== undefined;
	if (action === "record" && (picksVersion || values.checkout !== undefined)) {
		throw new Error("record always runs the versions in worlds/baseline.json: change them there");
	}
	if (picksVersion && values.checkout !== undefined)
		throw new Error("--checkout names both programs: drop --cli and --mcp");
	const baseline = readBaseline(worlds);
	const build =
		values.checkout === undefined
			? await publishedBuild(cache, { cli: values.cli ?? baseline.cli, mcp: values.mcp ?? baseline.mcp })
			: checkoutBuild(cache, values.checkout);
	process.stdout.write(`${action === "record" ? "Recording" : "Checking"} ${build.label}\n`);
	let differing = 0;
	for (const name of chosen) {
		const recipe = readRecipe(worlds, name);
		const started = performance.now();
		const reports = await runWorld(recipe, await sourceOf(home, cache, recipe), build);
		const took = `${reports.size} reports, ${((performance.now() - started) / 1000).toFixed(1)} s`;
		const expected = join(worlds, name, "expected");
		if (action === "record") {
			writeReports(expected, reports);
			process.stdout.write(`recorded ${name} (${took})\n`);
			continue;
		}
		if (!existsSync(expected)) throw new Error(`${name} has no expected reports: run "pnpm worlds record ${name}"`);
		const actual = join(cache, "actual", name);
		writeReports(actual, reports);
		const diff = await run(
			"git",
			["diff", "--no-index", "--no-color", "--no-ext-diff", relative(home, expected), relative(home, actual)],
			{ cwd: home },
		);
		if (diff.exit === 0) {
			process.stdout.write(`same ${name} (${took})\n`);
			continue;
		}
		if (diff.exit !== 1) throw new Error(`could not compare ${name}: ${diff.stderr.trim()}`);
		differing += 1;
		const lines = diff.stdout.trimEnd().split("\n");
		const shown = values.full ? lines : lines.slice(0, SHOWN_LINES);
		process.stdout.write(`DIFFERENT ${name} (${took})\n${shown.join("\n")}\n`);
		if (shown.length < lines.length) {
			process.stdout.write(`... ${lines.length - shown.length} more lines: use --full, or see ${actual}\n`);
		}
	}
	return differing > 0 ? 1 : 0;
};

main().then(
	(code) => {
		process.exitCode = code;
	},
	(cause: unknown) => {
		process.stderr.write(`${cause instanceof Error ? cause.message : String(cause)}\n`);
		process.exitCode = 2;
	},
);
