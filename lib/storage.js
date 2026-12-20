/**
 * dsh-folder-tree · folder document on disk.
 *
 * One JSON file next to the profile's data (`~/.dsh/dsh-folder-tree/`). Writes
 * are atomic (temp file → fsync → rename → fsync directory), keep the previous
 * document as `.bak`, and never follow a symlink. A newer document version is
 * opened read-only instead of being downgraded, and unparsable JSON is moved
 * aside rather than deleted so nothing the user wrote is lost.
 */
import { constants as fsConstants } from "node:fs";
import * as fs from "node:fs/promises";
import { join } from "node:path";
import { STATE_VERSION, emptyState, normalizeState } from "./store.js";

export const FILE_NAME = "folders.v1.json";
const BACKUP_NAME = "folders.v1.bak.json";

function timestamp(date) {
	return date.toISOString().replace(/[:.]/g, "-");
}

async function ensureDirectory(io, directory) {
	await io.mkdir(directory, { recursive: true, mode: 0o700 });
	const info = await io.lstat(directory);
	if (!info.isDirectory() || info.isSymbolicLink()) {
		throw Object.assign(new Error("数据目录必须是普通目录"), { code: "storage-unsafe" });
	}
}

/**
 * @param directory - absolute directory that holds the document
 * @param options - { io?: fs-like, now?: () => Date }
 */
export function createFolderStorage(directory, options = {}) {
	const io = options.io ?? fs;
	const now = options.now ?? (() => new Date());
	const path = join(directory, FILE_NAME);
	const backupPath = join(directory, BACKUP_NAME);
	let queue = Promise.resolve();

	const enqueue = (operation) => {
		const result = queue.then(operation);
		queue = result.catch(() => {});
		return result;
	};

	const readDocument = async () => {
		await ensureDirectory(io, directory);
		let content;
		try {
			const info = await io.lstat(path);
			if (!info.isFile() || info.isSymbolicLink()) {
				throw Object.assign(new Error("数据文件必须是普通文件"), { code: "storage-unsafe" });
			}
			content = await io.readFile(path, "utf8");
		} catch (error) {
			if (error.code === "ENOENT") return { state: emptyState(), readOnly: false, repaired: [] };
			throw error;
		}
		let raw;
		try {
			raw = JSON.parse(content);
		} catch {
			const corruptPath = join(directory, `folders.v1.corrupt-${timestamp(now())}.json`);
			await io.rename(path, corruptPath).catch(() => {});
			return { state: emptyState(), readOnly: false, repaired: [], corruptPath };
		}
		const version = typeof raw?.version === "number" ? raw.version : 0;
		if (version > STATE_VERSION) {
			// A newer Harness wrote this document: show it, but never rewrite it.
			const { state } = normalizeState(raw);
			return { state, readOnly: true, repaired: [] };
		}
		const { state, repaired } = normalizeState(raw);
		return { state, readOnly: false, repaired };
	};

	const writeDocument = async (state) => {
		await ensureDirectory(io, directory);
		const body = `${JSON.stringify({ ...state, version: STATE_VERSION, updatedAt: now().toISOString() }, null, 2)}\n`;
		const tempPath = join(directory, `.${FILE_NAME}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp`);
		const handle = await io.open(tempPath, fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_EXCL, 0o600);
		try {
			await handle.writeFile(body, "utf8");
			await handle.sync();
		} finally {
			await handle.close();
		}
		// Keep one generation so a bad save can be diagnosed after the fact.
		await io.copyFile(path, backupPath).catch(() => {});
		await io.rename(tempPath, path);
		const dir = await io.open(directory, fsConstants.O_RDONLY);
		try {
			await dir.sync();
		} finally {
			await dir.close();
		}
	};

	return {
		path,
		/** Serialized: two tabs saving at once cannot interleave rename+backup. */
		read: () => enqueue(readDocument),
		save: (state) => enqueue(() => writeDocument(state))
	};
}
