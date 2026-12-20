import test from "node:test";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createSearchService } from "../lib/search.js";

function fakeContext(provider, persistence) {
	return {
		get(name) {
			if (name === "sessionQuery") return provider;
			if (name === "sessionPersistence") return persistence;
			return undefined;
		}
	};
}

const hit = (id, snippet = "片段") => ({
	header: { id, cwd: "/work" },
	bestMatch: { sessionId: id, type: "user/message", snippet }
});

test("session search forwards the workspace id filter and maps hits", async () => {
	let request;
	const provider = {
		searchSessions: async (input) => {
			request = input;
			return { items: [hit("s1"), hit("s1"), hit("s2", "第二段"), { header: { id: "s3" }, bestMatch: { sessionId: "s3", type: "user/message" } }], nextCursor: "next" };
		}
	};
	const service = createSearchService(fakeContext(provider), join(tmpdir(), "dft-search-test"), { log: () => {} });
	const result = await service.search({
		query: "  毛玻璃  ",
		mode: "sessions",
		sessionIds: ["s1", "s2"],
		limit: 2
	});

	assert.equal(request.query, "毛玻璃");
	assert.deepEqual(request.sessionFilters, [{ kind: "id", values: ["s1", "s2"] }]);
	assert.equal(request.limit, 2);
	assert.deepEqual(result.items.map((item) => item.sessionId), ["s1", "s2"]);
	assert.equal(result.items[1].snippet, "第二段");
	assert.equal(result.hasMore, true);
});

test("session search skips the provider for an empty workspace scope", async () => {
	let called = false;
	const provider = {
		searchSessions: async () => {
			called = true;
			return { items: [] };
		}
	};
	const service = createSearchService(fakeContext(provider), join(tmpdir(), "dft-search-test"), { log: () => {} });
	const result = await service.search({ query: "x", sessionIds: [] });
	assert.deepEqual(result.items, []);
	assert.equal(called, false);
});

test("search rejects malformed queries and modes", async () => {
	const provider = { searchSessions: async () => ({ items: [] }) };
	const service = createSearchService(fakeContext(provider), join(tmpdir(), "dft-search-test"), { log: () => {} });
	await assert.rejects(service.search({ query: "   " }), (error) => error.code === "invalid-body" && error.status === 400);
	await assert.rejects(service.search({ query: "x".repeat(501) }), (error) => error.code === "invalid-body");
	await assert.rejects(service.search({ query: "x", mode: "all" }), (error) => error.code === "invalid-body");
	await assert.rejects(service.search({ query: "x", sessionIds: [""] }), (error) => error.code === "invalid-body");
});
