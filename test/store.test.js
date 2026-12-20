import test from "node:test";
import assert from "node:assert/strict";
import {
	FolderTreeError,
	STATE_VERSION,
	applyOperation,
	emptyState,
	folderPath,
	normalizeName,
	normalizeState
} from "../lib/store.js";

const NOW = new Date("2026-11-03T08:00:00.000Z");
let counter = 0;
const nextId = () => `id-${++counter}`;
const reset = () => {
	counter = 0;
};
const run = (state, op) => applyOperation(state, op, { now: NOW, id: nextId });

function expectCode(fn, code) {
	assert.throws(fn, (error) => error instanceof FolderTreeError && error.code === code);
}

test("normalizeName trims, collapses whitespace, strips control characters and caps length", () => {
	assert.equal(normalizeName("  客户端 \n 产品  "), "客户端 产品");
	assert.equal(normalizeName("a\u0000b"), "a b");
	assert.equal(Array.from(normalizeName("件".repeat(60))).length, 40);
	expectCode(() => normalizeName("   "), "empty-name");
	expectCode(() => normalizeName(42), "invalid-name");
});

test("normalizeState repairs depth, duplicates and dangling placements", () => {
	const { state, repaired } = normalizeState({
		version: STATE_VERSION,
		folders: [
			{ id: "a", name: "A", parentId: null, order: 1 },
			{ id: "a", name: "dupe", parentId: null, order: 2 },
			{ id: "b", name: "B", parentId: "a", order: 3 },
			{ id: "c", name: "C", parentId: "b", order: 4 },
			{ id: "d", name: "  ", parentId: null, order: 5 }
		],
		sessionFolders: [],
		placement: { workspaces: { ws1: "a", ws2: "missing" }, sessions: {} },
		pending: { workspaces: {}, sessions: {} }
	});
	assert.deepEqual(
		state.folders.map((folder) => [folder.id, folder.parentId]),
		[["a", null], ["b", "a"], ["c", null]]
	);
	assert.deepEqual(state.placement.workspaces, { ws1: "a" });
	assert.ok(repaired.includes("folder-depth:c"));
	assert.ok(repaired.includes("placement-workspace:ws2"));
});

test("createFolder keeps siblings unique and refuses a third level", () => {
	reset();
	let { state } = run(emptyState(), { op: "createFolder", name: "客户端" });
	({ state } = run(state, { op: "createFolder", name: "设计稿", parentId: "id-1" }));
	expectCode(() => run(state, { op: "createFolder", name: "客户端" }), "duplicate-name");
	expectCode(() => run(state, { op: "createFolder", name: "第三层", parentId: "id-2" }), "depth-limit");
	const nested = run(state, { op: "createFolder", name: "客户端", parentId: "id-1" });
	assert.equal(nested.state.folders.length, 3, "same name is allowed under a different parent");
	expectCode(() => run(state, { op: "createFolder", name: "客户端" }), "duplicate-name");
});

test("renameFolder rejects a sibling name but keeps its own", () => {
	reset();
	let { state } = run(emptyState(), { op: "createFolder", name: "A" });
	({ state } = run(state, { op: "createFolder", name: "B" }));
	expectCode(() => run(state, { op: "renameFolder", id: "id-2", name: "A" }), "duplicate-name");
	const renamed = run(state, { op: "renameFolder", id: "id-2", name: "B" });
	assert.equal(renamed.state.folders[1].name, "B");
});

test("deleteFolder lifts children and workspaces to the parent", () => {
	reset();
	let { state } = run(emptyState(), { op: "createFolder", name: "A" });
	({ state } = run(state, { op: "createFolder", name: "B", parentId: "id-1" }));
	({ state } = run(state, { op: "moveWorkspace", workspaceId: "ws1", folderId: "id-2" }));
	({ state } = run(state, { op: "moveWorkspace", workspaceId: "ws2", folderId: "id-1" }));
	const { state: next } = run(state, { op: "deleteFolder", id: "id-1" });
	assert.deepEqual(next.folders.map((folder) => [folder.id, folder.parentId]), [["id-2", null]]);
	assert.deepEqual(next.placement.workspaces, { ws1: "id-2" });
});

