// Dev-only: navigate the single CDP page and evaluate one expression in it.
// usage: node tools/eval.mjs <url> <expression> [waitMs]
const url = process.argv[2];
const expression = process.argv[3];
const waitMs = Number(process.argv[4] ?? 4000);
if (!url || !expression) throw new Error("usage: node tools/eval.mjs <url> <expression> [waitMs]");

let list = await (await fetch("http://127.0.0.1:9333/json/list")).json();
const pages = list.filter((target) => target.type === "page");
for (const stale of pages.slice(1)) await fetch(`http://127.0.0.1:9333/json/close/${stale.id}`).catch(() => {});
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
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  if (msg.method === "Runtime.consoleAPICalled" && ["log", "warning", "error"].includes(msg.params.type)) {
    logs.push(`[console.${msg.params.type}] ${msg.params.args.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 300)}`);
  }
  if (msg.method === "Runtime.exceptionThrown") logs.push(`[exception] ${msg.params.exceptionDetails.exception?.description?.slice(0, 300) ?? msg.params.exceptionDetails.text}`);
});
await new Promise((resolve) => ws.addEventListener("open", resolve));
const send = (method, params = {}) => new Promise((resolve) => {
  const messageId = ++id;
  pending.set(messageId, resolve);
  ws.send(JSON.stringify({ id: messageId, method, params }));
});
await send("Page.enable");
await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
await send("Page.navigate", { url });
await new Promise((resolve) => setTimeout(resolve, waitMs));
const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
if (result.result?.exceptionDetails) {
  console.log("EXCEPTION", JSON.stringify(result.result.exceptionDetails.exception?.description ?? result.result.exceptionDetails.text));
} else {
  console.log(JSON.stringify(result.result?.result?.value ?? null, null, 2));
}
if (logs.length > 0) console.log(logs.join("\n"));
ws.close();
