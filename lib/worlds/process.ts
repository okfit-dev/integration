import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** What a finished program left. */
export interface Finished {
	readonly exit: number;
	readonly stdout: string;
	readonly stderr: string;
}

/** How long one program may run. A command that hangs is a failure, not a wait. */
export const LIMIT_MS = 120_000;

/** Runs a program to its end. Rejects when it cannot start, is ended by a signal or runs past {@link LIMIT_MS}. */
export const run = (
	command: string,
	args: ReadonlyArray<string>,
	options: { readonly cwd: string; readonly env?: NodeJS.ProcessEnv; readonly limit?: number },
): Promise<Finished> =>
	new Promise((resolve, reject) => {
		const child = spawn(command, args, {
			cwd: options.cwd,
			env: options.env ?? process.env,
			stdio: ["ignore", "pipe", "pipe"],
			timeout: options.limit ?? LIMIT_MS,
			killSignal: "SIGKILL",
		});
		const stdout: Array<Buffer> = [];
		const stderr: Array<Buffer> = [];
		child.stdout.on("data", (chunk: Buffer) => stdout.push(chunk));
		child.stderr.on("data", (chunk: Buffer) => stderr.push(chunk));
		child.on("error", reject);
		child.on("close", (code, signal) => {
			if (code === null) reject(new Error(`${command} ${args.join(" ")} was ended by ${signal}`));
			else {
				resolve({
					exit: code,
					stdout: Buffer.concat(stdout).toString("utf8"),
					stderr: Buffer.concat(stderr).toString("utf8"),
				});
			}
		});
	});

/** Runs git and returns what it printed. Rejects on any exit code but 0. */
export const git = async (cwd: string, args: ReadonlyArray<string>, env?: NodeJS.ProcessEnv): Promise<string> => {
	const result = await run("git", args, env === undefined ? { cwd } : { cwd, env });
	if (result.exit !== 0) throw new Error(`git ${args.join(" ")} failed: ${result.stderr.trim()}`);
	return result.stdout;
};

/**
 * The environment of the program under test: nothing of the person's but `PATH`. A home of its own holds no okfit
 * config, no grants and one git identity, so a report does not depend on the machine.
 */
export const isolatedEnv = (home: string, now: string): NodeJS.ProcessEnv => {
	mkdirSync(home, { recursive: true });
	const config = join(home, "gitconfig");
	writeFileSync(config, "[user]\n\tname = World\n\temail = world@example.com\n[core]\n\tautocrlf = false\n");
	return {
		PATH: process.env.PATH,
		HOME: home,
		XDG_CONFIG_HOME: join(home, "config"),
		XDG_CACHE_HOME: join(home, "cache"),
		XDG_DATA_HOME: join(home, "data"),
		XDG_STATE_HOME: join(home, "state"),
		GIT_CONFIG_GLOBAL: config,
		GIT_CONFIG_NOSYSTEM: "1",
		GIT_TERMINAL_PROMPT: "0",
		NO_COLOR: "1",
		TZ: "UTC",
		LANG: "en_US.UTF-8",
		OKFIT_NOW: now,
	};
};
