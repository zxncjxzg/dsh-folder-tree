import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const manifest = JSON.parse(
	readFileSync(new URL("../package.json", import.meta.url), "utf8")
);
const source = readFileSync(
	new URL("../client/client.js", import.meta.url),
	"utf8"
);

test("client module registration id matches the published package name", () => {
	const registered = source.match(
		/window\.__ModuleLoader__\.load\(\{\s*id:\s*"([^"]+)"/
	);
	assert.notEqual(registered, null, "missing client module registration");
	assert.equal(
		registered[1],
		manifest.name,
		"a scoped package that registers under a different id never activates"
	);
});
