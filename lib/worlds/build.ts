import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { run } from "./process.ts";
import type { Baseline } from "./recipe.ts";

/** The okfit under test: the two programs a world runs. */
export interface Build {
	readonly label: string;
	readonly cli: string;
	readonly mcp: string;
}

/** Installs one published package on its own, as a user's machine would have it, and returns the package's directory. */
const install = async (cache: string, name: string, version: string): Promise<string> => {
	const home = join(cache, "packages", `${name.replace("@", "").replace("/", "-")}-${version}`);
	const installed = join(home, "node_modules", ...name.split("/"));
	if (existsSync(installed)) return installed;
	const staging = `${home}.partial`;
	rmSync(staging, { recursive: true, force: true });
	mkdirSync(staging, { recursive: true });
	writeFileSync(join(staging, "package.json"), `${JSON.stringify({ private: true })}\n`);
	const result = await run(
		"npm",
		["install", "--ignore-scripts", "--no-audit", "--no-fund", "--save-exact", `${name}@${version}`],
		{ cwd: staging, limit: 600_000 },
	);
	if (result.exit !== 0) throw new Error(`could not install ${name}@${version}: ${result.stderr.trim()}`);
	renameSync(staging, home);
	return installed;
};

/** The programs of two published versions. */
export const publishedBuild = async (cache: string, versions: Baseline): Promise<Build> => {
	const [cli, mcp] = await Promise.all([
		install(cache, "@okfit/cli", versions.cli),
		install(cache, "@okfit/mcp", versions.mcp),
	]);
	return {
		label: `@okfit/cli ${versions.cli}, @okfit/mcp ${versions.mcp}`,
		cli: join(cli, "bin", "okfit.js"),
		mcp: join(mcp, "bin", "okfit-mcp.js"),
	};
};

/** Packages okfit uses only when it finds them. A published install has none, so a copied build gets none either. */
const OPTIONAL = new Set(["@betterleaks"]);

/**
 * The programs built in an okfit checkout (`pnpm build` there first). Each package is copied out and given links to the
 * checkout's dependencies, so it finds what a published install would and not what the checkout happens to have.
 */
export const checkoutBuild = (cache: string, path: string): Build => {
	const root = resolve(path);
	const program = (name: string, file: string): string => {
		const built = join(root, "packages", name, "dist", "prod", "npm", "pkg");
		if (!existsSync(join(built, "bin", file))) {
			throw new Error(`${join(built, "bin", file)} does not exist: run "pnpm build" in ${root} first`);
		}
		const copy = join(cache, "checkout", name);
		rmSync(copy, { recursive: true, force: true });
		cpSync(built, copy, { recursive: true, filter: (source) => basename(source) !== "node_modules" });
		const dependencies = join(root, "packages", name, "node_modules");
		mkdirSync(join(copy, "node_modules"));
		for (const entry of readdirSync(dependencies)) {
			if (entry.startsWith(".") || OPTIONAL.has(entry)) continue;
			symlinkSync(join(dependencies, entry), join(copy, "node_modules", entry));
		}
		return join(copy, "bin", file);
	};
	return { label: root, cli: program("cli", "okfit.js"), mcp: program("mcp", "okfit-mcp.js") };
};
