import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { LIMIT_MS } from "./process.ts";

/** What a session answered, by the name of the request. */
export type Answers = Readonly<Record<string, unknown>>;

/** One request: an MCP method and its parameters. */
export interface Request {
	readonly name: string;
	readonly method: string;
	readonly params: Readonly<Record<string, unknown>>;
}

/** Starts the MCP server in `cwd`, sends each request in turn and ends the server. */
export const askServer = async (
	program: string,
	requests: ReadonlyArray<Request>,
	options: { readonly cwd: string; readonly env: NodeJS.ProcessEnv },
): Promise<Answers> => {
	const preload = new URL("./fixed-date.mjs", import.meta.url).href;
	const child = spawn(process.execPath, ["--import", preload, program], {
		cwd: options.cwd,
		env: options.env,
		stdio: ["pipe", "pipe", "pipe"],
		timeout: LIMIT_MS,
		killSignal: "SIGKILL",
	});
	const stderr: Array<string> = [];
	child.stderr.setEncoding("utf8").on("data", (chunk: string) => stderr.push(chunk));
	const waiting = new Map<number, { resolve: (value: unknown) => void; reject: (cause: Error) => void }>();
	const ended = new Promise<void>((resolve) => {
		const stop = (why: string): void => {
			for (const { reject } of waiting.values()) reject(new Error(`the MCP server ${why}: ${stderr.join("").trim()}`));
			waiting.clear();
			resolve();
		};
		child.on("error", (cause) => stop(`could not run (${cause.message})`));
		child.on("close", (code, signal) => stop(`ended with ${signal ?? code}`));
	});
	child.stdin.on("error", () => undefined);
	createInterface({ input: child.stdout }).on("line", (line) => {
		const message = JSON.parse(line) as { id?: number; result?: unknown; error?: unknown };
		if (message.id === undefined) return;
		waiting.get(message.id)?.resolve(message.error === undefined ? message.result : { error: message.error });
		waiting.delete(message.id);
	});
	let next = 0;
	const ask = (method: string, params: unknown): Promise<unknown> =>
		new Promise((resolve, reject) => {
			const id = ++next;
			waiting.set(id, { resolve, reject });
			child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
		});
	try {
		await ask("initialize", {
			protocolVersion: "2025-06-18",
			capabilities: {},
			clientInfo: { name: "okfit-worlds", version: "0.0.0" },
		});
		child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);
		const answers: Record<string, unknown> = {};
		for (const request of requests) answers[request.name] = await ask(request.method, request.params);
		return answers;
	} finally {
		child.stdin.end();
		const timer = setTimeout(() => child.kill("SIGKILL"), 5000);
		await ended;
		clearTimeout(timer);
	}
};
