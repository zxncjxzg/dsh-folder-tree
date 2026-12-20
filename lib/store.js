/**
 * dsh-folder-tree · folder document (pure).
 *
 * The whole folder model lives in one JSON document that is validated here and
 * written by the Host half. Keeping every mutation in this file makes the
 * document testable without a browser, a profile, or a clock: `applyOperation`
 * never mutates its input and never reads anything but `op` and the options.
 *
 * Shape (version 1):
 *   folders        [{ id, name, parentId, order, collapsed, color }]   parentId null = top level, depth ≤ 2
 *   sessionFolders [{ id, workspaceId, parentId, name, order, collapsed, color }] parentId null = top level, depth ≤ 2
 *   placement.workspaces { workspaceId → folderId }
 *   placement.sessions   { sessionId   → sessionFolderId }
 *   pending        { workspaces|sessions: { id → ISO } }         orphan grace bookkeeping
 */
export const STATE_VERSION = 1;
export const NAME_MAX = 40;
export const ORPHAN_GRACE_DAYS = 30;
/**
 * Colors are stored as `#rrggbb`, because the client lets the user pick one
 * with a color control as well as from the presets. The palette ids this
 * module used to write are still accepted on read, so an existing document
 * keeps its colors instead of silently losing them.
 */
export const FOLDER_COLORS = ["orange", "green", "purple", "red", "teal"];
/** Preferences for the automatic colour given to a session when its run starts. */
export const AUTO_COLOR_DEFAULT = "#3f9f6e";
export const DEFAULT_PREFERENCES = {
	autoColorOnRun: true,
	autoColor: AUTO_COLOR_DEFAULT
};
const LEGACY_COLOR_HEX = {
	orange: "#e08a2e",
	green: "#3f9f6e",
	purple: "#8a63d2",
	red: "#da5a52",
	teal: "#2f9ba8"
};
const ORDER_STEP = 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** A rejection the HTTP layer can turn into a 400 with a stable machine code. */
export class FolderTreeError extends Error {
	constructor(code, message) {
		super(message);
		this.name = "FolderTreeError";
		this.code = code;
	}
}

function isPlainObject(value) {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}

function stringOrNull(value) {
	return typeof value === "string" && value !== "" ? value : null;
}

