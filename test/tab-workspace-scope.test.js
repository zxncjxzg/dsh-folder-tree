import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../client/client.js", import.meta.url), "utf8");

function extractFunction(name) {
	const start = source.indexOf(`function ${name}(`);
	assert.notEqual(start, -1, `missing ${name}`);
	let depth = 0;
	let seenBrace = false;
	for (let index = start; index < source.length; index += 1) {
		if (source[index] === "{") {
			depth += 1;
			seenBrace = true;
		} else if (source[index] === "}") {
			depth -= 1;
			if (seenBrace && depth === 0) return source.slice(start, index + 1);
		}
	}
	throw new Error(`unterminated ${name}`);
}

const {
	workspaceFilterOptionsForTab,
	isWorkspaceFilterInScope
} = new Function(`${extractFunction("workspaceFilterOptionsForTab")}\n${extractFunction("isWorkspaceFilterInScope")}\nreturn { workspaceFilterOptionsForTab, isWorkspaceFilterInScope };`)();

const workspaces = [
	{ workspaceId: "a", title: "A" },
	{ workspaceId: "b", title: "B" },
	{ workspaceId: "c", title: "C" }
];
const hasUngrouped = true;

test("workspace filter offers every workspace when the tab has no workspace condition", () => {
	for (const activeTab of [null, { workspaces: [] }]) {
		const options = workspaceFilterOptionsForTab(activeTab, workspaces, hasUngrouped);
		assert.deepEqual(options.workspaces, workspaces);
		assert.equal(options.hasUngrouped, true);
	}
});

test("workspace filter only offers the workspaces selected by the active tab", () => {
	const options = workspaceFilterOptionsForTab({ workspaces: ["a", "c"] }, workspaces, hasUngrouped);
	assert.deepEqual(options.workspaces.map((workspace) => workspace.workspaceId), ["a", "c"]);
	assert.equal(options.hasUngrouped, false);
});

test("ungrouped is offered only when both the active tab and the account allow it", () => {
	const tabAllows = workspaceFilterOptionsForTab({ workspaces: ["a", ""] }, workspaces, hasUngrouped);
	assert.equal(tabAllows.hasUngrouped, true);
	const tabDoesNotAllow = workspaceFilterOptionsForTab({ workspaces: ["a"] }, workspaces, hasUngrouped);
	assert.equal(tabDoesNotAllow.hasUngrouped, false);
	const noUngroupedSessions = workspaceFilterOptionsForTab({ workspaces: ["a", ""] }, workspaces, false);
	assert.equal(noUngroupedSessions.hasUngrouped, false);
});

test("a stale workspace filter is cleared when it is outside the active tab scope", () => {
	const options = workspaceFilterOptionsForTab({ workspaces: ["a", "c"] }, workspaces, hasUngrouped);
	assert.equal(isWorkspaceFilterInScope(null, options), true);
	assert.equal(isWorkspaceFilterInScope("a", options), true);
	assert.equal(isWorkspaceFilterInScope("b", options), false);
	assert.equal(isWorkspaceFilterInScope("", options), false);
	const all = workspaceFilterOptionsForTab({ workspaces: [] }, workspaces, hasUngrouped);
	assert.equal(isWorkspaceFilterInScope("b", all), true);
	assert.equal(isWorkspaceFilterInScope("", all), true);
});
