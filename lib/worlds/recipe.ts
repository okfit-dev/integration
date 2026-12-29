import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** One call of an MCP tool. */
export interface ToolCall {
	readonly tool: string;
	readonly arguments: Readonly<Record<string, unknown>>;
}

/** What a world is: a project at one commit, and what to run on it. */
export interface Recipe {
	/** What the world shows, in one or two sentences. */
	readonly description: string;
	/** `owner/name` on GitHub. This repository's own `world/` branches are named the same way. */
	readonly repository: string;
	/** The branch the commit is on. Informational: the commit decides. */
	readonly branch: string;
	/** The full hash of the commit the project is checked out at. */
	readonly commit: string;
	/** The instant every program is told it is. */
	readonly now: string;
	/** Whether the project's own npm packages are installed, from its lockfile and without their scripts. */
	readonly packages: boolean;
	/**
	 * okfit commands run one after another before everything else, by the name of their report. They may fill okfit's
	 * cache, which the commands after them share, and must leave the project as it is.
	 */
	readonly setup: Readonly<Record<string, ReadonlyArray<string>>>;
	/** okfit commands that must leave the project as it is, by the name of their report. */
	readonly reads: Readonly<Record<string, ReadonlyArray<string>>>;
	/** okfit commands that change files, each run in a copy of its own, by the name of their report. */
	readonly writes: Readonly<Record<string, ReadonlyArray<string>>>;
	/** MCP tool calls, by the name of their report. */
	readonly tools: Readonly<Record<string, ToolCall>>;
}

/** The versions `expected/` was recorded from. */
export interface Baseline {
	readonly cli: string;
	readonly mcp: string;
}

/** Only a person attests or grants, so a recipe that asks for one of these is refused. */
const PERSON_ONLY = new Set(["verify", "trust", "untrust"]);

const NAME = /^[a-z0-9][a-z0-9-]*$/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

const isStrings = (value: unknown): value is ReadonlyArray<string> =>
	Array.isArray(value) && value.every((item) => typeof item === "string");

/** Reads a recipe, or throws with every problem it has. */
export const decodeRecipe = (input: unknown): Recipe => {
	const problems: Array<string> = [];
	if (!isRecord(input)) throw new Error("a recipe is a JSON object");
	const known = new Set([
		"description",
		"repository",
		"branch",
		"commit",
		"now",
		"packages",
		"setup",
		"reads",
		"writes",
		"tools",
	]);
	for (const key of Object.keys(input)) if (!known.has(key)) problems.push(`unknown key "${key}"`);
	for (const key of ["description", "repository", "branch", "commit", "now"]) {
		if (typeof input[key] !== "string" || input[key] === "") problems.push(`"${key}" must be a string`);
	}
	if (typeof input.repository === "string" && !/^[\w.-]+\/[\w.-]+$/.test(input.repository)) {
		problems.push('"repository" must be owner/name');
	}
	if (typeof input.commit === "string" && !/^[0-9a-f]{40}$/.test(input.commit)) {
		problems.push('"commit" must be a full commit hash');
	}
	if (typeof input.now === "string" && Number.isNaN(Date.parse(input.now))) problems.push('"now" must be an instant');
	if (input.packages !== undefined && typeof input.packages !== "boolean") {
		problems.push('"packages" must be true or false');
	}
	const names = new Set<string>();
	const name = (key: string): void => {
		if (!NAME.test(key)) problems.push(`"${key}" is not a report name`);
		if (names.has(key)) problems.push(`"${key}" names two reports`);
		names.add(key);
	};
	for (const table of ["setup", "reads", "writes"]) {
		const commands = input[table] ?? {};
		if (!isRecord(commands)) {
			problems.push(`"${table}" must be a table of commands`);
			continue;
		}
		for (const [key, command] of Object.entries(commands)) {
			name(key);
			if (!isStrings(command) || command.length === 0) problems.push(`${table}.${key} must be a list of arguments`);
			else if (command.some((argument) => PERSON_ONLY.has(argument) || argument === "--verify")) {
				problems.push(`${table}.${key}: only a person runs "${command.join(" ")}"`);
			}
		}
	}
	const tools = input.tools ?? {};
	if (!isRecord(tools)) problems.push('"tools" must be a table of tool calls');
	else {
		for (const [key, call] of Object.entries(tools)) {
			name(key);
			if (!isRecord(call) || typeof call.tool !== "string" || !isRecord(call.arguments)) {
				problems.push(`tools.${key} must have a "tool" and "arguments"`);
			}
		}
	}
	if (problems.length > 0) throw new Error(problems.join("; "));
	return { packages: false, setup: {}, reads: {}, writes: {}, tools: {}, ...input } as unknown as Recipe;
};

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));

/** Reads the recipe of a world. */
export const readRecipe = (worlds: string, world: string): Recipe => {
	try {
		return decodeRecipe(readJson(join(worlds, world, "world.json")));
	} catch (cause) {
		throw new Error(`worlds/${world}/world.json: ${(cause as Error).message}`, { cause });
	}
};

/** The names of the worlds, in order. */
export const listWorlds = (worlds: string): ReadonlyArray<string> =>
	readdirSync(worlds, { withFileTypes: true })
		.filter((entry) => entry.isDirectory())
		.map((entry) => entry.name)
		.sort();

/** The versions the expected reports come from. */
export const readBaseline = (worlds: string): Baseline => readJson(join(worlds, "baseline.json")) as Baseline;
