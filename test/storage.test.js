import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, writeFile, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createFolderStorage } from "../lib/storage.js";
import { applyOperation, emptyState } from "../lib/store.js";

async function workspace() {
	return mkdtemp(join(tmpdir(), "dsh-folder-tree-"));
}

test("save then read round-trips the document", async () => {
	const dir = await workspace();
	const storage = createFolderStorage(dir);
	const first = applyOperation(emptyState(), { op: "createFolder", name: "客户端" }, { id: () => "f1" });
	await storage.save(first.state);
	const read = await storage.read();
	assert.equal(read.readOnly, false);
	assert.equal(read.state.version, 1);
	assert.deepEqual(read.state.folders.map((folder) => [folder.id, folder.name]), [["f1", "客户端"]]);
	const onDisk = JSON.parse(await readFile(join(dir, "folders.v1.json"), "utf8"));
	assert.equal(typeof onDisk.updatedAt, "string");
});

test("missing file reads as an empty state and creates the directory with 0700", async () => {
	const dir = join(await workspace(), "nested");
	const storage = createFolderStorage(dir);
	const read = await storage.read();
	assert.deepEqual(read.state, emptyState());
	const info = await stat(dir);
	assert.equal(info.mode & 0o777, 0o700);
});

test("a newer document version is readable but read-only", async () => {
	const dir = await workspace();
	await writeFile(
		join(dir, "folders.v1.json"),
		JSON.stringify({ version: 9, folders: [{ id: "x", name: "未来", parentId: null, order: 1 }] })
	);
	const storage = createFolderStorage(dir);
	const read = await storage.read();
	assert.equal(read.readOnly, true);
	assert.equal(read.state.folders[0].name, "未来");
});

test("unparsable JSON is moved aside instead of overwritten", async () => {
	const dir = await workspace();
	await writeFile(join(dir, "folders.v1.json"), "{ not json");
	const read = await createFolderStorage(dir).read();
	assert.ok(read.corruptPath !== undefined);
	assert.deepEqual(read.state, emptyState());
	const names = await readdir(dir);
	assert.ok(names.some((name) => name.startsWith("folders.v1.corrupt-")), names.join(","));
});

test("the previous document survives as .bak and no temp file is left", async () => {
	const dir = await workspace();
	const storage = createFolderStorage(dir);
	const one = applyOperation(emptyState(), { op: "createFolder", name: "第一" }, { id: () => "a" });
	await storage.save(one.state);
	const two = applyOperation(one.state, { op: "createFolder", name: "第二" }, { id: () => "b" });
	await storage.save(two.state);
	const backup = JSON.parse(await readFile(join(dir, "folders.v1.bak.json"), "utf8"));
	assert.deepEqual(backup.folders.map((folder) => folder.name), ["第一"]);
	const names = await readdir(dir);
	assert.deepEqual(names.filter((name) => name.endsWith(".tmp")), []);
});

test("concurrent saves are serialized", async () => {
	const dir = await workspace();
	const storage = createFolderStorage(dir);
	const state = applyOperation(emptyState(), { op: "createFolder", name: "并发" }, { id: () => "c" }).state;
	await Promise.all([storage.save(state), storage.save(state), storage.save(state)]);
	const names = (await readdir(dir)).filter((name) => name.endsWith(".tmp"));
	assert.deepEqual(names, []);
	assert.equal(JSON.parse(await readFile(join(dir, "folders.v1.json"), "utf8")).folders.length, 1);
});
