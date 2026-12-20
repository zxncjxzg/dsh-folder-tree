import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	CACHE_FILE,
	CACHE_VERSION,
	createQuestionIndex,
	extractQuestionEvents,
	searchQuestionEntries
} from "../lib/question-index.js";

const prompt = (seq, time, text, kind = "user") => ({
	type: "user/message",
	seq,
	time,
	data: { source: { kind }, content: [{ type: "text", text }] }
});

const tempDirectory = () => fs.mkdtemp(join(tmpdir(), "dft-question-index-"));

async function writeArtifact(directory, name, header, events) {
	const filePath = join(directory, name);
	const body = [JSON.stringify(header), ...events.map((event) => JSON.stringify(event))].join("\n");
	await fs.writeFile(filePath, `${body}\n`);
	return filePath;
}

test("extractQuestionEvents keeps only typed prompts with text", () => {
	const events = [
		prompt(1, 1000, "  第一问  "),
		prompt(2, 1001, "系统注入", "skill-catalog"),
		{ type: "user/message", seq: 3, time: 1002, data: { source: { kind: "user" }, content: [{ type: "image" }] } },
		{ type: "user/message", seq: 4, time: 1003, data: { source: { kind: "user" }, content: "  字符串内容  " } },
		{ type: "assistant/message", seq: 5, time: 1004, data: { content: [{ type: "text", text: "回答" }] } }
	];
	assert.deepEqual(extractQuestionEvents(events), [
		{ seq: 1, time: 1000, text: "第一问" },
		{ seq: 4, time: 1003, text: "字符串内容" }
	]);
});

test("searchQuestionEntries returns the latest matching question per session", () => {
	const entries = new Map([
		["a", { questions: [
			{ seq: 1, time: 1000, text: "我想做一个毛玻璃侧栏" },
			{ seq: 2, time: 1002, text: "毛玻璃再改一版" }
		] }],
		["b", { questions: [{ seq: 1, time: 1003, text: "另一处毛玻璃" }] }],
		["c", { questions: [{ seq: 1, time: 1004, text: "无关" }] }]
	]);

	const page = searchQuestionEntries(entries, "毛玻璃", undefined, 1);
	assert.equal(page.total, 2);
	assert.equal(page.items.length, 1);
	assert.equal(page.items[0].sessionId, "b");
	assert.equal(page.hasMore, true);
	assert.match(page.items[0].snippet, /毛玻璃/);

	const scoped = searchQuestionEntries(entries, "毛玻璃", ["a"], 20);
	assert.deepEqual(scoped.items.map((item) => [item.sessionId, item.seq]), [["a", 2]]);
});

test("index builds from artifacts, skips subagents, caches, and merges live prompts", async (t) => {
	const directory = await tempDirectory();
	t.after(() => fs.rm(directory, { recursive: true, force: true }));
	const firstPath = await writeArtifact(directory, "first.jsonl", { id: "s1", cwd: "/work/a" }, [
		prompt(1, 1000, "历史问题一"),
		prompt(2, 1002, "毛玻璃侧栏怎么做"),
		prompt(3, 1003, "系统内容", "runtime-context")
	]);
	const secondPath = await writeArtifact(directory, "second.jsonl", { id: "s2", cwd: "/work/b" }, [
		prompt(1, 1001, "另一个毛玻璃问题")
	]);
	const hiddenPath = await writeArtifact(directory, "hidden.jsonl", { id: "s3", cwd: "/work/c", origin: "subagent" }, [
		prompt(1, 1004, "子代理毛玻璃")
	]);
	const artifacts = new Map([["s1", firstPath], ["s2", secondPath], ["s3", hiddenPath]]);
	const headers = [
		{ id: "s1", cwd: "/work/a" },
		{ id: "s2", cwd: "/work/b" },
		{ id: "s3", cwd: "/work/c", origin: "subagent" }
	];
	const live = [];
	const ctx = {
		get(name) {
			if (name === "sessionPersistence") {
				return {
					list: async () => headers.map((header) => ({ header })),
					locate: (header) => ({ path: artifacts.get(header.id) })
				};
			}
			if (name === "sessions") return { list: () => live };
			return undefined;
		}
	};

	const index = createQuestionIndex(ctx, directory, { refreshMs: 60_000 });
	const page = await index.search({ query: "毛玻璃", limit: 20 });
	assert.deepEqual(page.items.map((item) => item.sessionId).sort(), ["s1", "s2"]);
	assert.equal(page.total, 2);
	assert.equal(page.items.find((item) => item.sessionId === "s1").seq, 2);

	const scoped = await index.search({ query: "毛玻璃", sessionIds: ["s2"], limit: 20 });
	assert.deepEqual(scoped.items.map((item) => item.sessionId), ["s2"]);

	const cache = JSON.parse(await fs.readFile(join(directory, CACHE_FILE), "utf8"));
	assert.equal(cache.version, CACHE_VERSION);
	assert.deepEqual(Object.keys(cache.sessions).sort(), ["s1", "s2"]);

	live.push({
		header: { id: "s2", cwd: "/work/b" },
		log: [prompt(9, 1009, "直播中的毛玻璃问题")]
	});
	const merged = await index.search({ query: "直播中的", limit: 20 });
	assert.deepEqual(merged.items.map((item) => [item.sessionId, item.seq]), [["s2", 9]]);

	const stale = await index.search({ query: "毛玻璃", limit: 20 });
	assert.equal(stale.items.find((item) => item.sessionId === "s2").seq, 9);
});

test("index rebuilds when the cache is corrupt or an artifact changes", async (t) => {
	const directory = await tempDirectory();
	t.after(() => fs.rm(directory, { recursive: true, force: true }));
	const filePath = await writeArtifact(directory, "session.jsonl", { id: "s1", cwd: "/work/a" }, [
		prompt(1, 1000, "第一版问题")
	]);
	await fs.writeFile(join(directory, CACHE_FILE), "{not json");
	const ctx = {
		get(name) {
			if (name === "sessionPersistence") {
				return {
					list: async () => [{ header: { id: "s1", cwd: "/work/a" } }],
					locate: () => ({ path: filePath })
				};
			}
			return undefined;
		}
	};

	const first = createQuestionIndex(ctx, directory, { refreshMs: 0 });
	assert.equal((await first.search({ query: "第一版", limit: 20 })).total, 1);

	await writeArtifact(directory, "session.jsonl", { id: "s1", cwd: "/work/a" }, [
		prompt(1, 1000, "第一版问题"),
		prompt(2, 1001, "第二版问题")
	]);
	const second = createQuestionIndex(ctx, directory, { refreshMs: 0 });
	assert.equal((await second.search({ query: "第二版", limit: 20 })).total, 1);
});