function orderOf(value) {
	return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/**
 * `#rrggbb` in lower case, or null for "no color". A palette id written by an
 * older version is translated to the hex it used to mean; anything else —
 * including a malformed string — is treated as no color rather than rejected,
 * so a hand-edited document can never stop the sidebar from rendering.
 */
function colorOf(value) {
	if (typeof value !== "string") return null;
	const raw = value.trim().toLowerCase();
	if (Object.prototype.hasOwnProperty.call(LEGACY_COLOR_HEX, raw)) return LEGACY_COLOR_HEX[raw];
	return /^#[0-9a-f]{6}$/.test(raw) ? raw : null;
}

/** Trim, strip control characters, collapse runs of whitespace, cap at NAME_MAX. */
export function normalizeName(input) {
	if (typeof input !== "string") throw new FolderTreeError("invalid-name", "文件夹名称必须是字符串");
	const cleaned = input.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
	if (cleaned === "") throw new FolderTreeError("empty-name", "文件夹名称不能为空");
	return Array.from(cleaned).slice(0, NAME_MAX).join("");
}

export function emptyState() {
	return {
		version: STATE_VERSION,
		folders: [],
		sessionFolders: [],
		placement: { workspaces: {}, sessions: {}, sessionWorkspace: {} },
		sessionRootOrder: {},
		workspaceColors: {},
		sessionColors: {},
		pending: { workspaces: {}, sessions: {} },
		preferences: { ...DEFAULT_PREFERENCES }
	};
}

/**
 * Coerce whatever is on disk into a document this module can operate on.
 * Unreadable entries are dropped instead of failing: a half-written folder is
 * better than a sidebar that refuses to render.
 * @param raw - parsed JSON (unknown shape)
 * @returns {{ state: object, repaired: string[] }}
 */
export function normalizeState(raw) {
	const repaired = [];
	const state = emptyState();
	if (!isPlainObject(raw)) return { state, repaired: ["document"] };

	const folders = Array.isArray(raw.folders) ? raw.folders : [];
	const byId = new Map();
	for (const entry of folders) {
		if (!isPlainObject(entry) || typeof entry.id !== "string" || entry.id === "") continue;
		if (byId.has(entry.id)) continue;
		let name = "";
		try {
			name = normalizeName(entry.name);
		} catch {
			repaired.push(`folder-name:${entry.id}`);
			continue;
		}
		byId.set(entry.id, {
			id: entry.id,
			name,
			parentId: stringOrNull(entry.parentId),
			order: orderOf(entry.order),
			collapsed: entry.collapsed === true,
			color: colorOf(entry.color)
		});
	}
	// Depth is at most two levels: a child whose parent is itself a child moves up.
	for (const folder of byId.values()) {
		if (folder.parentId === null) continue;
		const parent = byId.get(folder.parentId);
		if (parent === undefined) {
			folder.parentId = null;
			repaired.push(`folder-parent:${folder.id}`);
		} else if (parent.parentId !== null) {
			folder.parentId = null;
			repaired.push(`folder-depth:${folder.id}`);
		}
	}
	state.folders = [...byId.values()].sort(byOrder);

	const sessionFolders = Array.isArray(raw.sessionFolders) ? raw.sessionFolders : [];
	const sessionById = new Map();
	for (const entry of sessionFolders) {
		if (!isPlainObject(entry) || typeof entry.id !== "string" || entry.id === "") continue;
		if (sessionById.has(entry.id)) continue;
		const workspaceId = stringOrNull(entry.workspaceId);
		if (workspaceId === null) continue;
		let name = "";
		try {
			name = normalizeName(entry.name);
		} catch {
			continue;
		}
		sessionById.set(entry.id, {
			id: entry.id,
			workspaceId,
			parentId: stringOrNull(entry.parentId),
			name,
			order: orderOf(entry.order),
			collapsed: entry.collapsed === true,
			color: colorOf(entry.color)
		});
	}
	// Session folders nest at most two levels; anything deeper (or pointing at a
	// folder in another workspace) is promoted to the top of its workspace.
	for (const folder of sessionById.values()) {
		if (folder.parentId === null) continue;
		const parent = sessionById.get(folder.parentId);
		if (parent === undefined || parent.parentId !== null || parent.workspaceId !== folder.workspaceId) {
			folder.parentId = null;
			repaired.push(`session-folder-parent:${folder.id}`);
		}
	}
	state.sessionFolders = [...sessionById.values()].sort(byOrder);

	const placement = isPlainObject(raw.placement) ? raw.placement : {};
	const workspacePlacement = isPlainObject(placement.workspaces) ? placement.workspaces : {};
	for (const [workspaceId, folderId] of Object.entries(workspacePlacement)) {
		if (typeof folderId !== "string" || !byId.has(folderId)) {
			repaired.push(`placement-workspace:${workspaceId}`);
			continue;
		}
		state.placement.workspaces[workspaceId] = folderId;
	}
	const sessionPlacement = isPlainObject(placement.sessions) ? placement.sessions : {};
	for (const [sessionId, folderId] of Object.entries(sessionPlacement)) {
		if (typeof folderId !== "string" || !sessionById.has(folderId)) {
			repaired.push(`placement-session:${sessionId}`);
			continue;
		}
		state.placement.sessions[sessionId] = folderId;
	}

	const sessionWorkspace = isPlainObject(placement.sessionWorkspace) ? placement.sessionWorkspace : {};
	for (const [sessionId, workspaceId] of Object.entries(sessionWorkspace)) {
		if (typeof sessionId !== "string" || sessionId === "" || typeof workspaceId !== "string" || workspaceId === "") {
			repaired.push(`placement-session-workspace:${sessionId}`);
			continue;
		}
		state.placement.sessionWorkspace[sessionId] = workspaceId;
	}

	const rootOrder = isPlainObject(raw.sessionRootOrder) ? raw.sessionRootOrder : {};
	for (const [sessionId, value] of Object.entries(rootOrder)) {
		if (typeof sessionId !== "string" || sessionId === "" || !Number.isFinite(value)) continue;
		state.sessionRootOrder[sessionId] = value;
	}
	const workspaceColors = isPlainObject(raw.workspaceColors) ? raw.workspaceColors : {};
	for (const [workspaceId, value] of Object.entries(workspaceColors)) {
		if (typeof workspaceId !== "string" || workspaceId === "") continue;
		const color = colorOf(value);
		if (color === null) {
			if (value !== null && value !== undefined) repaired.push(`workspace-color:${workspaceId}`);
			continue;
		}
		state.workspaceColors[workspaceId] = color;
	}

	const sessionColors = isPlainObject(raw.sessionColors) ? raw.sessionColors : {};
	for (const [sessionId, value] of Object.entries(sessionColors)) {
		if (typeof sessionId !== "string" || sessionId === "") continue;
		const color = colorOf(value);
		if (color === null) {
			if (value !== null && value !== undefined) repaired.push(`session-color:${sessionId}`);
			continue;
		}
		state.sessionColors[sessionId] = color;
	}

	const pending = isPlainObject(raw.pending) ? raw.pending : {};
	for (const kind of ["workspaces", "sessions"]) {
		const table = isPlainObject(pending[kind]) ? pending[kind] : {};
		for (const [id, since] of Object.entries(table)) {
			if (typeof since !== "string" || Number.isNaN(Date.parse(since))) continue;
			state.pending[kind][id] = since;
		}
	}

	const preferences = isPlainObject(raw.preferences) ? raw.preferences : {};
	if (preferences.autoColorOnRun !== undefined) {
		if (typeof preferences.autoColorOnRun === "boolean") state.preferences.autoColorOnRun = preferences.autoColorOnRun;
		else repaired.push("preference:autoColorOnRun");
	}
	if (preferences.autoColor !== undefined) {
		const color = colorOf(preferences.autoColor);
		if (color === null) repaired.push("preference:autoColor");
		else state.preferences.autoColor = color;
	}
	return { state, repaired };
}

function byOrder(a, b) {
	return a.order - b.order || a.id.localeCompare(b.id);
}

function cloneState(state) {
	return {
		version: STATE_VERSION,
		folders: state.folders.map((folder) => ({ ...folder })),
		sessionFolders: state.sessionFolders.map((folder) => ({ ...folder })),
		placement: {
			workspaces: { ...state.placement.workspaces },
			sessions: { ...state.placement.sessions },
			sessionWorkspace: { ...state.placement.sessionWorkspace }
		},
		sessionRootOrder: { ...state.sessionRootOrder },
		workspaceColors: { ...state.workspaceColors },
		sessionColors: { ...state.sessionColors },
		pending: {
			workspaces: { ...state.pending.workspaces },
			sessions: { ...state.pending.sessions }
		},
		preferences: { ...state.preferences }
	};
}

function nextOrder(entries) {
	if (entries.length === 0) return ORDER_STEP;
	return Math.max(...entries.map((entry) => entry.order)) + ORDER_STEP;
}

function requireFolder(state, id) {
	const folder = state.folders.find((entry) => entry.id === id);
	if (folder === undefined) throw new FolderTreeError("unknown-folder", "文件夹不存在");
	return folder;
}

function requireSessionFolder(state, id) {
	const folder = state.sessionFolders.find((entry) => entry.id === id);
	if (folder === undefined) throw new FolderTreeError("unknown-folder", "会话文件夹不存在");
	return folder;
}

/**
 * Move one entry inside its own level. `beforeId === null` appends; otherwise
 * the entry lands immediately before that anchor. Orders are midpoints so one
 * drag writes one number, and a level with no gap left is renumbered.
 */
function reorderSibling(list, target, beforeId, lookup, sameLevel) {
	const siblings = list.filter((entry) => entry.id !== target.id).sort(byOrder);
	let index = siblings.length;
	if (beforeId !== null) {
		const before = lookup(beforeId);
		if (before === undefined) throw new FolderTreeError("unknown-folder", "文件夹不存在");
		if (!sameLevel(before)) throw new FolderTreeError("invalid-order", "只能在同一层级内排序");
		index = siblings.findIndex((entry) => entry.id === beforeId);
	}
	const currentIndex = [...list].sort(byOrder).findIndex((entry) => entry.id === target.id);
	const previous = siblings[index - 1];
	const following = siblings[index];
	// Orders can tie (legacy writes, or two folders created in the same slot).
	// Position equality alone is not a no-op then: the row may be displayed on
	// the other side of its tied neighbour by the name tie-break, and the user
	// is asking to move it across that neighbour.
	const alreadyPlaced = index === currentIndex && (previous === undefined || target.order > previous.order) && (following === undefined || target.order < following.order);
	if (alreadyPlaced) return false;
	let order = null;
	if (previous === undefined && following === undefined) order = ORDER_STEP;
	else if (previous === undefined) order = following.order - ORDER_STEP;
	else if (following === undefined) order = previous.order + ORDER_STEP;
	else {
		const midpoint = (previous.order + following.order) / 2;
		if (previous.order < midpoint && midpoint < following.order) order = midpoint;
	}
	if (order === null || !Number.isFinite(order)) {
		// No gap left between the neighbours: renumber this level, keeping the
		// order the user just asked for.
		const ordered = [...siblings];
		ordered.splice(index, 0, target);
		for (const [position, entry] of ordered.entries()) entry.order = (position + 1) * ORDER_STEP;
	} else target.order = order;
	return true;
}

function assertUniqueName(entries, name, ignoreId) {
	if (entries.some((entry) => entry.id !== ignoreId && entry.name === name)) {
		throw new FolderTreeError("duplicate-name", "已存在同名文件夹");
	}
}

export function folderPath(state, folderId) {
	const names = [];
	let current = state.folders.find((entry) => entry.id === folderId);
	while (current !== undefined) {
		names.unshift(current.name);
		current = current.parentId === null ? undefined : state.folders.find((entry) => entry.id === current.parentId);
	}
	return names.join(" / ");
}

/**
 * Apply one operation to a copy of the document.
 * @param state - current document (not mutated)
 * @param op - { op: string, ... }
 * @param options - { now?: Date, id?: () => string }
 * @returns {{ state: object, changed: boolean }}
 */
export function applyOperation(state, op, options = {}) {
	if (!isPlainObject(op) || typeof op.op !== "string") {
		throw new FolderTreeError("invalid-op", "缺少操作类型");
	}
	const now = options.now instanceof Date ? options.now : new Date();
	const id = typeof options.id === "function" ? options.id : () => `f_${now.getTime().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
	const next = cloneState(state);
	const name = op.op === "get" ? null : op.name;

	if (op.op === "get") return { state: next, changed: false };

	if (op.op === "createFolder") {
		const folderName = normalizeName(name);
		const parentId = stringOrNull(op.parentId);
		if (parentId !== null) {
			const parent = requireFolder(next, parentId);
			if (parent.parentId !== null) throw new FolderTreeError("depth-limit", "文件夹最多两层");
			assertUniqueName(next.folders.filter((entry) => entry.parentId === parentId), folderName);
		} else {
			assertUniqueName(next.folders.filter((entry) => entry.parentId === null), folderName);
		}
		next.folders.push({
			id: id(),
			name: folderName,
			parentId,
			order: nextOrder(next.folders.filter((entry) => entry.parentId === parentId)),
			collapsed: false,
			color: colorOf(op.color)
		});
		return { state: next, changed: true };
	}

	if (op.op === "renameFolder") {
		const folder = requireFolder(next, op.id);
		folder.name = normalizeName(name);
		assertUniqueName(next.folders.filter((entry) => entry.parentId === folder.parentId), folder.name, folder.id);
		return { state: next, changed: true };
	}

	if (op.op === "setFolderCollapsed") {
		const folder = requireFolder(next, op.id);
		folder.collapsed = op.collapsed === true;
		return { state: next, changed: true };
	}

	if (op.op === "setFolderColor") {
		const folder = requireFolder(next, op.id);
		folder.color = colorOf(op.color);
		return { state: next, changed: true };
	}

	if (op.op === "reorderFolder") {
		const scope = op.scope ?? "workspace";
		if (scope !== "workspace" && scope !== "session") throw new FolderTreeError("invalid-op", "未知的排序范围");
		const folder = scope === "session" ? requireSessionFolder(next, op.id) : requireFolder(next, op.id);
		const beforeId = stringOrNull(op.beforeId);
		if (beforeId === folder.id) throw new FolderTreeError("invalid-order", "不能移动到自身之前");
		const level = scope === "session" ? {
			list: next.sessionFolders.filter((entry) => entry.workspaceId === folder.workspaceId && (entry.parentId ?? null) === (folder.parentId ?? null)),
			lookup: (entryId) => next.sessionFolders.find((entry) => entry.id === entryId),
			sameLevel: (entry) => entry.workspaceId === folder.workspaceId && (entry.parentId ?? null) === (folder.parentId ?? null)
		} : {
			list: next.folders.filter((entry) => entry.parentId === folder.parentId),
			lookup: (entryId) => next.folders.find((entry) => entry.id === entryId),
			sameLevel: (entry) => entry.parentId === folder.parentId
		};
		const changed = reorderSibling(level.list, folder, beforeId, level.lookup, level.sameLevel);
		return { state: next, changed };
	}

	if (op.op === "placeFolder") {
		const scope = op.scope ?? "workspace";
		if (scope !== "workspace" && scope !== "session") throw new FolderTreeError("invalid-op", "未知的排序范围");
		const folder = scope === "session" ? requireSessionFolder(next, op.id) : requireFolder(next, op.id);
		const order = typeof op.order === "number" ? op.order : NaN;
		if (!Number.isFinite(order)) throw new FolderTreeError("invalid-order", "排序位置无效");
		if (folder.order === order) return { state: next, changed: false };
		folder.order = order;
		return { state: next, changed: true };
	}

	if (op.op === "deleteFolder") {
		const folder = requireFolder(next, op.id);
		next.folders = next.folders.filter((entry) => entry.id !== folder.id);
		for (const child of next.folders) {
			if (child.parentId === folder.id) child.parentId = folder.parentId;
		}
		for (const [workspaceId, folderId] of Object.entries(next.placement.workspaces)) {
			if (folderId === folder.id) {
				if (folder.parentId === null) delete next.placement.workspaces[workspaceId];
				else next.placement.workspaces[workspaceId] = folder.parentId;
			}
		}
		return { state: next, changed: true };
	}

	if (op.op === "moveWorkspace") {
		const workspaceId = stringOrNull(op.workspaceId);
		if (workspaceId === null) throw new FolderTreeError("invalid-workspace", "缺少工作区");
		const folderId = stringOrNull(op.folderId);
		if (folderId !== null) requireFolder(next, folderId);
		delete next.pending.workspaces[workspaceId];
		if (folderId === null) delete next.placement.workspaces[workspaceId];
		else next.placement.workspaces[workspaceId] = folderId;
		return { state: next, changed: true };
	}

	if (op.op === "createSessionFolder") {
		const workspaceId = stringOrNull(op.workspaceId);
		if (workspaceId === null) throw new FolderTreeError("invalid-workspace", "缺少工作区");
		const parentId = stringOrNull(op.parentId);
		if (parentId !== null) {
			const parent = requireSessionFolder(next, parentId);
			if (parent.workspaceId !== workspaceId) throw new FolderTreeError("workspace-mismatch", "父文件夹不属于该工作区");
			if (parent.parentId !== null) throw new FolderTreeError("depth-limit", "会话文件夹最多两层");
		}
		const folderName = normalizeName(name);
		const siblings = next.sessionFolders.filter((entry) => entry.workspaceId === workspaceId && (entry.parentId ?? null) === parentId);
		assertUniqueName(siblings, folderName);
		next.sessionFolders.push({
			id: id(),
			workspaceId,
			parentId,
			name: folderName,
			order: nextOrder(siblings),
			collapsed: false,
			color: colorOf(op.color)
		});
		return { state: next, changed: true };
	}

	if (op.op === "moveSessionFolder") {
		const folder = requireSessionFolder(next, op.id);
		const parentId = stringOrNull(op.parentId);
		if (parentId === folder.id) throw new FolderTreeError("invalid-order", "不能移动到自身");
		let parent = null;
		if (parentId !== null) {
			parent = requireSessionFolder(next, parentId);
			if (parent.workspaceId !== folder.workspaceId) throw new FolderTreeError("workspace-mismatch", "父文件夹不属于该工作区");
			if (parent.parentId !== null) throw new FolderTreeError("depth-limit", "会话文件夹最多两层");
			// A folder that already owns children would push them one level down
			// and create a third level, so it cannot itself be nested.
			if (next.sessionFolders.some((entry) => entry.parentId === folder.id)) {
				throw new FolderTreeError("depth-limit", "有子文件夹的会话文件夹不能再嵌套");
			}
		}
		const currentParentId = folder.parentId ?? null;
		if (currentParentId === parentId) return { state: next, changed: false };
		const siblings = next.sessionFolders.filter((entry) => entry.id !== folder.id && entry.workspaceId === folder.workspaceId && (entry.parentId ?? null) === parentId);
		assertUniqueName(siblings, folder.name);
		folder.parentId = parentId;
		folder.order = nextOrder(siblings);
		return { state: next, changed: true };
	}

	if (op.op === "renameSessionFolder") {
		const folder = requireSessionFolder(next, op.id);
		folder.name = normalizeName(name);
		assertUniqueName(
			next.sessionFolders.filter((entry) => entry.workspaceId === folder.workspaceId && (entry.parentId ?? null) === (folder.parentId ?? null)),
			folder.name,
			folder.id
		);
		return { state: next, changed: true };
	}

	if (op.op === "setSessionFolderCollapsed") {
		const folder = requireSessionFolder(next, op.id);
		folder.collapsed = op.collapsed === true;
		return { state: next, changed: true };
	}

	if (op.op === "setSessionFolderColor") {
		const folder = requireSessionFolder(next, op.id);
		folder.color = colorOf(op.color);
		return { state: next, changed: true };
	}

	if (op.op === "setWorkspaceColor") {
		const workspaceId = stringOrNull(op.workspaceId);
		if (workspaceId === null) throw new FolderTreeError("invalid-workspace", "缺少工作区");
		const color = colorOf(op.color);
		if (color === null) delete next.workspaceColors[workspaceId];
		else next.workspaceColors[workspaceId] = color;
		return { state: next, changed: true };
	}

	if (op.op === "setSessionColor") {
		const sessionId = stringOrNull(op.sessionId);
		if (sessionId === null) throw new FolderTreeError("invalid-session", "缺少会话");
		const color = colorOf(op.color);
		if (color === null) delete next.sessionColors[sessionId];
		else next.sessionColors[sessionId] = color;
		return { state: next, changed: true };
	}

	if (op.op === "setSessionColors") {
		const colors = op.colors;
		if (colors === null || typeof colors !== "object" || Array.isArray(colors)) throw new FolderTreeError("invalid-colors", "缺少颜色表");
		let touched = false;
		for (const [id, value] of Object.entries(colors)) {
			const sessionId = stringOrNull(id);
			if (sessionId === null) continue;
			const color = colorOf(value);
			if (color === null) continue;
			if (next.sessionColors[sessionId] === color) continue;
			next.sessionColors[sessionId] = color;
			touched = true;
		}
		if (!touched) return { state: next, changed: false };
		return { state: next, changed: true };
	}

	if (op.op === "deleteSessionFolder") {
		const folder = requireSessionFolder(next, op.id);
		const parentId = folder.parentId ?? null;
		next.sessionFolders = next.sessionFolders.filter((entry) => entry.id !== folder.id);
		for (const child of next.sessionFolders) {
			if (child.parentId === folder.id) child.parentId = parentId;
		}
		for (const [sessionId, folderId] of Object.entries(next.placement.sessions)) {
			if (folderId !== folder.id) continue;
			if (parentId === null) delete next.placement.sessions[sessionId];
			else next.placement.sessions[sessionId] = parentId;
		}
		return { state: next, changed: true };
	}

	if (op.op === "moveSession") {
		const sessionId = stringOrNull(op.sessionId);
		if (sessionId === null) throw new FolderTreeError("invalid-session", "缺少会话");
		const folderId = stringOrNull(op.sessionFolderId);
		delete next.pending.sessions[sessionId];
		if (folderId === null) {
			delete next.placement.sessions[sessionId];
			if (Number.isFinite(op.rootOrder)) next.sessionRootOrder[sessionId] = op.rootOrder;
			return { state: next, changed: true };
		}
		delete next.sessionRootOrder[sessionId];
		const folder = requireSessionFolder(next, folderId);
		const workspaceId = stringOrNull(op.workspaceId);
		if (workspaceId !== null && workspaceId !== folder.workspaceId) {
			throw new FolderTreeError("workspace-mismatch", "会话不属于该工作区");
		}
		next.placement.sessions[sessionId] = folderId;
		return { state: next, changed: true };
	}

	if (op.op === "moveSessionToWorkspace") {
		const sessionId = stringOrNull(op.sessionId);
		if (sessionId === null) throw new FolderTreeError("invalid-session", "缺少会话");
		const workspaceId = stringOrNull(op.workspaceId);
		delete next.pending.sessions[sessionId];
		// A conversation shown in another workspace no longer belongs to any of the
		// source workspace's session folders, and its root slot was positional there.
		delete next.placement.sessions[sessionId];
		delete next.sessionRootOrder[sessionId];
		if (workspaceId === null) delete next.placement.sessionWorkspace[sessionId];
		else next.placement.sessionWorkspace[sessionId] = workspaceId;
		return { state: next, changed: true };
	}

	if (op.op === "setSessionRootOrder") {
		const sessionId = stringOrNull(op.sessionId);
		if (sessionId === null) throw new FolderTreeError("invalid-session", "缺少会话");
		if (!Number.isFinite(op.order)) throw new FolderTreeError("invalid-order", "顺序必须是数字");
		next.sessionRootOrder[sessionId] = op.order;
		delete next.placement.sessions[sessionId];
		return { state: next, changed: true };
	}

	if (op.op === "setPreferences") {
		const input = isPlainObject(op.preferences) ? op.preferences : null;
		if (input === null) throw new FolderTreeError("invalid-op", "缺少设置");
		let changed = false;
		if (Object.prototype.hasOwnProperty.call(input, "autoColorOnRun")) {
			if (typeof input.autoColorOnRun !== "boolean") throw new FolderTreeError("invalid-preference", "自动标色开关必须是布尔值");
			if (next.preferences.autoColorOnRun !== input.autoColorOnRun) {
				next.preferences.autoColorOnRun = input.autoColorOnRun;
				changed = true;
			}
		}
		if (Object.prototype.hasOwnProperty.call(input, "autoColor")) {
			const color = colorOf(input.autoColor);
			if (color === null) throw new FolderTreeError("invalid-color", "颜色格式无效");
			if (next.preferences.autoColor !== color) {
				next.preferences.autoColor = color;
				changed = true;
			}
		}
		return { state: next, changed };
	}

	if (op.op === "forgetSession") {
		const sessionId = stringOrNull(op.sessionId);
		if (sessionId === null) throw new FolderTreeError("invalid-session", "缺少会话");
		// A deleted conversation leaves no row to file, so every trace of it goes.
		delete next.placement.sessions[sessionId];
		delete next.placement.sessionWorkspace[sessionId];
		delete next.sessionRootOrder[sessionId];
		delete next.pending.sessions[sessionId];
		return { state: next, changed: true };
	}

	if (op.op === "reconcile") {
		const liveWorkspaces = new Set(Array.isArray(op.workspaceIds) ? op.workspaceIds.filter((value) => typeof value === "string") : []);
		const liveSessions = new Set(Array.isArray(op.sessionIds) ? op.sessionIds.filter((value) => typeof value === "string") : []);
		const cutoff = now.getTime() - ORPHAN_GRACE_DAYS * DAY_MS;
		let changed = false;
		for (const [kind, live, placements] of [
			["workspaces", liveWorkspaces, next.placement.workspaces],
			["sessions", liveSessions, next.placement.sessions]
		]) {
			for (const id of Object.keys(placements)) {
				if (live.has(id)) {
					if (next.pending[kind][id] !== undefined) {
						delete next.pending[kind][id];
						changed = true;
					}
				} else if (next.pending[kind][id] === undefined) {
					next.pending[kind][id] = now.toISOString();
					changed = true;
				}
			}
			for (const [id, since] of Object.entries(next.pending[kind])) {
				if (live.has(id)) {
					delete next.pending[kind][id];
					changed = true;
					continue;
				}
				if (Date.parse(since) < cutoff) {
					delete next.pending[kind][id];
					delete placements[id];
					changed = true;
				}
			}
		}
		return { state: next, changed };
	}

	throw new FolderTreeError("unknown-op", `未知操作: ${op.op}`);
}

/** Folders in display order, children directly after their parent. */
export function flattenFolders(state) {
	const roots = state.folders.filter((folder) => folder.parentId === null).sort(byOrder);
	const output = [];
	for (const root of roots) {
		output.push(root);
		for (const child of state.folders.filter((folder) => folder.parentId === root.id).sort(byOrder)) {
			output.push(child);
		}
	}
	return output;
}
