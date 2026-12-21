import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../client/client.js", import.meta.url), "utf8");

function extractFunction(name) {
	const start = source.indexOf(`function ${name}(`);
	assert.notEqual(start, -1, `missing ${name}`);
	// Skip the parameter list: its destructuring braces are not the body.
	let parens = 0;
	let body = -1;
	for (let index = start + "function ".length + name.length; index < source.length; index += 1) {
		if (source[index] === "(") parens += 1;
		else if (source[index] === ")") {
			parens -= 1;
			if (parens === 0) {
				body = source.indexOf("{", index);
				break;
			}
		}
	}
	assert.notEqual(body, -1, `missing body of ${name}`);
	let depth = 0;
	for (let index = body; index < source.length; index += 1) {
		if (source[index] === "{") depth += 1;
		else if (source[index] === "}") {
			depth -= 1;
			if (depth === 0) return source.slice(start, index + 1);
		}
	}
	throw new Error(`unterminated ${name}`);
}

const { startSessionFromGroupedFilter } = new Function(
	`${extractFunction("startSessionFromGroupedFilter")}\nreturn { startSessionFromGroupedFilter };`
)();

function runFlow({ archivedOnly = false } = {}) {
	const calls = [];
	startSessionFromGroupedFilter("ws-1", {
		clearFilters: () => calls.push(["clearFilters"]),
		setArchivedFilter: (value) => calls.push(["setArchivedFilter", value]),
		setGroupExpanded: (key, expanded) => calls.push(["setGroupExpanded", key, expanded]),
		startSession: (workspaceId) => calls.push(["startSession", workspaceId]),
		archivedOnly
	});
	return calls;
}

test("a new session from a grouped filter leaves the filter, unfolds its workspace, then starts", () => {
	assert.deepEqual(runFlow(), [
		["clearFilters"],
		["setGroupExpanded", "ws-1", true],
		["startSession", "ws-1"]
	]);
});

test("a new session from a grouped filter also leaves an archived-only view", () => {
	assert.deepEqual(runFlow({ archivedOnly: true }), [
		["clearFilters"],
		["setArchivedFilter", "default"],
		["setGroupExpanded", "ws-1", true],
		["startSession", "ws-1"]
	]);
});

test("every grouped filter list wires the workspace new-session action", () => {
	assert.equal(source.split("onStartSession: startSessionFromGroup,").length - 1, 4);
});

test("the group heading offers the new-session button for named workspaces only", () => {
	const body = extractFunction("GroupedFilterList");
	const guard = body.indexOf('group.key !== "" &&');
	const button = body.indexOf('className: "dft_groupAdd"');
	assert.notEqual(guard, -1, "missing the ungrouped guard");
	assert.notEqual(button, -1, "missing the group new-session button");
	assert.ok(guard < button, "the ungrouped guard must wrap the button");
	assert.ok(body.includes("IconNewChatOutlineRegular"), "must reuse the workspace tree's new-chat icon");
	assert.ok(body.includes('t("actions.newSession.aria", { name: group.title })'));
	assert.ok(body.includes("onStartSession?.(group.key)"));
	assert.ok(body.includes("onStartSession, newShortcut, t }) {"), "button props must be declared");
});
