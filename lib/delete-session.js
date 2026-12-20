/**
 * dsh-folder-tree · deleting one stored conversation.
 *
 * The platform exposes no delete command (the session controller can create,
 * rename, fork and prompt, but never remove), so this module removes the
 * artifact itself and then repairs every index that pointed at it. The order is
 * deliberate: stop writers first, detach accounting second, unlink last — an
 * interrupted delete leaves an orphan file (harmless) instead of an index entry
 * without a file (which breaks the workspace domain on the next boot).
 */
import { readdir, rm, stat } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";

export class SessionDeleteError extends Error {
	/** @param {string} code @param {string} message */
	constructor(code, message) {
		super(message);
		this.name = "SessionDeleteError";
		this.code = code;
	}
}

/**
 * Resolve the directory holding one session artifact.
 * @param {object} persistence
 * @param {string} sessionId
 * @returns {Promise<string>}
 */
async function sessionDirectory(persistence, sessionId) {
	const snapshots = await persistence.list();
	const snapshot = snapshots.find((row) => row.header?.id === sessionId);
	if (snapshot === undefined) throw new SessionDeleteError("no-artifact", "这个对话还没有写入磁盘，没有可删除的文件");
	const located = typeof persistence.locate === "function" ? persistence.locate(snapshot.header) : undefined;
	if (located === undefined || typeof located.path !== "string") throw new SessionDeleteError("unsupported", "当前会话后端不支持删除");
	const directory = dirname(located.path);
	if (basename(directory) !== sessionId) throw new SessionDeleteError("unsupported", "会话目录不符合预期，已中止删除");
	return directory;
}

/**
 * @param {string} directory
 * @returns {Promise<boolean>}
 */
async function directoryExists(directory) {
	return await stat(directory).then(() => true, () => false);
}

/**
 * Delete one conversation: stop its writer, drop it from every index, then
 * remove the artifact directory.
 *
 * @param {object} ctx plugin context (needs sessionPersistence, workspaceRegistry, sessions)
 * @param {{ sessionId: string }} input
 * @param {(message: string) => void} [log]
 * @returns {Promise<{ deleted: boolean, directory: string }>}
 */
export async function deleteStoredSession(ctx, { sessionId }, log) {
	const persistence = ctx.sessionPersistence;
	const registry = ctx.workspaceRegistry;
	const sessions = ctx.sessions;
	if (persistence === undefined || typeof persistence.list !== "function") throw new SessionDeleteError("unsupported", "当前会话后端不支持删除");

	const directory = await sessionDirectory(persistence, sessionId);
	const live = typeof sessions?.get === "function" ? sessions.get(sessionId) : undefined;

	if (live !== undefined) {
		try {
			await sessions.flush(live);
		} catch (error) {
			log?.(`flush before delete failed: ${error instanceof Error ? error.message : String(error)}`);
		}
		// The store entry owns the write-behind path; detaching it retires the
		// writer and tells connected clients to drop the row.
		try {
			const entry = sessions.store?.get?.(sessionId);
			if (entry !== undefined && typeof entry.detach === "function") entry.detach();
		} catch (error) {
			log?.(`detach before delete failed: ${error instanceof Error ? error.message : String(error)}`);
		}
		try {
			ctx.emit?.("session/disposed", { id: sessionId });
		} catch {
			/* best-effort: the client already drops the row on the next snapshot */
		}
	}

	// Accounting first: a stale session id would make the workspace domain fail
	// its integrity check on the next boot.
	if (registry !== undefined && typeof registry.list === "function") {
		const run = async () => {
			for (const entity of registry.list()) {
				if (entity.record?.sessionIds?.includes(sessionId) === true || entity.sessionIds.includes(sessionId)) await entity.detachSession(sessionId);
			}
			registry.headers?.delete?.(sessionId);
			registry.sessionPaths?.delete?.(sessionId);
			registry.missingSessionPaths?.delete?.(sessionId);
		};
		if (typeof registry.enqueueOperation === "function") await registry.enqueueOperation(run);
		else await run();
	}

	if (await directoryExists(directory)) await rm(directory, { recursive: true, force: true });
	// Drop the encoded-cwd parent when this was its last session.
	const parent = dirname(directory);
	await readdir(parent).then(
		async (entries) => {
			if (entries.filter((name) => !name.startsWith(".")).length === 0) await rm(parent, { recursive: true, force: true });
		},
		() => {}
	);

	return { deleted: true, directory: resolve(directory) };
}

