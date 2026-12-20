/**
 * Relocating a stored session into another workspace directory.
 *
 * DSH derives workspace membership from the session header's `cwd`, so a real
 * move has to rewrite the artifact: change the header, publish it beside the
 * target workspace, and rebind whatever still writes to the old path. The
 * artifact stays where the persistence backend would look for that header id,
 * including its original file name (generation/format version), because the
 * catalogue names files after the *current* format version while stored logs
 * may legitimately be older.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { zstdCompressSync, zstdDecompressSync } from "node:zlib";

const ZSTD_MAGIC = 0xfd2fb528;
const HIDDEN_SUFFIX = ".dsh-folder-tree-moved";
const WORKING_DIRECTORY_EVENT = "working-directory/change";

export class SessionMoveError extends Error {
	constructor(code, message, options) {
		super(message, options);
		this.name = "SessionMoveError";
		this.code = code;
	}
}

/** Split a concatenated zstd stream into its frames (the writer appends one frame per batch). */
function splitZstdFrames(buffer) {
	const frames = [];
	let offset = 0;
	while (offset + 4 <= buffer.length) {
		if (buffer.readUInt32LE(offset) !== ZSTD_MAGIC) throw new SessionMoveError("corrupt", "会话文件的 zstd 帧头无效，已中止移动");
		const start = offset;
		offset += 4;
		const descriptor = buffer[offset];
		offset += 1;
		const frameContentSizeFlag = descriptor >> 6;
		const singleSegment = (descriptor >> 5) & 1;
		const checksum = (descriptor >> 2) & 1;
		const dictionaryFlag = descriptor & 3;
		if (!singleSegment) offset += 1;
		offset += [0, 1, 2, 4][dictionaryFlag];
		offset += singleSegment ? [1, 2, 4, 8][frameContentSizeFlag] : [0, 2, 4, 8][frameContentSizeFlag];
		for (;;) {
			if (offset + 3 > buffer.length) throw new SessionMoveError("corrupt", "会话文件的 zstd 块被截断，已中止移动");
			const header = buffer[offset] | (buffer[offset + 1] << 8) | (buffer[offset + 2] << 16);
			offset += 3;
			const last = header & 1;
			const type = (header >> 1) & 3;
			const size = header >>> 3;
			offset += type === 1 ? 1 : size;
			if (last === 1) break;
		}
		if (checksum === 1) offset += 4;
		if (offset > buffer.length) throw new SessionMoveError("corrupt", "会话文件的 zstd 帧被截断，已中止移动");
		frames.push(buffer.subarray(start, offset));
	}
	return frames;
}

export async function decodeArtifact(filePath, buffer) {
	if (!filePath.endsWith(".zstd")) return buffer.toString("utf8");
	const frames = splitZstdFrames(buffer);
	const parts = frames.map((frame) => zstdDecompressSync(frame));
	return Buffer.concat(parts).toString("utf8");
}

async function encodeArtifact(filePath, text, isZstd) {
	if (!isZstd) return Buffer.from(text, "utf8");
	const newline = text.indexOf("\n");
	const headerLine = newline === -1 ? text : text.slice(0, newline);
	const rest = newline === -1 ? "" : text.slice(newline + 1);
	const headerFrame = zstdCompressSync(Buffer.from(`${headerLine}\n`, "utf8"));
	if (rest === "") return headerFrame;
	return Buffer.concat([headerFrame, zstdCompressSync(Buffer.from(rest, "utf8"))]);
}

/** Rewrite the working-directory events that would otherwise fold the old cwd back in. */
function rewriteWorkingDirectory(text, fromPath, toPath) {
	const newline = "\n";
	const lines = text.split(newline);
	let changed = 0;
	for (let index = 1; index < lines.length; index += 1) {
		const line = lines[index];
		if (!line.includes(WORKING_DIRECTORY_EVENT)) continue;
		let event;
		try {
			event = JSON.parse(line);
		} catch {
			throw new SessionMoveError("corrupt", "会话日志里有一行无法解析，已中止移动");
		}
		if (event?.type !== WORKING_DIRECTORY_EVENT) continue;
		const cwd = event.data?.cwd;
		if (cwd !== fromPath) continue;
		lines[index] = JSON.stringify({ ...event, data: { ...event.data, cwd: toPath } });
		changed += 1;
	}
	return changed === 0 ? text : lines.join(newline);
}

async function syncDirectory(directory) {
	let handle;
	try {
		handle = await fs.open(directory, "r");
		await handle.sync();
	} catch {
		// Directory fsync is best effort; the rename itself is already atomic.
	} finally {
		await handle?.close().catch(() => {});
	}
}

function liveWriterOf(persistence, sessionId) {
	const writers = persistence?.tracker?.writers;
	return typeof writers?.get === "function" ? writers.get(sessionId) : undefined;
}

/**
 * Move one stored session into `workspaceId` by rewriting its artifact `cwd`.
 * Throws a SessionMoveError with a stable `code` on every refusal.
 */
