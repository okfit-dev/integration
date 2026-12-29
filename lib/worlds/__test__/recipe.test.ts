import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, it } from "node:test";
import { decodeRecipe, listWorlds, readRecipe } from "../recipe.ts";

const recipe = {
	description: "A project.",
	repository: "okfit-dev/okfit",
	branch: "main",
	commit: "a".repeat(40),
	now: "2026-12-28T00:00:00Z",
};

describe("decodeRecipe", () => {
	it("fills in the tables a recipe leaves out", () => {
		assert.deepEqual(decodeRecipe(recipe), {
			...recipe,
			packages: false,
			setup: {},
			reads: {},
			writes: {},
			tools: {},
		});
	});
	for (const command of [
		["verify", "a"],
		["trust", "--yes"],
		["untrust"],
		["stale", "--verify"],
		["--agent", "verify", "a"],
	]) {
		it(`refuses "${command.join(" ")}", which only a person runs`, () => {
			assert.throws(() => decodeRecipe({ ...recipe, writes: { w: command } }), /only a person runs/);
			assert.throws(() => decodeRecipe({ ...recipe, reads: { r: command } }), /only a person runs/);
			assert.throws(() => decodeRecipe({ ...recipe, setup: { s: command } }), /only a person runs/);
		});
	}
	it("refuses a short commit, a report name that is a path, a repeated name and an unknown key", () => {
		assert.throws(() => decodeRecipe({ ...recipe, commit: "469e7367" }), /full commit hash/);
		assert.throws(() => decodeRecipe({ ...recipe, reads: { "../x": ["validate"] } }), /not a report name/);
		assert.throws(
			() => decodeRecipe({ ...recipe, reads: { a: ["lint"] }, writes: { a: ["sync"] } }),
			/names two reports/,
		);
		assert.throws(
			() => decodeRecipe({ ...recipe, setup: { a: ["plugins", "install"] }, reads: { a: ["lint"] } }),
			/names two reports/,
		);
		assert.throws(() => decodeRecipe({ ...recipe, packages: "npm" }), /"packages" must be true or false/);
		assert.throws(() => decodeRecipe({ ...recipe, read: {} }), /unknown key "read"/);
	});
	it("reads every recipe of this repository", () => {
		const worlds = join(import.meta.dirname, "..", "..", "..", "worlds");
		const names = listWorlds(worlds);
		assert.ok(names.length > 0);
		for (const name of names) assert.ok(readRecipe(worlds, name).description.length > 0);
	});
});
