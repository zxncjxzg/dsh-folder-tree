// Dev-only: drive a real HTML5 drag through CDP (trusted events).
// usage: node tools/drag.mjs <url> <fromSelector> <toSelector> [waitMs]
const url = process.argv[2];
const fromSel = process.argv[3];
const toSel = process.argv[4];
const waitMs = Number(process.argv[5] ?? 4000);
if (!url || !fromSel || !toSel) throw new Error("usage: node tools/drag.mjs <url> <fromSelector> <toSelector> [waitMs]");

let list = await (await fetch("http://127.0.0.1:9333/json/list")).json();
const pages = list.filter((t) => t.type === "page");
for (const stale of pages.slice(1)) await fetch(`http://127.0.0.1:9333/json/close/${stale.id}`).catch(() => {});
if (pages.length === 0) {
  await fetch("http://127.0.0.1:9333/json/new?about:blank", { method: "PUT" }).catch(() => {});
  list = await (await fetch("http://127.0.0.1:9333/json/list")).json();
}
const page = list.find((t) => t.type === "page");
if (!page) throw new Error("no CDP page target — start headless Chrome first");
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const events = [];
const waiters = [];
ws.addEventListener("message", (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
  if (!msg.method) return;
  events.push(msg);
  for (const w of waiters.slice()) {
    if (w.method === msg.method) { waiters.splice(waiters.indexOf(w), 1); w.resolve(msg.params); }
  }
});
const waitFor = (method, ms = 3000) => new Promise((resolve, reject) => {
  const w = { method, resolve };
  waiters.push(w);
  setTimeout(() => {
    const i = waiters.indexOf(w);
    if (i >= 0) { waiters.splice(i, 1); reject(new Error(`timeout waiting ${method}`)); }
  }, ms);
});
await new Promise((r) => ws.addEventListener("open", r));
const send = (method, params = {}) => new Promise((resolve) => {
  const messageId = ++id;
  pending.set(messageId, resolve);
  ws.send(JSON.stringify({ id: messageId, method, params }));
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const evaluate = async (expression) => {
  const res = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) throw new Error(res.result.exceptionDetails.exception?.description ?? "evaluate failed");
  return res.result?.result?.value;
};

await send("Page.enable");
await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
await send("Page.navigate", { url });
await sleep(waitMs);

const rects = await evaluate(`(() => {
  const center = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    el.scrollIntoView({ block: "center" });
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
  };
  return { from: center(${JSON.stringify(fromSel)}), to: center(${JSON.stringify(toSel)}) };
})()`);
if (!rects.from || !rects.to) throw new Error("selector not found: " + JSON.stringify(rects));
await sleep(300);

await send("Input.setInterceptDrags", { enabled: true });
const intercepted = waitFor("Input.dragIntercepted", 4000);
await send("Input.dispatchMouseEvent", { type: "mousePressed", x: rects.from.x, y: rects.from.y, button: "left", buttons: 1, clickCount: 1 });
for (let step = 1; step <= 6; step += 1) {
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: rects.from.x + step * 6, y: rects.from.y + step * 4, button: "left", buttons: 1 });
  await sleep(60);
}
const { data } = await intercepted;
await send("Input.dispatchDragEvent", { type: "dragEnter", x: rects.to.x, y: rects.to.y, data });
await sleep(120);
await send("Input.dispatchDragEvent", { type: "dragOver", x: rects.to.x, y: rects.to.y, data });
await sleep(200);
await send("Input.dispatchDragEvent", { type: "drop", x: rects.to.x, y: rects.to.y, data });
await sleep(1200);
await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: rects.to.x, y: rects.to.y, button: "left", clickCount: 1 });
await send("Input.setInterceptDrags", { enabled: false });

const state = await evaluate(`fetch("/dsh-folder-tree/api/state").then(r => r.json()).then(j => ({ sessions: j.state.placement.sessions, workspaces: j.state.placement.workspaces }))`);
console.log(JSON.stringify({ rects, state }, null, 2));
ws.close();