test("deleteFolder at the top level unfiles its workspaces", () => {
	reset();
	let { state } = run(emptyState(), { op: "createFolder", name: "A" });
	({ state } = run(state, { op: "moveWorkspace", workspaceId: "ws1", folderId: "id-1" }));
	const { state: next } = run(state, { op: "deleteFolder", id: "id-1" });
	assert.deepEqual(next.placement.workspaces, {});
});

test("moveWorkspace clears the orphan mark and validates the target", () => {
	reset();
	let { state } = run(emptyState(), { op: "createFolder", name: "A" });
	state.pending.workspaces.ws1 = NOW.toISOString();
	({ state } = run(state, { op: "moveWorkspace", workspaceId: "ws1", folderId: "id-1" }));
	assert.deepEqual(state.placement.workspaces, { ws1: "id-1" });
	assert.deepEqual(state.pending.workspaces, {});
	expectCode(() => run(state, { op: "moveWorkspace", workspaceId: "ws1", folderId: "nope" }), "unknown-folder");
	const unfiled = run(state, { op: "moveWorkspace", workspaceId: "ws1", folderId: null });
	assert.deepEqual(unfiled.state.placement.workspaces, {});
});

test("session folders belong to one workspace and only accept their own sessions", () => {
	reset();
	let { state } = run(emptyState(), {
		op: "createSessionFolder",
		workspaceId: "ws1",
		name: "方案讨论"
	});
	({ state } = run(state, { op: "createSessionFolder", workspaceId: "ws2", name: "方案讨论" }));
	expectCode(
		() => run(state, { op: "createSessionFolder", workspaceId: "ws1", name: "方案讨论" }),
		"duplicate-name"
	);
	({ state } = run(state, { op: "moveSession", sessionId: "s1", workspaceId: "ws1", sessionFolderId: "id-1" }));
	assert.deepEqual(state.placement.sessions, { s1: "id-1" });
	expectCode(
		() => run(state, { op: "moveSession", sessionId: "s2", workspaceId: "ws2", sessionFolderId: "id-1" }),
		"workspace-mismatch"
	);
	const deleted = run(state, { op: "deleteSessionFolder", id: "id-1" });
	assert.deepEqual(deleted.state.placement.sessions, {});
	assert.deepEqual(deleted.state.sessionFolders.map((folder) => folder.id), ["id-2"]);
});

test("session folders nest one child level and keep names unique per level", () => {
	reset();
	let { state } = run(emptyState(), { op: "createSessionFolder", workspaceId: "ws1", name: "素材" });
	const top = state.sessionFolders[0].id;
	({ state } = run(state, { op: "createSessionFolder", workspaceId: "ws1", name: "品牌", parentId: top }));
	const child = state.sessionFolders.find((folder) => folder.name === "品牌");
	assert.equal(child.parentId, top);
	// The same name is free at the root, but not beside its sibling.
	({ state } = run(state, { op: "createSessionFolder", workspaceId: "ws1", name: "品牌" }));
	expectCode(
		() => run(state, { op: "createSessionFolder", workspaceId: "ws1", name: "品牌", parentId: top }),
		"duplicate-name"
	);
	expectCode(
		() => run(state, { op: "createSessionFolder", workspaceId: "ws1", name: "深层", parentId: child.id }),
		"depth-limit"
	);
	({ state } = run(state, { op: "createSessionFolder", workspaceId: "ws1", name: "产品", parentId: top }));
	const product = state.sessionFolders.find((folder) => folder.name === "产品");
	({ state } = run(state, { op: "reorderFolder", scope: "session", id: product.id, beforeId: child.id }));
	assert.deepEqual(
		state.sessionFolders
			.filter((folder) => folder.parentId === top)
			.sort((a, b) => a.order - b.order)
			.map((folder) => folder.name),
		["产品", "品牌"]
	);
	expectCode(
		() => run(state, { op: "reorderFolder", scope: "session", id: product.id, beforeId: top }),
		"invalid-order"
	);
	// Deleting a parent lifts its children instead of dropping the whole subtree.
	({ state } = run(state, { op: "moveSession", sessionId: "s1", workspaceId: "ws1", sessionFolderId: child.id }));
	const deleted = run(state, { op: "deleteSessionFolder", id: top });
	const lifted = deleted.state.sessionFolders.find((folder) => folder.name === "品牌");
	assert.equal(lifted.parentId, null);
	// Sessions inside the lifted child keep their folder.
	assert.deepEqual(deleted.state.placement.sessions, { s1: child.id });
});

