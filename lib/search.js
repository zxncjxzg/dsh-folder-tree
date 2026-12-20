/**
 * dsh-folder-tree · sidebar search endpoint.
 *
 * Two modes share one route:
 *  - `sessions` keeps the shipped content search (title matches are merged by
 *    the Client) and narrows it with the workspace's displayed session ids;
 *  - `questions` searches the literal prompt index, because the shipped FTS
 *    tokenizer cannot match Chinese substrings and cannot tell a typed prompt
 *    from a system-injected one.
 *
 * Workspace scope is a session-id list, not a `cwd`: the Client moves rows
 * between workspace groups for display only, and the sidebar must search what
 * the user sees.
 */
import { QuestionIndexError, createQuestionIndex } from "./question-index.js";

export const DEFAULT_RESULT_LIMIT = 20;
export const MAX_RESULT_LIMIT = 50;
export const MAX_QUERY_CODE_UNITS = 500;
export const MAX_SESSION_FILTER_IDS = 5_000;

const MESSAGE_TYPES = new Set(["user/message", "assistant/message"]);

export class SearchError extends Error {
	constructor(code, message, status = 400) {
		super(message);
		this.name = "SearchError";
		this.code = code;
		this.status = status;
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

function normalizeSessionIds(value) {
	if (value === undefined) return undefined;
	if (!Array.isArray(value)) throw new SearchError("invalid-body", "sessionIds 必须是字符串数组");
	if (value.length > MAX_SESSION_FILTER_IDS) throw new SearchError("invalid-body", `sessionIds 最多 ${MAX_SESSION_FILTER_IDS} 项`);
	const ids = [];
	const seen = new Set();
	for (const id of value) {
		if (typeof id !== "string" || id === "") throw new SearchError("invalid-body", "sessionIds 必须是非空字符串");
		if (seen.has(id)) continue;
		seen.add(id);
		ids.push(id);
	}
	return ids;
}

function normalizeLimit(value) {
	if (value === undefined) return DEFAULT_RESULT_LIMIT;
	if (typeof value !== "number" || !Number.isFinite(value)) throw new SearchError("invalid-body", "limit 必须是数字");
	return Math.min(MAX_RESULT_LIMIT, Math.max(1, Math.trunc(value)));
}

/**
 * @param ctx - Host context.
 * @param directory - folder-document directory (question cache lives here).
 * @param options - `{ logger? }`.
 */
export function createSearchService(ctx, directory, options = {}) {
	const log = options.log ?? ((message) => ctx.logger?.warn?.(message));
	const questionIndex = createQuestionIndex(ctx, directory, { log });

	const searchSessions = async (query, sessionIds, limit, signal) => {
		if (sessionIds !== undefined && sessionIds.length === 0) return { items: [], hasMore: false };
		const provider = service(ctx, "sessionQuery");
		if (provider === undefined || typeof provider.searchSessions !== "function") {
			throw new SearchError("search-unavailable", "当前运行时没有会话搜索服务", 503);
		}
		let page;
		try {
			page = await provider.searchSessions({
				query,
				eventFilters: [
					{ kind: "type", values: ["user/message", "assistant/message"] },
					{ kind: "surface", values: ["current"] }
				],
				...(sessionIds === undefined ? {} : { sessionFilters: [{ kind: "id", values: sessionIds }] }),
				limit
			}, { signal });
		} catch (error) {
			throw new SearchError("search-failed", `会话搜索失败: ${error?.message ?? error}`, 500);
		}
		const seen = new Set();
		const items = [];
		for (const hit of Array.isArray(page?.items) ? page.items : []) {
			const header = hit?.header;
			const match = hit?.bestMatch;
			if (typeof header?.id !== "string" || header.cwd === undefined) continue;
			if (typeof match?.sessionId !== "string" || match.sessionId !== header.id) continue;
			if (!MESSAGE_TYPES.has(match.type) || seen.has(header.id)) continue;
			seen.add(header.id);
			items.push({
				sessionId: header.id,
				snippet: typeof match.snippet === "string" ? match.snippet : ""
			});
			if (items.length >= limit) break;
		}
		return {
			items,
			hasMore: page?.nextCursor !== undefined
		};
	};

	const search = async (input, exec = {}) => {
		const query = typeof input?.query === "string" ? input.query.trim() : "";
		if (query === "") throw new SearchError("invalid-body", "query 不能为空");
		if (query.length > MAX_QUERY_CODE_UNITS) throw new SearchError("invalid-body", `query 最多 ${MAX_QUERY_CODE_UNITS} 个字符`);
		const mode = input.mode ?? "sessions";
		if (mode !== "sessions" && mode !== "questions") throw new SearchError("invalid-body", "mode 必须是 sessions 或 questions");
		const sessionIds = normalizeSessionIds(input.sessionIds);
		const limit = normalizeLimit(input.limit);

		if (mode === "questions") {
			if (sessionIds !== undefined && sessionIds.length === 0) return { mode, items: [], hasMore: false };
			try {
				const page = await questionIndex.search({ query, sessionIds, limit });
				return { mode, items: page.items, hasMore: page.hasMore };
			} catch (error) {
				if (error instanceof QuestionIndexError) throw new SearchError(error.code, error.message, 503);
				throw new SearchError("search-failed", `提问搜索失败: ${error?.message ?? error}`, 500);
			}
		}
		const page = await searchSessions(query, sessionIds, limit, exec.signal);
		return { mode, items: page.items, hasMore: page.hasMore };
	};

	return {
		search,
		warm: () => questionIndex.warm(),
		questionIndex
	};
}
