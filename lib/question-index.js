/**
 * dsh-folder-tree · searchable index of the questions the user actually typed.
 *
 * The shipped session search runs through SQLite FTS. Its tokenizer indexes a
 * whole contiguous Han run as one token, so a Chinese substring query matches
 * nothing; it also cannot tell a typed prompt from a system-injected one. This
 * module keeps a tiny literal index of `user/message` events whose
 * `data.source.kind` is `user`, which is the one signal the core marks real
 * prompts with.
 *
 * Historical sessions are read from their artifacts and cached by mtime/size;
 * live sessions are merged from memory on every search so a prompt sent a
 * second ago is searchable before the writer flushes it.
 */
import { promises as fs } from "node:fs";
import { join } from "node:path";
import { decodeArtifact } from "./move-session.js";

export const CACHE_FILE = "questions.v1.json";
export const CACHE_VERSION = 1;
const DEFAULT_REFRESH_MS = 5_000;
const SNIPPET_LENGTH = 240;
const SNIPPET_LEAD = 60;

export class QuestionIndexError extends Error {
	constructor(code, message) {
		super(message);
		this.name = "QuestionIndexError";
		this.code = code;
	}
}

function service(ctx, name) {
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

function isSubagent(header) {
	return header?.origin === "subagent";
}

/** Text parts of one `user/message`; an image-only prompt has no searchable text. */
function messageText(event) {
	const content = event?.data?.content;
	if (typeof content === "string") return content.trim();
	if (!Array.isArray(content)) return "";
	return content.filter((part) => part?.type === "text" && typeof part.text === "string").map((part) => part.text).join("\n").trim();
}

/** Real typed prompts only; system-injected `user/message` events carry another source kind. */
export function extractQuestionEvents(events) {
	const questions = [];
	for (const event of events) {
		if (event?.type !== "user/message") continue;
		if (event?.data?.source?.kind !== "user") continue;
		const text = messageText(event);
		if (text === "") continue;
		questions.push({
			seq: Number.isInteger(event.seq) ? event.seq : 0,
			time: typeof event.time === "number" && Number.isFinite(event.time) ? event.time : 0,
			text
		});
	}
	return questions;
}

function parseArtifact(text) {
	const source = text.startsWith("\ufeff") ? text.slice(1) : text;
	const newline = source.indexOf("\n");
	if (newline === -1) return undefined;
	const events = [];
	for (const line of source.slice(newline + 1).split("\n")) {
		if (line.trim() === "") continue;
		try {
			events.push(JSON.parse(line));
		} catch {
			// A trailing partial write is normal while a session is live; skip it.
		}
	}
	return { events };
}

function validEntry(value) {
	return value !== null && typeof value === "object" && typeof value.cwd === "string" && typeof value.mtimeMs === "number" && typeof value.size === "number" && Array.isArray(value.questions) && value.questions.every((question) => question !== null && typeof question === "object" && Number.isInteger(question.seq) && typeof question.time === "number" && typeof question.text === "string");
}

function snippetAround(text, index) {
	if (text.length <= SNIPPET_LENGTH) return text;
	let start = Math.max(0, index - SNIPPET_LEAD);
	let end = Math.min(text.length, start + SNIPPET_LENGTH);
	if (end - start < SNIPPET_LENGTH) start = Math.max(0, end - SNIPPET_LENGTH);
	return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}

function laterQuestion(candidate, current) {
	if (current === undefined) return true;
	return candidate.time > current.time || candidate.time === current.time && candidate.seq > current.seq;
}

/**
 * Pure search over `sessionId → { questions }` entries: one latest matching
 * question per session, newest question first.
 */
export function searchQuestionEntries(entries, query, sessionIds, limit = 20) {
	const needle = query.trim().toLowerCase();
	if (needle === "") return { items: [], hasMore: false, total: 0 };
	const scope = sessionIds === undefined ? undefined : new Set(sessionIds);
	const hits = [];
	for (const [sessionId, entry] of entries) {
		if (scope !== undefined && !scope.has(sessionId)) continue;
		let best;
		for (const question of entry.questions) {
			const index = question.text.toLowerCase().indexOf(needle);
			if (index === -1 || !laterQuestion(question, best)) continue;
			best = { ...question, index };
		}
		if (best === undefined) continue;
		hits.push({
			sessionId,
			seq: best.seq,
			time: best.time,
			snippet: snippetAround(best.text, best.index)
		});
	}
	hits.sort((left, right) => right.time - left.time || right.seq - left.seq);
	const total = hits.length;
	return { items: hits.slice(0, limit), hasMore: total > limit, total };
}

/**
 * @param ctx - Host context (services are read lazily so the plugin can load
 *   before the search backend is ready).
 * @param directory - folder-document directory; the cache lives beside it.
 * @param options - `{ now?, refreshMs?, log? }` for tests and diagnostics.
 */
export function createQuestionIndex(ctx, directory, options = {}) {
	const now = options.now ?? Date.now;
	const refreshMs = options.refreshMs ?? DEFAULT_REFRESH_MS;
	const log = options.log ?? (() => {});
	const cachePath = join(directory, CACHE_FILE);
	/** @type {Map<string, {cwd: string, mtimeMs: number, size: number, questions: object[]}>} */
	let entries = new Map();
	let loaded = false;
	let loadPromise;
	let refreshPromise;
	let lastScan = 0;

	const readCache = async () => {
		let raw;
		try {
			raw = JSON.parse(await fs.readFile(cachePath, "utf8"));
		} catch (error) {
			if (error?.code !== "ENOENT") log(`question cache unreadable: ${error?.message ?? error}`);
			return;
		}
		if (raw?.version !== CACHE_VERSION || raw.sessions === null || typeof raw.sessions !== "object") return;
		for (const [sessionId, value] of Object.entries(raw.sessions)) {
			if (validEntry(value)) entries.set(sessionId, {
				cwd: value.cwd,
				mtimeMs: value.mtimeMs,
				size: value.size,
				questions: value.questions
			});
		}
	};

	const writeCache = async () => {
		await fs.mkdir(directory, { recursive: true, mode: 0o700 });
		const body = `${JSON.stringify({
			version: CACHE_VERSION,
			updatedAt: new Date(now()).toISOString(),
			sessions: Object.fromEntries(entries)
		})}\n`;
		const temporaryPath = join(directory, `.${CACHE_FILE}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp`);
		try {
			await fs.writeFile(temporaryPath, body, { mode: 0o600 });
			await fs.rename(temporaryPath, cachePath);
		} catch (error) {
			await fs.unlink(temporaryPath).catch(() => {});
			log(`question cache not saved: ${error?.message ?? error}`);
		}
	};

	const refresh = async () => {
		const persistence = service(ctx, "sessionPersistence");
		if (persistence === undefined || typeof persistence.list !== "function" || typeof persistence.locate !== "function") {
			throw new QuestionIndexError("search-unavailable", "当前运行时没有暴露会话持久化服务，无法搜索提问");
		}
		const snapshots = await persistence.list();
		const next = new Map();
		let changed = false;
		for (const snapshot of snapshots) {
			const header = snapshot?.header;
			const sessionId = header?.id;
			if (typeof sessionId !== "string" || sessionId === "" || isSubagent(header) || typeof header.cwd !== "string") continue;
			let located;
			try {
				located = persistence.locate(header);
			} catch {
				continue;
			}
			if (located === undefined || typeof located.path !== "string") continue;
			let stat;
			try {
				stat = await fs.stat(located.path);
			} catch {
				continue;
			}
			const previous = entries.get(sessionId);
			if (previous !== undefined && previous.mtimeMs === stat.mtimeMs && previous.size === stat.size && previous.cwd === header.cwd) {
				next.set(sessionId, previous);
				continue;
			}
			let questions = [];
			try {
				const raw = await fs.readFile(located.path);
				const parsed = parseArtifact(await decodeArtifact(located.path, raw));
				if (parsed !== undefined) questions = extractQuestionEvents(parsed.events);
			} catch (error) {
				log(`question index skipped ${sessionId}: ${error?.message ?? error}`);
			}
			next.set(sessionId, {
				cwd: header.cwd,
				mtimeMs: stat.mtimeMs,
				size: stat.size,
				questions
			});
			changed = true;
		}
		if (!changed && next.size !== entries.size) changed = true;
		entries = next;
		lastScan = now();
		if (changed) await writeCache();
	};

	const runRefresh = () => {
		if (refreshPromise !== undefined) return refreshPromise;
		refreshPromise = refresh().finally(() => {
			refreshPromise = undefined;
		});
		return refreshPromise;
	};

	const load = () => {
		if (loaded) return Promise.resolve();
		if (loadPromise !== undefined) return loadPromise;
		loadPromise = (async () => {
			await readCache();
			await runRefresh();
			loaded = true;
		})().finally(() => {
			loadPromise = undefined;
		});
		return loadPromise;
	};

	const ensure = async () => {
		if (!loaded) return load();
		if (now() - lastScan < refreshMs) return;
		try {
			await runRefresh();
		} catch (error) {
			log(`question index refresh failed: ${error?.message ?? error}`);
		}
	};

	const liveEntries = () => {
		const sessions = service(ctx, "sessions");
		if (sessions === undefined || typeof sessions.list !== "function") return new Map();
		let list;
		try {
			list = sessions.list();
		} catch (error) {
			log(`live sessions unreadable: ${error?.message ?? error}`);
			return new Map();
		}
		if (!Array.isArray(list)) return new Map();
		const live = new Map();
		for (const session of list) {
			const header = session?.header;
			const sessionId = header?.id;
			if (typeof sessionId !== "string" || sessionId === "" || isSubagent(header) || typeof header.cwd !== "string") continue;
			if (!Array.isArray(session.log)) continue;
			live.set(sessionId, {
				cwd: header.cwd,
				mtimeMs: 0,
				size: 0,
				questions: extractQuestionEvents(session.log)
			});
		}
		return live;
	};

	const search = async ({ query, sessionIds, limit = 20 }) => {
		await ensure();
		const merged = new Map(entries);
		for (const [sessionId, entry] of liveEntries()) merged.set(sessionId, entry);
		if (sessionIds !== undefined && sessionIds.length === 0) return { items: [], hasMore: false, total: 0 };
		return searchQuestionEntries(merged, query, sessionIds, limit);
	};

	return {
		cachePath,
		search,
		/** Build the cache in the background; a later search awaits the same work. */
		warm: () => load().catch((error) => log(`question index warm failed: ${error?.message ?? error}`)),
		/** Test/diagnostic access; callers must not mutate the returned map. */
		snapshot: () => entries
	};
}
