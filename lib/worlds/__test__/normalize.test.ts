import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalize, parseOutput, readAnswer } from "../normalize.ts";

describe("normalize", () => {
	it("sets aside the project's path in values and keys, the longest spelling first", () => {
		assert.deepEqual(normalize({ "/p/a/x": ["at /p/a/okf", "/p"] }, ["/p", "/p/a"]), {
			"<project>/x": ["at <project>/okf", "<project>"],
		});
	});
	it("sets aside a version's value and keeps its key, so a renamed field is a difference", () => {
		assert.deepEqual(normalize({ okfit_version: "1", version: "1" }, []), { okfit_version: "<version>", version: "1" });
	});
	it("keeps every other field", () => {
		const report = { codes: [{ code: "stale", count: 2, fix: null }], ok: true };
		assert.deepEqual(normalize(report, ["/p"]), report);
	});
});

describe("parseOutput", () => {
	it("reads JSON, and anything else line by line", () => {
		assert.deepEqual(parseOutput('{"a":1}\n'), { a: 1 });
		assert.deepEqual(parseOutput("[not json\nat all\n"), ["[not json", "at all"]);
		assert.deepEqual(parseOutput(""), []);
	});
});

describe("readAnswer", () => {
	it("drops a text block only when it repeats the data", () => {
		const block = (text: string): unknown => ({ content: [{ type: "text", text }], structuredContent: { a: 1 } });
		assert.deepEqual(readAnswer(block('{"a":1}')), {
			content: [{ type: "text", text: "<structuredContent>" }],
			structuredContent: { a: 1 },
		});
		assert.deepEqual(readAnswer(block('{"a":2}')), {
			content: [{ type: "text", text: { a: 2 } }],
			structuredContent: { a: 1 },
		});
	});
	it("reads the text of a failed call, which has no data", () => {
		assert.deepEqual(readAnswer({ isError: true, content: [{ type: "text", text: "No.\nTry again." }] }), {
			isError: true,
			content: [{ type: "text", text: ["No.", "Try again."] }],
		});
	});
});
