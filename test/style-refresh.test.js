import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../client/client.js", import.meta.url), "utf8");

function extractFunction(name) {
	const start = source.indexOf(`function ${name}(`);
	assert.notEqual(start, -1, `missing ${name}`);
	let parens = 0;
	let body = -1;
	for (let index = start + "function ".length + name.length; index < source.length; index += 1) {
		if (source[index] === "(") parens += 1;
		else if (source[index] === ")") {
			parens -= 1;
			if (parens === 0) {
				body = source.indexOf("{", index);
				break;
			}
		}
	}
	assert.notEqual(body, -1, `missing body of ${name}`);
	let depth = 0;
	for (let index = body; index < source.length; index += 1) {
		if (source[index] === "{") depth += 1;
		else if (source[index] === "}") {
			depth -= 1;
			if (depth === 0) return source.slice(start, index + 1);
		}
	}
	throw new Error(`unterminated ${name}`);
}

function loadSync(document) {
	return new Function("document", `${extractFunction("syncPluginStyle")}\nreturn syncPluginStyle;`)(document);
}

function makeDocument(existing) {
	const appended = [];
	const document = {
		querySelector: () => existing,
		createElement: (tagName) => ({ tagName, dataset: {}, textContent: "" }),
		head: { appendChild: (node) => appended.push(node) }
	};
	return { document, appended };
}

const TAG = "dsh-folder-tree/folder-tree.module.css";

test("a cold page gets the plugin stylesheet appended once", () => {
	const { document, appended } = makeDocument(null);
	loadSync(document)(TAG, ".a{}", "dsh-folder-tree");
	assert.equal(appended.length, 1);
	assert.equal(appended[0].tagName, "style");
	assert.equal(appended[0].dataset.plugin, "dsh-folder-tree");
	assert.equal(appended[0].dataset.pluginCss, TAG);
	assert.equal(appended[0].textContent, ".a{}");
});

test("a warm page replaces the old stylesheet text instead of skipping it", () => {
	const existing = { dataset: {}, textContent: ".stale{}" };
	const { document, appended } = makeDocument(existing);
	loadSync(document)(TAG, ".new{}", "dsh-folder-tree");
	assert.equal(appended.length, 0);
	assert.equal(existing.textContent, ".new{}");
});

test("every stylesheet injection goes through the refreshable helper", () => {
	assert.equal(source.split("syncPluginStyle(").length - 1, 7, "one definition plus six call sites");
});

test("the group new-session button is a borderless icon button with hover-only background", () => {
	const rest = source.match(/\.dft_groupAdd\{[^}]*\}/)?.[0] ?? "";
	const hover = source.match(/\.dft_groupAdd:hover\{[^}]*\}/)?.[0] ?? "";
	assert.match(rest, /background:0 0/);
	assert.match(rest, /border:0/);
	assert.doesNotMatch(rest, /interactive-bg-hover/);
	assert.match(hover, /background:var\(--dsw-alias-interactive-bg-hover\)/);
});