export async function moveSessionToWorkspace(ctx, { sessionId, workspaceId }, log = () => {}) {
	const persistence = ctx.get("sessionPersistence");
	const registry = ctx.get("workspaceRegistry");
	const sessions = ctx.get("sessions");
	if (persistence === undefined || registry === undefined) throw new SessionMoveError("unsupported", "当前运行时没有暴露会话持久化服务，无法移动");
	if (typeof persistence.locate !== "function") throw new SessionMoveError("unsupported", "当前存储后端不支持定位会话文件");
	const target = registry.get(workspaceId);
	if (target === undefined) throw new SessionMoveError("unknown-workspace", "目标工作区不存在");
	const snapshots = await persistence.list();
	const snapshot = snapshots.find((row) => row.header?.id === sessionId);
	if (snapshot === undefined) throw new SessionMoveError("no-artifact", "这个对话还没有写入磁盘，先发一条消息再移动");
	const header = snapshot.header;
	if (header.origin === "subagent") throw new SessionMoveError("subagent", "子代理会话不能移动");
	if (header.cwd === target.path) {
		await registry.enqueueOperation(async () => {
			await target.attachSession(sessionId);
		});
		return { moved: false, sessionId, workspaceId, path: target.path };
	}
	const source = persistence.locate(header);
	const destinationDirectory = path.dirname(persistence.locate({ ...header, cwd: target.path }).path);
	const sourcePath = source.path;
	const destinationPath = path.join(destinationDirectory, path.basename(sourcePath));
	const live = sessions?.get?.(sessionId);
	if (live !== undefined) await sessions.flush(live);
	let raw;
	try {
		raw = await fs.readFile(sourcePath);
	} catch (error) {
		if (error?.code === "ENOENT") throw new SessionMoveError("no-artifact", "找不到这个对话的会话文件，无法移动");
		throw error;
	}
	const isZstd = sourcePath.endsWith(".zstd");
	const text = await decodeArtifact(sourcePath, raw);
	const newline = text.indexOf("\n");
	if (newline === -1) throw new SessionMoveError("corrupt", "会话文件缺少正文，已中止移动");
	const headerLine = text.slice(0, newline);
	const body = text.slice(newline + 1);
	let storedHeader;
	try {
		storedHeader = JSON.parse(headerLine);
	} catch {
		throw new SessionMoveError("corrupt", "会话文件头无法解析，已中止移动");
	}
	if (storedHeader.id !== sessionId) throw new SessionMoveError("corrupt", "会话文件头与目标对话不一致，已中止移动");
	const rehomedBody = rewriteWorkingDirectory(body, storedHeader.cwd, target.path);
	const newHeader = Object.freeze({ ...storedHeader, cwd: target.path });
	const encoded = await encodeArtifact(destinationPath, `${JSON.stringify(newHeader)}\n${rehomedBody}`, isZstd);
	await fs.mkdir(destinationDirectory, { recursive: true, mode: 0o700 });
	const exists = await fs.stat(destinationPath).then(() => true, () => false);
	if (exists) throw new SessionMoveError("target-exists", "目标工作区里已经有同名会话文件，为避免覆盖已中止");
	const temporaryPath = path.join(destinationDirectory, `.${path.basename(sourcePath)}.${process.pid}.dft-move.tmp`);
	const hiddenPath = `${sourcePath}${HIDDEN_SUFFIX}`;
	let published = false;
	let hidden = false;
	try {
		const handle = await fs.open(temporaryPath, "wx", 0o600);
		try {
			await handle.writeFile(encoded);
			await handle.sync();
		} finally {
			await handle.close();
		}
		await fs.rename(sourcePath, hiddenPath);
		hidden = true;
		await fs.rename(temporaryPath, destinationPath);
		published = true;
		await syncDirectory(destinationDirectory);
		await syncDirectory(path.dirname(sourcePath));
	} catch (error) {
		await fs.unlink(temporaryPath).catch(() => {});
		if (hidden) await fs.rename(hiddenPath, sourcePath).catch(() => {});
		if (published) await fs.unlink(destinationPath).catch(() => {});
		throw new SessionMoveError("publish-failed", `会话文件替换失败：${error.message}`, { cause: error });
	}
	// In-memory view: retarget appends, the header index, and the live session.
	const writer = liveWriterOf(persistence, sessionId);
	if (writer !== undefined && writer !== null) writer.header = newHeader;
	if (live !== undefined) live.header = newHeader;
	try {
		await registry.enqueueOperation(async () => {
			// Detach before the index moves: `entity.sessionIds` is computed from the
			// stored path, so once `sessionPaths` points at the target workspace the old
			// workspace can no longer see the session it still holds in its record.
			const previous = registry.list().find((entity) => entity.id !== target.id && (entity.record?.sessionIds?.includes(sessionId) === true || entity.sessionIds.includes(sessionId)));
			if (previous !== undefined) await previous.detachSession(sessionId);
			registry.headers?.set?.(sessionId, newHeader);
			registry.sessionPaths?.set?.(sessionId, target.path);
			registry.missingSessionPaths?.delete?.(sessionId);
			await target.attachSession(sessionId);
		});
	} catch (error) {
		// Put the artifact back so membership and disk keep telling the same story.
		await fs.rename(destinationPath, hiddenPath).catch(() => {});
		await fs.rename(hiddenPath, sourcePath).catch(() => {});
		throw new SessionMoveError("attach-failed", `会话文件已写入目标目录但归属更新失败，已回滚：${error.message}`, { cause: error });
	}
	await fs.unlink(hiddenPath).catch((error) => log?.(`leftover cleanup failed: ${error.message}`));
	// The projection folds `working-directory/change` events over `header.cwd`, and a
	// live session has already folded the pre-move directory — record the change the
	// same way a user `cd` would. Cold sessions need nothing: their header is the
	// initial projection value and a stale event was rewritten above.
	if (live !== undefined && typeof live.append === "function") {
		try {
			live.append("working-directory/change", { cwd: target.path });
		} catch (error) {
			log?.(`could not record the working-directory change: ${error instanceof Error ? error.message : String(error)}`);
		}
	}
	// The old directory usually keeps only its lease file; drop it when it is empty.
	await fs.rmdir(path.dirname(sourcePath)).catch(() => {});
	log?.(`moved session ${sessionId} to ${target.path}`);
	return { moved: true, sessionId, workspaceId, path: target.path };
}
