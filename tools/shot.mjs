// Dev-only: screenshot the running Harness Web UI through CDP and print
// console/exception events. Not shipped (`files` in package.json omits tools/).
//
// usage: node tools/shot.mjs <url> <out.png> [waitMs] [width] [height]
const url = process.argv[2];
const out = process.argv[3] ?? "/tmp/dsh-shot.png";
const waitMs = Number(process.argv[4] ?? 6000);
const width = Number(process.argv[5] ?? 1440);
const height = Number(process.argv[6] ?? 900);

let list = await (await fetch("http://127.0.0.1:9333/json/list")).json();
// Keep exactly one page target: stale tabs from earlier runs keep reconnect loops
// and pollute the console capture (their stacks point at old ports).
const pages = list.filter((target) => target.type === "page");
for (const stale of pages.slice(1)) {
  await fetch(`http://127.0.0.1:9333/json/close/${stale.id}`).catch(() => {});
}
if (pages.length === 0) {
  await fetch("http://127.0.0.1:9333/json/new?about:blank", { method: "PUT" }).catch(() => {});
  list = await (await fetch("http://127.0.0.1:9333/json/list")).json();
}
const page = list.find((target) => target.type === "page");
if (!page) throw new Error("no CDP page target — start headless Chrome first");
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const logs = [];
ws.addEventListener("message", (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
    return;
  }
  if (msg.method === "Runtime.consoleAPICalled" && (msg.params.type === "error" || msg.params.type === "warning")) {
    logs.push(`[console.${msg.params.type}] ${msg.params.args.map((a) => a.value ?? a.description ?? "").join(" ")}`);
  }
  if (msg.method === "Runtime.exceptionThrown") {
    logs.push(`[exception] ${msg.params.exceptionDetails.text} ${msg.params.exceptionDetails.exception?.description ?? ""}`);
  }
  if (msg.method === "Log.entryAdded" && (msg.params.entry.level === "error" || msg.params.entry.level === "warning")) {
    logs.push(`[log.${msg.params.entry.level}] ${msg.params.entry.text}`);
  }
});
await new Promise((resolve) => ws.addEventListener("open", resolve));
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const messageId = ++id;
    pending.set(messageId, resolve);
    ws.send(JSON.stringify({ id: messageId, method, params }));
  });
await send("Page.enable");
await send("Runtime.enable");
await send("Log.enable");
await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile: false });
await send("Page.navigate", { url });
await new Promise((resolve) => setTimeout(resolve, waitMs));
if (process.env.DFT_PRECAPTURE) {
	const evaluated = await send("Runtime.evaluate", { expression: process.env.DFT_PRECAPTURE, awaitPromise: true, returnByValue: true });
	if (evaluated.exceptionDetails) console.error("precapture failed:", JSON.stringify(evaluated.exceptionDetails).slice(0, 400));
	await new Promise((resolve) => setTimeout(resolve, 800));
}
const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
if (!shot.result?.data) {
  console.error("capture failed", JSON.stringify(shot).slice(0, 600));
  process.exit(2);
}
const { writeFile } = await import("node:fs/promises");
await writeFile(out, Buffer.from(shot.result.data, "base64"));
if (logs.length > 0) console.log(logs.join("\n"));
console.log(`saved ${out}`);
ws.close();
