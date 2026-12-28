import { isDeepStrictEqual } from "node:util";

/** Fields that name the program and not what it found. Their values change with every release. */
const VERSION_FIELDS = new Set(["okfit_version", "engine_version", "cli_version", "distribution"]);

/** Replaces the project's path in `text`, in each spelling a program may print it. */
export const withoutRoots = (text: string, roots: ReadonlyArray<string>): string =>
	[...roots].sort((a, b) => b.length - a.length).reduce((result, root) => result.replaceAll(root, "<project>"), text);

/**
 * A report without what differs between machines and releases. Only the project's path and the values of the version
 * fields are set aside: a field that is new, gone or renamed is still a difference.
 */
export const normalize = (value: unknown, roots: ReadonlyArray<string>): unknown => {
	if (typeof value === "string") return withoutRoots(value, roots);
	if (Array.isArray(value)) return value.map((item) => normalize(item, roots));
	if (typeof value === "object" && value !== null) {
		return Object.fromEntries(
			Object.entries(value).map(([key, item]) => [
				withoutRoots(key, roots),
				VERSION_FIELDS.has(key) ? "<version>" : normalize(item, roots),
			]),
		);
	}
	return value;
};

/** What a program printed: the value when it is JSON, else its lines, so that a difference reads line by line. */
export const parseOutput = (text: string): unknown => {
	const trimmed = text.trim();
	if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
		try {
			return JSON.parse(trimmed);
		} catch {
			// Not JSON after all: a human report may start with a bracket.
		}
	}
	const lines = text.split("\n");
	if (lines.at(-1) === "") lines.pop();
	return lines;
};

/**
 * An MCP answer whose text blocks are read as what they hold. A tool sends its result twice, as data and as the same data
 * in text, so the text is kept only when it says something else.
 */
export const readAnswer = (answer: unknown): unknown => {
	if (typeof answer !== "object" || answer === null || !("content" in answer) || !Array.isArray(answer.content)) {
		return answer;
	}
	const structured = "structuredContent" in answer ? answer.structuredContent : undefined;
	const content = answer.content.map((block: unknown) => {
		if (typeof block !== "object" || block === null || !("text" in block) || typeof block.text !== "string")
			return block;
		const text = parseOutput(block.text);
		return { ...block, text: isDeepStrictEqual(text, structured) ? "<structuredContent>" : text };
	});
	return { ...answer, content };
};