test("reconcile marks orphans, clears survivors and prunes past the grace window", () => {
	reset();
	let { state } = run(emptyState(), { op: "createFolder", name: "A" });
	({ state } = run(state, { op: "moveWorkspace", workspaceId: "ws1", folderId: "id-1" }));
	({ state } = run(state, { op: "moveWorkspace", workspaceId: "ws2", folderId: "id-1" }));

	let { state: marked } = applyOperation(
		state,
		{ op: "reconcile", workspaceIds: ["ws1"], sessionIds: [] },
		{ now: NOW, id: nextId }
	);
	assert.deepEqual(marked.pending.workspaces, { ws2: NOW.toISOString() });

	const later = new Date(NOW.getTime() + 31 * 24 * 60 * 60 * 1000);
	const { state: pruned } = applyOperation(
		marked,
		{ op: "reconcile", workspaceIds: ["ws1"], sessionIds: [] },
		{ now: later, id: nextId }
	);
	assert.deepEqual(pruned.pending.workspaces, {});
	assert.deepEqual(pruned.placement.workspaces, { ws1: "id-1" });

	const revived = applyOperation(
		marked,
		{ op: "reconcile", workspaceIds: ["ws1", "ws2"], sessionIds: [] },
		{ now: later, id: nextId }
	);
	assert.deepEqual(revived.state.pending.workspaces, {});
	assert.deepEqual(revived.state.placement.workspaces, { ws1: "id-1", ws2: "id-1" });
});

test("operations never mutate the input document", () => {
	reset();
	const base = emptyState();
	const snapshot = JSON.stringify(base);
	run(base, { op: "createFolder", name: "A" });
	assert.equal(JSON.stringify(base), snapshot);
});

test("reorderFolder sorts siblings, appends at the end, and is idempotent", () => {
	reset();
	let { state } = run(emptyState(), { op: "createFolder", name: "A" });
	({ state } = run(state, { op: "createFolder", name: "B" }));
	({ state } = run(state, { op: "createFolder", name: "C" }));
	({ state } = run(state, { op: "reorderFolder", id: "id-1", beforeId: "id-3" }));
	const byOrder = (folders) => [...folders].sort((a, b) => a.order - b.order).map((folder) => [folder.name, folder.order]);
	assert.deepEqual(byOrder(state.folders), [["B", 2000], ["A", 2500], ["C", 3000]]);
	({ state } = run(state, { op: "reorderFolder", id: "id-1", beforeId: null }));
	assert.deepEqual(byOrder(state.folders), [["B", 2000], ["C", 3000], ["A", 4000]]);
	const noop = run(state, { op: "reorderFolder", id: "id-2", beforeId: "id-3" });
	assert.equal(noop.changed, false);
	expectCode(() => run(state, { op: "reorderFolder", id: "id-2", beforeId: "id-2" }), "invalid-order");
});

test("reorderFolder only accepts an anchor on the same level", () => {
	reset();
	let { state } = run(emptyState(), { op: "createFolder", name: "A" });
	({ state } = run(state, { op: "createFolder", name: "B" }));
	({ state } = run(state, { op: "createFolder", name: "A1", parentId: "id-1" }));
	({ state } = run(state, { op: "createFolder", name: "A2", parentId: "id-1" }));
	expectCode(() => run(state, { op: "reorderFolder", id: "id-2", beforeId: "id-3" }), "invalid-order");
	expectCode(() => run(state, { op: "reorderFolder", id: "id-3", beforeId: "id-2" }), "invalid-order");
	expectCode(() => run(state, { op: "reorderFolder", id: "id-3", beforeId: "missing" }), "unknown-folder");
	const moved = run(state, { op: "reorderFolder", id: "id-4", beforeId: "id-3" });
	const names = (parentId) => moved.state.folders.filter((folder) => folder.parentId === parentId).sort((a, b) => a.order - b.order).map((folder) => folder.name);
	assert.deepEqual(names("id-1"), ["A2", "A1"]);
	assert.deepEqual(names(null), ["A", "B"]);
});

