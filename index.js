/**
 * dsh-folder-tree · Host half.
 *
 * Owns the folder document (`<dsh home>/dsh-folder-tree/folders.v1.json`) and a
 * small authenticated JSON endpoint next to the Web app
 * (`/dsh-folder-tree/api/*`). The Client half is a fork of the shipped
 * workspace browser: it registers `sidebar.workspaces` at a lower priority and
 * adds the folder tree, reading and mutating this document through the
 * endpoint below.
 *
 * Every request carries one operation and answers with the whole document, so
 * two tabs cannot overwrite each other with stale snapshots.
 */
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { SessionDeleteError, deleteStoredSession } from "./lib/delete-session.js";
import { SessionMoveError, moveSessionToWorkspace } from "./lib/move-session.js";
import { SearchError, createSearchService } from "./lib/search.js";
import { createFolderStorage } from "./lib/storage.js";
import { FolderTreeError, STATE_VERSION, applyOperation, emptyState } from "./lib/store.js";

export const name = "dsh-folder-tree";

/** Services the Host half needs before `apply` runs. */
export const inject = ["webServer", "connection", "sessionPersistence", "workspaceRegistry", "sessions"];

export const PLUGIN_NAME = "dsh-folder-tree";
export const API_PREFIX = "/dsh-folder-tree/api";
const MAX_BODY_BYTES = 512 * 1024;

function getService(ctx, name) {
	try {
		if (typeof ctx?.get === "function") {
			const value = ctx.get(name);
			if (value !== undefined) return value;
		}
	} catch {
		/* a plugin scope may refuse arbitrary service reads */
	}
	try {
		return ctx?.[name];
	} catch {
		return undefined;
	}
}

function expandHome(value) {
	if (value === "~") return homedir();
	if (value.startsWith("~/")) return join(homedir(), value.slice(2));
	return value;
}

function fallbackHome() {
	const raw = typeof process.env.DSH_HOME === "string" ? process.env.DSH_HOME.trim() : "";
	return resolve(raw.length > 0 ? expandHome(raw) : join(homedir(), ".dsh"));
}

function send(res, status, payload) {
	const body = JSON.stringify(payload);
	res.writeHead(status, {
		"content-type": "application/json; charset=utf-8",
		"cache-control": "no-store",
		"content-length": Buffer.byteLength(body)
	});
	res.end(body);
}

async function readBody(req) {
	const chunks = [];
	let size = 0;
	for await (const chunk of req) {
		size += chunk.length;
		if (size > MAX_BODY_BYTES) throw Object.assign(new Error("请求体过大"), { code: "body-too-large" });
		chunks.push(chunk);
	}
	return Buffer.concat(chunks).toString("utf8");
}

/**
 * Same admission contract the shipped web APIs use: the request must carry a
 * valid owner peer, otherwise the folder document stays private.
 *
 * DSH 0.3 has the WebServer admit the route before calling the handler and
 * passes the selected Peer as the third argument. Use it directly: calling
 * `ctx.connection.admit()` from this plugin's scope now requires injecting
 * the nested `connection.authentication` service, and otherwise throws
 * "cannot get property connection.authentication without inject".
 * Older hosts that do not pass a Peer keep the legacy `admit()` fallback.
 * @param {object} ctx
 * @param {import("node:http").IncomingMessage} req
 * @param {{ principal?: { kind?: string } } | undefined} peer
 * @returns {{ ok: true } | { ok: false, status: number, code: string, error: string }}
 */
function authenticate(ctx, req, peer) {
	if (peer !== undefined) {
		if (peer.principal?.kind !== "owner") {
			return { ok: false, status: 403, code: "forbidden", error: "禁止访问：文件夹属于特权数据" };
		}
		return { ok: true };
	}
	const connection = getService(ctx, "connection");
	if (connection === undefined || typeof connection.admit !== "function") {
		return { ok: false, status: 503, code: "auth-unavailable", error: "认证服务不可用，已拒绝请求" };
	}
	let admission;
	try {
		admission = connection.admit(req);
	} catch (error) {
		return { ok: false, status: 403, code: "auth-error", error: `认证检查失败: ${error?.message ?? error}` };
	}
	if (admission === null || typeof admission !== "object") {
		return { ok: false, status: 401, code: "unauthorized", error: "未授权：需要有效的 DSH 会话凭证" };
	}
	if ("rejection" in admission) {
		const status = typeof admission.rejection === "number" ? admission.rejection : 401;
		return {
			ok: false,
			status,
			code: status === 403 ? "forbidden" : "unauthorized",
			error: status === 403 ? "禁止访问：请求未通过信任检查" : "未授权：需要有效的 DSH 会话凭证"
		};
	}
	if (admission.peer?.principal?.kind !== "owner") {
		return { ok: false, status: 403, code: "forbidden", error: "禁止访问：文件夹属于特权数据" };
	}
	return { ok: true };
}

function statusFor(error) {
	if (error instanceof SearchError) return error.status;
	if (error instanceof SessionDeleteError) return error.code === "no-artifact" ? 404 : 400;
	if (error instanceof SessionMoveError) return error.code === "target-exists" ? 409 : 400;
	if (error instanceof FolderTreeError) return 400;
	if (error?.code === "storage-unsafe") return 409;
	if (error?.code === "body-too-large") return 413;
	return 500;
}

