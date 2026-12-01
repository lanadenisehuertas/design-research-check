#!/usr/bin/env node
// Usage: node preview.mjs <RUN> [--port 0] [--host 127.0.0.1] [--open] [--idle-minutes 120]
// A live visual preview of the proposals in the user's browser, so the user sees the real pages (desktop and
// phone side by side, live, scrollable, with their motion) instead of reading a description, and picks one with a
// click. The pick is written to RUN/choice.json: { "proposal": "b", "note": "...", "at": "<iso>" }. Pages reload
// by themselves when a file in proposals/ changes, so the agent can revise while the user watches.
// The agent does not need to look at the preview itself: it reads choice.json, a few bytes.
// Security: binds to 127.0.0.1 by default and every request needs the session key in the URL (?key=) or the cookie
// it sets, so another tab or machine cannot read the run or post a pick. Serves files inside RUN only.
// Run it in the background (Claude Code: run_in_background). It writes RUN/preview.json { url, port, pid } and
// prints the URL; give the user the whole URL, key included. Stops after --idle-minutes without a request.
import { createServer } from "node:http";
import { existsSync, readFileSync, readdirSync, statSync, watch, writeFileSync, createReadStream } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const VALUED = new Set(["--port", "--host", "--idle-minutes"]);
const runDir = args.find((a, i) => !a.startsWith("--") && !VALUED.has(args[i - 1]));
if (!runDir || !existsSync(runDir) || !statSync(runDir).isDirectory()) {
  console.error("usage: preview.mjs <RUN> [--port 0] [--host 127.0.0.1] [--open] [--idle-minutes 120]");
  process.exit(2);
}
const RUN = resolve(runDir);
const host = opt("host", "127.0.0.1");
const key = randomBytes(16).toString("hex");
const idleMs = Math.max(1, Number(opt("idle-minutes", "120")) || 120) * 60_000;
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml", ".avif": "image/avif", ".woff2": "font/woff2", ".woff": "font/woff", ".glb": "model/gltf-binary", ".gltf": "model/gltf+json", ".mp4": "video/mp4", ".webm": "video/webm" };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Proposal files and what art-direction.md says about each (name and concept), for the labels. */
export function listProposals(dir) {
  const p = join(dir, "proposals");
  const files = existsSync(p) ? readdirSync(p).filter((f) => f.endsWith(".html") && !f.endsWith(".compare.html")).sort() : [];
  const ad = existsSync(join(dir, "art-direction.md")) ? readFileSync(join(dir, "art-direction.md"), "utf8") : "";
  const cards = new Map();
  for (const part of ad.split(/^##\s+/m).slice(1)) {
    const m = part.match(/^([A-Ca-c])\s*[:.)-]?\s*(.*)/);
    if (!m) continue;
    const concept = part.match(/^[-*]\s*\**Concept\**:\s*(.+)$/im)?.[1] ?? "";
    cards.set(m[1].toLowerCase(), { name: m[2].trim(), concept: /^</.test(concept) ? "" : concept });
  }
  return files.map((f) => {
    const id = f.replace(/\.html$/, "");
    const card = cards.get(id.slice(0, 1).toLowerCase()) ?? {};
    return { id, file: `proposals/${f}`, name: card.name || `Proposal ${id.toUpperCase()}`, concept: card.concept || "" };
  });
}

function choice() {
  try { return JSON.parse(readFileSync(join(RUN, "choice.json"), "utf8")); } catch { return null; }
}