test("reorderFolder renumbers a level with no gap left", () => {
	reset();
	let { state } = run(emptyState(), { op: "createFolder", name: "A" });
	({ state } = run(state, { op: "createFolder", name: "B" }));
	({ state } = run(state, { op: "createFolder", name: "C" }));
	state = {
		...state,
		folders: state.folders.map((folder) => ({ ...folder, order: 1000 }))
	};
	const moved = run(state, { op: "reorderFolder", id: "id-3", beforeId: "id-2" });
	const ordered = [...moved.state.folders].sort((a, b) => a.order - b.order).map((folder) => [folder.name, folder.order]);
	assert.deepEqual(ordered, [["A", 1000], ["C", 2000], ["B", 3000]]);
});

test("reorderFolder reorders session folders inside their workspace", () => {
	reset();
	let { state } = run(emptyState(), { op: "createSessionFolder", workspaceId: "ws1", name: "A" });
	({ state } = run(state, { op: "createSessionFolder", workspaceId: "ws1", name: "B" }));
	({ state } = run(state, { op: "createSessionFolder", workspaceId: "ws1", name: "C" }));
	({ state } = run(state, { op: "createSessionFolder", workspaceId: "ws2", name: "D" }));
	const byOrder = (folders) => [...folders].sort((a, b) => a.order - b.order).map((folder) => [folder.name, folder.order]);
	({ state } = run(state, { op: "reorderFolder", scope: "session", id: "id-1", beforeId: "id-3" }));
	assert.deepEqual(byOrder(state.sessionFolders.filter((folder) => folder.workspaceId === "ws1")), [["B", 2000], ["A", 2500], ["C", 3000]]);
	assert.deepEqual(byOrder(state.sessionFolders.filter((folder) => folder.workspaceId === "ws2")), [["D", 1000]]);
	const noop = run(state, { op: "reorderFolder", scope: "session", id: "id-1", beforeId: "id-3" });
	assert.equal(noop.changed, false);
	expectCode(() => run(state, { op: "reorderFolder", scope: "session", id: "id-1", beforeId: "id-4" }), "invalid-order");
	expectCode(() => run(state, { op: "reorderFolder", scope: "session", id: "id-1", beforeId: "missing" }), "unknown-folder");
	expectCode(() => run(state, { op: "reorderFolder", scope: "folder", id: "id-1", beforeId: null }), "invalid-op");
});

test("moveSessionFolder nests one level and refuses duplicates or a third level", () => {
	reset();
	let { state } = run(emptyState(), { op: "createSessionFolder", workspaceId: "ws1", name: "A" });
	({ state } = run(state, { op: "createSessionFolder", workspaceId: "ws1", name: "B" }));
	({ state } = run(state, { op: "createSessionFolder", workspaceId: "ws1", name: "C" }));
	({ state } = run(state, { op: "createSessionFolder", workspaceId: "ws1", name: "X", parentId: "id-1" }));
	// A already owns a child, so nesting it would create a third level.
	expectCode(() => run(state, { op: "moveSessionFolder", id: "id-1", parentId: "id-2" }), "depth-limit");
	const nested = run(state, { op: "moveSessionFolder", id: "id-3", parentId: "id-2" });
	assert.equal(nested.changed, true);
	const c = nested.state.sessionFolders.find((folder) => folder.id === "id-3");
	assert.equal(c.parentId, "id-2");
	const noop = run(nested.state, { op: "moveSessionFolder", id: "id-3", parentId: "id-2" });
	assert.equal(noop.changed, false);
	({ state } = run(nested.state, { op: "createSessionFolder", workspaceId: "ws1", name: "C", parentId: "id-1" }));
	expectCode(() => run(state, { op: "moveSessionFolder", id: "id-3", parentId: "id-1" }), "duplicate-name");
	const { state: other } = run(nested.state, { op: "createSessionFolder", workspaceId: "ws2", name: "W" });
	const otherId = other.sessionFolders.find((folder) => folder.name === "W").id;
	expectCode(() => run(other, { op: "moveSessionFolder", id: "id-3", parentId: otherId }), "workspace-mismatch");
	expectCode(() => run(nested.state, { op: "moveSessionFolder", id: "id-3", parentId: "id-3" }), "invalid-order");
	const promoted = run(nested.state, { op: "moveSessionFolder", id: "id-3", parentId: null });
	assert.equal(promoted.changed, true);
	assert.equal(promoted.state.sessionFolders.find((folder) => folder.id === "id-3").parentId, null);
});