export function apply(ctx) {
	const homePath = getService(ctx, "dshHomePath");
	const directory = typeof homePath === "function" ? homePath(PLUGIN_NAME) : join(fallbackHome(), PLUGIN_NAME);
	const storage = createFolderStorage(directory);
	const searchService = createSearchService(ctx, directory);
	/** @type {{ state: object, readOnly: boolean, loaded: boolean, repaired: string[] }} */
	const cache = { state: emptyState(), readOnly: false, loaded: false, repaired: [] };

	const load = async () => {
		if (cache.loaded) return cache;
		const read = await storage.read();
		cache.state = read.state;
		cache.readOnly = read.readOnly;
		cache.repaired = read.repaired;
		cache.loaded = true;
		if (read.corruptPath !== undefined) {
			ctx.logger?.warn?.(`folder document was unreadable; kept it at ${read.corruptPath}`);
		}
		for (const item of read.repaired) ctx.logger?.warn?.(`folder document repaired: ${item}`);
		return cache;
	};

	const handler = async (req, res, peer) => {
		const auth = authenticate(ctx, req, peer);
		if (!auth.ok) return send(res, auth.status, { ok: false, code: auth.code, error: auth.error });
		try {
			const path = new URL(req.url ?? "/", "http://localhost").pathname.slice(API_PREFIX.length) || "/";
			if (path !== "/op" && path !== "/state" && path !== "/move" && path !== "/delete" && path !== "/search") {
				return send(res, 404, { ok: false, code: "not-found", error: "未知接口" });
			}
			let op = { op: "get" };
			if (req.method === "POST") {
				const raw = await readBody(req);
				if (raw.trim() === "") return send(res, 400, { ok: false, code: "invalid-body", error: "请求体不能为空" });
				try {
					op = JSON.parse(raw);
				} catch {
					return send(res, 400, { ok: false, code: "invalid-json", error: "请求体不是合法 JSON" });
				}
				if (op === null || typeof op !== "object" || Array.isArray(op)) {
					return send(res, 400, { ok: false, code: "invalid-body", error: "请求体必须是 JSON 对象" });
				}
			} else if (req.method !== "GET") {
				return send(res, 405, { ok: false, code: "method-not-allowed", error: "仅支持 GET 与 POST" });
			}

			if (path === "/search") {
				if (op.op === "get") return send(res, 405, { ok: false, code: "method-not-allowed", error: "仅支持 POST" });
				const result = await searchService.search(op);
				return send(res, 200, { ok: true, ...result });
			}

			const current = await load();
			if (path === "/move") {
				if (op.op === "get") return send(res, 405, { ok: false, code: "method-not-allowed", error: "仅支持 POST" });
				const sessionId = typeof op.sessionId === "string" ? op.sessionId : "";
				const workspaceId = typeof op.workspaceId === "string" ? op.workspaceId : "";
				if (sessionId === "" || workspaceId === "") return send(res, 400, { ok: false, code: "invalid-body", error: "需要 sessionId 与 workspaceId" });
				const result = await moveSessionToWorkspace(ctx, { sessionId, workspaceId }, (message) => ctx.logger?.info?.(message));
				// The conversation now really lives there: drop the display-only override.
				const cleared = applyOperation(current.state, { op: "moveSessionToWorkspace", sessionId, workspaceId: null }, {});
				if (cleared.changed) {
					await storage.save(cleared.state);
					current.state = cleared.state;
					current.repaired = [];
				}
				return send(res, 200, { ok: true, moved: result.moved, path: result.path, state: current.state, readOnly: false, changed: cleared.changed });
			}
			if (path === "/delete") {
				if (op.op === "get") return send(res, 405, { ok: false, code: "method-not-allowed", error: "仅支持 POST" });
				const sessionId = typeof op.sessionId === "string" ? op.sessionId : "";
				if (sessionId === "") return send(res, 400, { ok: false, code: "invalid-body", error: "需要 sessionId" });
				await deleteStoredSession(ctx, { sessionId }, (message) => ctx.logger?.info?.(message));
				const { state, changed } = applyOperation(current.state, { op: "forgetSession", sessionId }, {});
				if (changed) {
					await storage.save(state);
					current.state = state;
					current.repaired = [];
				}
				return send(res, 200, { ok: true, deleted: true, state: current.state, readOnly: false, changed });
			}
			if (op.op === "get") {
				return send(res, 200, {
					ok: true,
					state: current.state,
					readOnly: current.readOnly,
					repaired: current.repaired
				});
			}
			if (current.readOnly) {
				return send(res, 409, {
					ok: false,
					code: "read-only",
					error: "文件夹由更新版本的 Harness 写入，当前版本只读",
					state: current.state,
					readOnly: true
				});
			}
			const { state, changed } = applyOperation(current.state, op, {});
			if (changed) {
				await storage.save(state);
				current.state = state;
				current.repaired = [];
			}
			return send(res, 200, { ok: true, state: current.state, readOnly: false, changed });
		} catch (error) {
			const status = statusFor(error);
			if (status === 500) ctx.logger?.error?.(`folder operation failed: ${error?.stack ?? error}`);
			return send(res, status, {
				ok: false,
				code: error?.code ?? "internal-error",
				error: error?.message ?? String(error)
			});
		}
	};

	ctx.effect(() =>
		ctx.webServer.register({
			kind: "prefix",
			path: API_PREFIX,
			handler
		})
	);

	// Build the prompt index once the server has settled. It is derived data and
	// a failure only means the first questions search will try again.
	ctx.effect(() => {
		const timer = setTimeout(() => {
			void searchService.warm();
		}, 2_500);
		timer.unref?.();
		return () => clearTimeout(timer);
	});

	ctx.logger?.info?.(`dsh-folder-tree: folder document at ${storage.path} (schema v${STATE_VERSION})`);
}