function gallery() {
  const props = listProposals(RUN);
  const picked = choice()?.proposal;
  const extra = ["board.html", "compare.html", "case-study.html"].filter((f) => existsSync(join(RUN, f)));
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Proposals</title><style>
:root{--ground:#f4f2ee;--ink:#151515;--muted:#5c5a55;--line:#d6d2ca;--pick:#1d5c3f}
*{box-sizing:border-box}body{margin:0;background:var(--ground);color:var(--ink);font:15px/1.5 system-ui,sans-serif}
header{display:flex;flex-wrap:wrap;gap:8px 24px;align-items:baseline;padding:20px clamp(16px,3vw,40px);border-bottom:1px solid var(--line)}
header h1{font-size:20px;margin:0}header a{color:var(--ink)}header span{color:var(--muted)}
article{padding:24px clamp(16px,3vw,40px);border-bottom:1px solid var(--line)}
.head{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:baseline;margin-bottom:12px}
.head h2{font-size:22px;margin:0}.head p{margin:0;color:var(--muted);flex:1 1 360px}
.views{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:16px;align-items:start}
.desk,.phone{position:relative;overflow:hidden;background:#fff;border:1px solid var(--line)}
.desk{aspect-ratio:1440/900}.phone{width:300px;aspect-ratio:390/844}
.desk iframe,.phone iframe{position:absolute;top:0;left:0;border:0;transform-origin:0 0}
.desk iframe{width:1440px;height:900px}.phone iframe{width:390px;height:844px}
.actions{display:flex;gap:12px;align-items:center;margin-top:12px}
button{font:600 15px/1 system-ui,sans-serif;padding:12px 18px;border:1px solid var(--ink);background:var(--ink);color:#fff;cursor:pointer}
button:focus-visible,a:focus-visible{outline:3px solid var(--pick);outline-offset:2px}
.picked button{background:var(--pick);border-color:var(--pick)}
input{font:15px/1.2 system-ui,sans-serif;padding:11px 12px;border:1px solid var(--line);flex:1 1 auto;min-width:0}
@media (max-width:900px){.views{grid-template-columns:1fr}.phone{width:100%;max-width:390px}}
</style></head><body>
<header><h1>${props.length} proposals</h1><span>Scroll inside each frame. Pick one, add a note if you want changes.</span>${extra.map((f) => `<a href="/run/${f}" target="_blank">${esc(f)}</a>`).join("")}</header>
${props.map((p) => `<article id="${esc(p.id)}" class="${picked === p.id ? "picked" : ""}">
<div class="head"><h2>${esc(p.name)}</h2><p>${esc(p.concept)}</p><a href="/run/${esc(p.file)}" target="_blank">Open full page</a></div>
<div class="views"><div class="desk"><iframe title="${esc(p.name)}, desktop" src="/run/${esc(p.file)}" loading="lazy"></iframe></div>
<div class="phone"><iframe title="${esc(p.name)}, phone" src="/run/${esc(p.file)}" loading="lazy"></iframe></div></div>
<form class="actions" data-id="${esc(p.id)}"><input name="note" aria-label="Note for ${esc(p.name)}" placeholder="Optional: what to change"><button>${picked === p.id ? "Picked" : `Pick ${esc(p.id.toUpperCase())}`}</button></form>
</article>`).join("") || "<article><p>No proposals yet. This page reloads when they arrive.</p></article>"}
<script>
const fit=()=>document.querySelectorAll(".desk,.phone").forEach(b=>{const f=b.querySelector("iframe");f.style.transform="scale("+(b.clientWidth/parseFloat(getComputedStyle(f).width))+")"});
addEventListener("resize",fit);fit();
document.querySelectorAll("form.actions").forEach(f=>f.addEventListener("submit",async e=>{e.preventDefault();
 const r=await fetch("/pick",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({proposal:f.dataset.id,note:f.note.value})});
 if(r.ok)location.reload();}));
new EventSource("/events").onmessage=()=>location.reload();
</script></body></html>`;
}

const clients = new Set();
let timer = null;
let last = Date.now();
const notify = () => { clearTimeout(timer); timer = setTimeout(() => { for (const c of clients) c.write("data: reload\n\n"); }, 250); };
for (const sub of ["proposals", "."]) {
  try { watch(join(RUN, sub), (_, f) => { if (!f || /\.(html|css|js|png|webp|jpg|md)$/i.test(f)) notify(); }); } catch {}
}

function authorized(req, url) {
  const cookie = /(?:^|;\s*)drc_key=([a-f0-9]+)/.exec(req.headers.cookie ?? "")?.[1];
  return url.searchParams.get("key") === key || cookie === key;
}

const server = createServer((req, res) => {
  last = Date.now();
  const url = new URL(req.url, "http://localhost");
  if (!authorized(req, url)) { res.writeHead(403, { "content-type": "text/plain" }); return res.end("Forbidden: open the full URL the agent gave you, including ?key="); }
  if (url.searchParams.get("key") === key) res.setHeader("set-cookie", `drc_key=${key}; HttpOnly; SameSite=Strict; Path=/`);
  if (url.pathname === "/") { res.writeHead(200, { "content-type": TYPES[".html"], "cache-control": "no-store" }); return res.end(gallery()); }
  if (url.pathname === "/events") {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
    res.write(": open\n\n");
    clients.add(res);
    return req.on("close", () => clients.delete(res));
  }
  if (url.pathname === "/pick" && req.method === "POST") {
    let body = "";
    req.on("data", (c) => { body += c; if (body.length > 10_000) req.destroy(); });
    return req.on("end", () => {
      let data;
      try { data = JSON.parse(body); } catch { res.writeHead(400); return res.end("bad json"); }
      const ids = listProposals(RUN).map((p) => p.id);
      if (!ids.includes(data.proposal)) { res.writeHead(400); return res.end("unknown proposal"); }
      const pick = { proposal: data.proposal, note: String(data.note ?? "").slice(0, 2000), at: new Date().toISOString() };
      writeFileSync(join(RUN, "choice.json"), JSON.stringify(pick, null, 2) + "\n");
      console.log(`picked ${pick.proposal}${pick.note ? `: ${pick.note}` : ""}`);
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify(pick));
    });
  }
  if (url.pathname.startsWith("/run/")) {
    const rel = decodeURIComponent(url.pathname.slice(5));
    const file = resolve(RUN, rel);
    if (!(file === RUN || file.startsWith(RUN + sep)) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, { "content-type": TYPES[extname(file).toLowerCase()] ?? "application/octet-stream", "cache-control": "no-store" });
    return createReadStream(file).pipe(res);
  }
  res.writeHead(404);
  res.end("not found");
});

server.listen(Number(opt("port", "0")) || 0, host, () => {
  const { port } = server.address();
  const shown = host === "0.0.0.0" ? "localhost" : host;
  const info = { url: `http://${shown}:${port}/?key=${key}`, port, pid: process.pid };
  writeFileSync(join(RUN, "preview.json"), JSON.stringify(info, null, 2) + "\n");
  console.log(JSON.stringify({ status: "ok", ...info }));
  if (args.includes("--open")) {
    // No shell: the URL goes to the system opener as one argument.
    const opener = process.platform === "win32" ? "explorer.exe" : process.platform === "darwin" ? "open" : "xdg-open";
    try { spawn(opener, [info.url], { stdio: "ignore", detached: true }).on("error", () => {}).unref(); } catch {}
  }
});
setInterval(() => { if (Date.now() - last > idleMs) { console.log("idle, stopping"); process.exit(0); } }, 30_000).unref();