test("reorderFolder separates tied orders instead of treating them as a no-op", () => {
	reset();
	let { state } = run(emptyState(), { op: "createSessionFolder", workspaceId: "ws1", name: "录制视频" });
	({ state } = run(state, { op: "createSessionFolder", workspaceId: "ws1", name: "归档" }));
	({ state } = run(state, { op: "createSessionFolder", workspaceId: "ws1", name: "遗弃" }));
	// Two folders can end up in the same slot; the list then falls back to a
	// name tie-break in the client, so dropping the later one before the other
	// is a real move even though the store's id order already puts it first.
	state = {
		...state,
		sessionFolders: state.sessionFolders.map((folder) => ({
			...folder,
			order: folder.name === "录制视频" ? 998500 : 999500
		}))
	};
	const moved = run(state, { op: "reorderFolder", scope: "session", id: "id-2", beforeId: "id-3" });
	assert.equal(moved.changed, true);
	assert.deepEqual(
		[...moved.state.sessionFolders].sort((a, b) => a.order - b.order).map((folder) => [folder.name, folder.order]),
		[["录制视频", 998500], ["归档", 999000], ["遗弃", 999500]]
	);
});

test("placeFolder writes a cross-level order and validates its input", () => {
	reset();
	let { state } = run(emptyState(), { op: "createFolder", name: "A" });
	({ state } = run(state, { op: "createFolder", name: "B" }));
	const placed = run(state, { op: "placeFolder", id: "id-1", order: 1000500 });
	assert.equal(placed.changed, true);
	assert.equal(placed.state.folders.find((folder) => folder.id === "id-1").order, 1000500);
	const noop = run(placed.state, { op: "placeFolder", id: "id-1", order: 1000500 });
	assert.equal(noop.changed, false);
	expectCode(() => run(state, { op: "placeFolder", id: "id-1", order: Number.NaN }), "invalid-order");
	expectCode(() => run(state, { op: "placeFolder", id: "missing", order: 1 }), "unknown-folder");
	expectCode(() => run(state, { op: "placeFolder", id: "id-1", order: 1, scope: "folder" }), "invalid-op");
	let sessions = run(emptyState(), { op: "createSessionFolder", workspaceId: "ws1", name: "S" });
	sessions = run(sessions.state, { op: "placeFolder", scope: "session", id: sessions.state.sessionFolders[0].id, order: 2000500 });
	assert.equal(sessions.state.sessionFolders[0].order, 2000500);
});

test("folderPath renders the breadcrumb", () => {
	reset();
	let { state } = run(emptyState(), { op: "createFolder", name: "客户端" });
	({ state } = run(state, { op: "createFolder", name: "设计稿", parentId: "id-1" }));
	assert.equal(folderPath(state, "id-2"), "客户端 / 设计稿");
});

test("unknown operations are rejected", () => {
	reset();
	expectCode(() => run(emptyState(), { op: "nope" }), "unknown-op");
	expectCode(() => run(emptyState(), null), "invalid-op");
});

