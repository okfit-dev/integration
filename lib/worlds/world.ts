import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Build } from "./build.ts";
import type { Request } from "./mcp.ts";
import { askServer } from "./mcp.ts";
import { normalize, parseOutput, readAnswer } from "./normalize.ts";
import { isolatedEnv, run } from "./process.ts";
import { changesIn, checkOut, installPackages } from "./project.ts";
import type { Recipe } from "./recipe.ts";

/** Runs `work` over `items`, at most `width` at a time. */
const each = async <A>(items: ReadonlyArray<A>, width: number, work: (item: A) => Promise<void>): Promise<void> => {
	const queue = [...items];
	const worker = async (): Promise<void> => {
		for (let item = queue.shift(); item !== undefined; item = queue.shift()) await work(item);
	};
	await Promise.all(Array.from({ length: Math.min(width, items.length) }, worker));
};

/** How many programs run at once. */
const WIDTH = 4;

/** Runs a world on a build and returns its reports, by file name. */
export const runWorld = async (recipe: Recipe, source: string, build: Build): Promise<ReadonlyMap<string, unknown>> => {
	const area = realpathSync(mkdtempSync(join(tmpdir(), "okfit-world-")));
	const reports = new Map<string, unknown>();
	const env = isolatedEnv(join(area, "home"), recipe.now);
	const project = join(area, "project");
	const makeProject = async (target: string): Promise<void> => {
		await checkOut(source, target, recipe);
		if (recipe.packages) await installPackages(target);
	};
	const command = async (args: ReadonlyArray<string>, cwd: string): Promise<Record<string, unknown>> => {
		const result = await run(process.execPath, [build.cli, ...args], { cwd, env });
		return {
			command: ["okfit", ...args].join(" "),
			exit: result.exit,
			stdout: normalize(parseOutput(result.stdout), [cwd]),
			stderr: normalize(parseOutput(result.stderr), [cwd]),
		};
	};
	try {
		await makeProject(project);
		for (const [name, args] of Object.entries(recipe.setup)) reports.set(`${name}.json`, await command(args, project));
		await each(Object.entries(recipe.reads), WIDTH, async ([name, args]) => {
			reports.set(`${name}.json`, await command(args, project));
		});
		const requests: ReadonlyArray<Request> = [
			{ name: "mcp-tools", method: "tools/list", params: {} },
			{ name: "mcp-resources", method: "resources/list", params: {} },
			{ name: "mcp-resource-templates", method: "resources/templates/list", params: {} },
			{ name: "mcp-prompts", method: "prompts/list", params: {} },
			...Object.entries(recipe.tools).map(([name, call]) => ({
				name,
				method: "tools/call",
				params: { name: call.tool, arguments: call.arguments },
			})),
		];
		const answers = await askServer(build.mcp, requests, { cwd: project, env });
		for (const [name, answer] of Object.entries(answers))
			reports.set(`${name}.json`, normalize(readAnswer(answer), [project]));
		const changed = await changesIn(project);
		if (changed.length > 0) {
			throw new Error(`a command listed under "setup" or "reads" changed files:\n${changed.join("\n")}`);
		}
		await each(Object.entries(recipe.writes), WIDTH, async ([name, args]) => {
			const copy = join(area, `write-${name}`);
			await makeProject(copy);
			const report = await command(args, copy);
			reports.set(`${name}.json`, { ...report, changes: await changesIn(copy) });
		});
		return reports;
	} finally {
		rmSync(area, { recursive: true, force: true });
	}
};

/** Writes reports as files into an emptied directory. */
export const writeReports = (directory: string, reports: ReadonlyMap<string, unknown>): void => {
	rmSync(directory, { recursive: true, force: true });
	mkdirSync(directory, { recursive: true });
	for (const [name, report] of reports) {
		writeFileSync(join(directory, name), `${JSON.stringify(report, null, "\t")}\n`);
	}
};
