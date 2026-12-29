import { existsSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { git, run } from "./process.ts";
import type { Recipe } from "./recipe.ts";

const hasCommit = async (repository: string, commit: string): Promise<boolean> =>
	(await run("git", ["cat-file", "-e", `${commit}^{commit}`], { cwd: repository })).exit === 0;

/** This repository's name, whose `world/` branches a recipe may name before they are pushed. */
const OWN = "okfit-dev/integration";

/**
 * A local repository that holds the recipe's commit with its history: this one, for a `world/` branch that is here, or
 * a cached copy of the one on GitHub.
 */
export const sourceOf = async (home: string, cache: string, recipe: Recipe): Promise<string> => {
	if (recipe.repository === OWN && (await hasCommit(home, recipe.commit))) return home;
	const mirror = join(cache, "repositories", `${recipe.repository.replace("/", "--")}.git`);
	if (!existsSync(mirror)) {
		mkdirSync(mirror, { recursive: true });
		await git(mirror, ["init", "--quiet", "--bare"]);
	}
	if (!(await hasCommit(mirror, recipe.commit))) {
		await git(mirror, ["fetch", "--quiet", "--no-tags", `https://github.com/${recipe.repository}.git`, recipe.commit]);
	}
	return mirror;
};

/** Makes a repository at `target` with the recipe's commit checked out on a branch, as a fresh clone of it would be. */
export const checkOut = async (source: string, target: string, recipe: Recipe): Promise<void> => {
	rmSync(target, { recursive: true, force: true });
	mkdirSync(target, { recursive: true });
	await git(target, ["init", "--quiet", "--initial-branch", recipe.branch]);
	await git(target, ["fetch", "--quiet", "--no-tags", source, recipe.commit]);
	await git(target, ["-c", "core.autocrlf=false", "reset", "--quiet", "--hard", recipe.commit]);
	await git(target, ["remote", "add", "origin", `https://github.com/${recipe.repository}.git`]);
};

/** Installs the project's npm packages from its lockfile, without their scripts. */
export const installPackages = async (project: string): Promise<void> => {
	const result = await run("npm", ["ci", "--ignore-scripts", "--no-audit", "--no-fund"], {
		cwd: project,
		limit: 600_000,
	});
	if (result.exit !== 0) throw new Error(`could not install the project's packages: ${result.stderr.trim()}`);
};

/** Every change in the project since it was checked out, new files included, as the lines of a diff. */
export const changesIn = async (project: string): Promise<ReadonlyArray<string>> => {
	await git(project, ["add", "--all"]);
	const diff = await git(project, ["diff", "--cached", "--no-color", "--no-ext-diff", "--find-renames", "HEAD"]);
	return diff === "" ? [] : diff.replace(/\n$/, "").split("\n");
};