test("setFolderColor stores a hex color and clears it back to null", () => {
	reset();
	let { state } = run(emptyState(), { op: "createFolder", name: "客户端" });
	assert.equal(state.folders[0].color, null);
	({ state } = run(state, { op: "setFolderColor", id: "id-1", color: "#FF8A00" }));
	assert.equal(state.folders[0].color, "#ff8a00");
	({ state } = run(state, { op: "setFolderColor", id: "id-1", color: null }));
	assert.equal(state.folders[0].color, null);
	// A malformed value is not an error: the folder simply stays uncolored.
	({ state } = run(state, { op: "setFolderColor", id: "id-1", color: "red-ish" }));
	assert.equal(state.folders[0].color, null);
	// The palette ids the previous version wrote are still understood.
	({ state } = run(state, { op: "setFolderColor", id: "id-1", color: "orange" }));
	assert.equal(state.folders[0].color, "#e08a2e");
	expectCode(() => run(state, { op: "setFolderColor", id: "missing", color: "#ff0000" }), "unknown-folder");
});

test("setWorkspaceColor colors a workspace row and clears it", () => {
	reset();
	let { state } = run(emptyState(), { op: "setWorkspaceColor", workspaceId: "ws1", color: "#2f9ba8" });
	assert.equal(state.workspaceColors.ws1, "#2f9ba8");
	const { state: reloaded } = normalizeState(JSON.parse(JSON.stringify(state)));
	assert.equal(reloaded.workspaceColors.ws1, "#2f9ba8");
	({ state } = run(reloaded, { op: "setWorkspaceColor", workspaceId: "ws1", color: null }));
	assert.equal(state.workspaceColors.ws1, undefined);
	expectCode(() => run(state, { op: "setWorkspaceColor", workspaceId: "", color: "#ffffff" }), "invalid-workspace");
});

test("setSessionColor colors a session row and clears it", () => {
	reset();
	let { state } = run(emptyState(), { op: "setSessionColor", sessionId: "s1", color: "#8A63D2" });
	assert.equal(state.sessionColors.s1, "#8a63d2");
	const { state: reloaded } = normalizeState(JSON.parse(JSON.stringify(state)));
	assert.equal(reloaded.sessionColors.s1, "#8a63d2");
	({ state } = run(reloaded, { op: "setSessionColor", sessionId: "s1", color: null }));
	assert.equal(state.sessionColors.s1, undefined);
	expectCode(() => run(state, { op: "setSessionColor", sessionId: "", color: "#ffffff" }), "invalid-session");
});

test("setSessionColors paints many rows in one write", () => {
	reset();
	let { state, changed } = run(emptyState(), {
		op: "setSessionColors",
		colors: { s1: "#3F9F6E", s2: "#DA5A52", s3: "not-a-colour" }
	});
	assert.equal(changed, true);
	assert.equal(state.sessionColors.s1, "#3f9f6e");
	assert.equal(state.sessionColors.s2, "#da5a52");
	assert.equal(state.sessionColors.s3, undefined);
	const replay = run(state, { op: "setSessionColors", colors: { s1: "#3f9f6e" } });
	assert.equal(replay.changed, false);
	expectCode(() => run(state, { op: "setSessionColors", colors: [] }), "invalid-colors");
});

test("setSessionFolderColor colors a session folder and survives a reload", () => {
	reset();
	let { state } = run(emptyState(), { op: "createSessionFolder", workspaceId: "ws1", name: "本周" });
	({ state } = run(state, { op: "setSessionFolderColor", id: "id-1", color: "#2f9ba8" }));
	assert.equal(state.sessionFolders[0].color, "#2f9ba8");
	const { state: reloaded } = normalizeState(JSON.parse(JSON.stringify(state)));
	assert.equal(reloaded.sessionFolders[0].color, "#2f9ba8");
});

test("normalizeState translates legacy palette ids and drops malformed colors", () => {
	const { state } = normalizeState({
		version: STATE_VERSION,
		folders: [
			{ id: "a", name: "A", parentId: null, order: 1, color: "green" },
			{ id: "b", name: "B", parentId: null, order: 2, color: "chartreuse" }
		],
		sessionFolders: [],
		placement: { workspaces: {}, sessions: {} },
		workspaceColors: { ws1: "#123456", ws2: "chartreuse" },
		pending: { workspaces: {}, sessions: {} }
	});
	assert.deepEqual(state.folders.map((folder) => folder.color), ["#3f9f6e", null]);
	assert.deepEqual(state.workspaceColors, { ws1: "#123456" });
});

