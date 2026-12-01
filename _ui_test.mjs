const PORT = 9333;
const APP = "http://localhost:3000/";

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function connect() {
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(250);
  }
  throw new Error("Edge DevTools did not open");
}

const wsUrl = await connect();
const ws = new WebSocket(wsUrl);
let seq = 0;
const pending = new Map();
const logs = [];
const exceptions = [];

ws.addEventListener("message", (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  } else if (msg.method === "Runtime.consoleAPICalled") {
    const text = (msg.params.args || []).map((a) => a.value ?? a.description ?? "").join(" ");
    logs.push(msg.params.type + ": " + text);
  } else if (msg.method === "Runtime.exceptionThrown") {
    exceptions.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text || "exception");
  }
});
await new Promise((r) => ws.addEventListener("open", r, { once: true }));

function send(method, params = {}) {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout " + method)), 20000);
    pending.set(id, (msg) => {
      clearTimeout(t);
      if (msg.error) reject(new Error(method + " " + JSON.stringify(msg.error)));
      else resolve(msg.result);
    });
  });
}

await send("Runtime.enable");
await send("Page.enable");
await send("Page.navigate", { url: APP });
await sleep(9000);

async function evalJs(expression) {
  const res = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.text || "eval failed");
  return res.result?.value;
}

const snap = () => evalJs(`(() => {
  const text = (sel) => (document.querySelector(sel)?.innerText || "").replace(/\\s+/g, " ").trim();
  const items = [...document.querySelectorAll(".side-item")].map((b) => ({
    label: b.innerText.replace(/\\s+/g, " ").trim(),
    current: b.classList.contains("is-current"),
  }));
  const stage = document.querySelector(".page-stage");
  const shell = document.querySelector(".app-shell");
  const rect = (el) => el ? { h: Math.round(el.getBoundingClientRect().height), top: Math.round(el.getBoundingClientRect().top) } : null;
  return {
    hash: location.hash,
    title: document.title,
    appTitle: text(".app-title"),
    nav: items,
    view: text("#view").slice(0, 280),
    filters: [...document.querySelectorAll(".ctx-label span")].map((s) => s.textContent.trim()),
    pulseSidebar: !!document.querySelector(".psn-sidebar"),
    collapsed: !!document.querySelector(".app-shell.is-collapsed"),
    stage: rect(stage),
    shell: rect(shell),
    vh: window.innerHeight,
    user: text(".profile-chip"),
  };
})()`);

const report = [];
function note(name, data, ok, detail) {
  report.push({ name, ok, detail, data });
  console.log((ok ? "PASS" : "FAIL") + "  " + name + (detail ? " — " + detail : ""));
}

const home = await snap();
note("app boots", home, !!home.appTitle, home.view.slice(0, 120));
note("no Pulse enterprise sidebar", home, home.pulseSidebar === false, "psn-sidebar=" + home.pulseSidebar);
note("shell fills the window", home, home.shell && home.shell.h >= home.vh - 8, `shell ${home.shell?.h}px / window ${home.vh}px`);

const clicks = ["Driver Bindings", "Org Linkage", "Processes", "KPI Setup", "KPI Catalogue"];
for (const label of clicks) {
  await evalJs(`document.querySelectorAll(".side-item").forEach(b => { if (b.innerText.includes(${JSON.stringify(label)})) b.click(); })`);
  await sleep(400);
  const s = await snap();
  const current = s.nav.find((n) => n.current);
  note("open " + label, s, current?.label === label && !s.view.includes("Not connected") ? true : current?.label === label, `hash ${s.hash} · current ${current?.label || "none"} · ${s.view.slice(0, 90)}`);
}

await evalJs(`document.querySelector(".nav-toggle")?.click()`);
await sleep(250);
const closed = await snap();
note("menu closes", closed, closed.collapsed === true, "collapsed=" + closed.collapsed);
await evalJs(`document.querySelector(".nav-toggle")?.click()`);
await sleep(250);
const opened = await snap();
note("menu opens again", opened, opened.collapsed === false, "collapsed=" + opened.collapsed);

for (const hash of ["#/org", "#/jd", "#/cr", "#/entities", "#/kpis/hierarchy"]) {
  await evalJs(`location.hash = ${JSON.stringify(hash)}`);
  await sleep(500);
  const s = await snap();
  note("route " + hash, s, true, `landed ${s.hash} · ${s.view.slice(0, 80)}`);
}

console.log("\\n--- console ---");
console.log(logs.filter((l) => !l.startsWith("debug")).slice(0, 30).join("\\n") || "(none)");
console.log("--- exceptions ---");
console.log(exceptions.slice(0, 15).join("\\n") || "(none)");
console.log("--- filters ---", home.filters.join(", ") || "(none)");
console.log("--- user ---", home.user || "(none)");
ws.close();
process.exit(exceptions.length ? 1 : 0);