test("forgetSession drops every trace of a deleted conversation", () => {
	const folder = run(emptyState(), {
		op: "createSessionFolder",
		workspaceId: "w1",
		name: "本周"
	});
	const placed = run(folder.state, {
		op: "moveSession",
		sessionId: "s1",
		sessionFolderId: folder.sessionFolderId ?? folder.state.sessionFolders[0].id
	});
	const withRoot = run(placed.state, {
		op: "setSessionRootOrder",
		sessionId: "s2",
		order: 1500
	});
	const forgotten = run(withRoot.state, {
		op: "forgetSession",
		sessionId: "s1"
	});
	assert.deepEqual(forgotten.state.placement.sessions, {});
	assert.equal(forgotten.changed, true);
	assert.deepEqual(forgotten.state.sessionRootOrder, {
		s2: 1500
	});
});

test("moveSessionToWorkspace records the override and drops folder placement", () => {
	const base = run(emptyState(), { op: "createSessionFolder", workspaceId: "ws-a", name: "本周" });
	const folderId = base.state.sessionFolders[0].id;
	const placed = run(base.state, { op: "moveSession", sessionId: "s1", sessionFolderId: folderId });
	const moved = run(placed.state, { op: "moveSessionToWorkspace", sessionId: "s1", workspaceId: "ws-b" });
	assert.equal(moved.state.placement.sessionWorkspace.s1, "ws-b");
	assert.equal(moved.state.placement.sessions.s1, undefined);
	const cleared = run(moved.state, { op: "moveSessionToWorkspace", sessionId: "s1", workspaceId: null });
	assert.equal(cleared.state.placement.sessionWorkspace.s1, undefined);
});

test("preferences default to auto colour on run with the green", () => {
	assert.deepEqual(emptyState().preferences, { autoColorOnRun: true, autoColor: "#3f9f6e" });
});

test("setPreferences toggles, validates and leaves other preferences alone", () => {
	let { state, changed } = run(emptyState(), { op: "setPreferences", preferences: { autoColorOnRun: false } });
	assert.equal(changed, true);
	assert.equal(state.preferences.autoColorOnRun, false);
	assert.equal(state.preferences.autoColor, "#3f9f6e");
	const same = run(state, { op: "setPreferences", preferences: { autoColorOnRun: false } });
	assert.equal(same.changed, false);
	assert.equal(same.state.preferences.autoColorOnRun, false);
	const coloured = run(state, { op: "setPreferences", preferences: { autoColor: "#DA5A52" } });
	assert.equal(coloured.state.preferences.autoColor, "#da5a52");
	assert.equal(coloured.state.preferences.autoColorOnRun, false);
	expectCode(() => run(coloured.state, { op: "setPreferences", preferences: { autoColor: "nope" } }), "invalid-color");
	expectCode(() => run(coloured.state, { op: "setPreferences", preferences: { autoColorOnRun: "yes" } }), "invalid-preference");
	expectCode(() => run(coloured.state, { op: "setPreferences" }), "invalid-op");
	const unchanged = state.preferences;
	run(state, { op: "setPreferences", preferences: { autoColor: "#000000" } });
	assert.deepEqual(state.preferences, unchanged);
});

test("normalizeState repairs preferences and fills missing ones with defaults", () => {
	const { state, repaired } = normalizeState({
		version: STATE_VERSION,
		preferences: { autoColorOnRun: "no", autoColor: "red" }
	});
	assert.equal(state.preferences.autoColorOnRun, true);
	assert.equal(state.preferences.autoColor, "#da5a52");
	assert.ok(repaired.includes("preference:autoColorOnRun"));
	assert.deepEqual(normalizeState({ version: STATE_VERSION }).state.preferences, {
		autoColorOnRun: true,
		autoColor: "#3f9f6e"
	});
});
