// A live page session for measuring a page in a real browser: navigate, run a script in the page, scroll, take
// screenshots. Engines: Playwright if installed; otherwise the system Chrome or Edge over the DevTools protocol
// (needs Node 22+, which has a global WebSocket). The browser runs headless in a throwaway profile, with its own
// honest user agent, and never signs in: a page that answers with a login wall or a bot check is reported blocked.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { findBrowser } from "./audit.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BLOCK_TITLE = /just a moment|attention required|access denied|verify you are human|are you a robot|captcha|sign in|log in/i;

async function playwrightSession({ width, height }) {
  let spec = "playwright";
  try { spec = pathToFileURL(createRequire(join(process.cwd(), "package.json")).resolve("playwright")).href; } catch {}
  const { chromium } = await import(spec);
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "no-preference" });
  const page = await context.newPage();
  let status = 0;
  return {
    engine: "playwright",
    async goto(url) { const res = await page.goto(url, { waitUntil: "load", timeout: 45000 }); status = res ? res.status() : 0; return status; },
    evaluate: (expr) => page.evaluate(expr),
    screenshot: ({ fullPage = false } = {}) => page.screenshot({ type: "png", fullPage }),
    async scrollTo(y) { await page.evaluate((v) => window.scrollTo(0, v), y); },
    close: () => browser.close(),
  };
}

async function cdpSession({ width, height }) {
  if (typeof WebSocket === "undefined") throw new Error("measuring a live page needs Playwright or Node 22+ (for its built-in WebSocket)");
  const bin = findBrowser();
  if (!bin) throw new Error("no Chrome, Edge or Chromium found");
  const profile = mkdtempSync(join(tmpdir(), "drc-session-"));
  const proc = spawn(bin, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
    "--remote-debugging-port=0", `--user-data-dir=${profile}`, `--window-size=${width},${height}`, "about:blank"], { stdio: "ignore" });
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  if (!existsSync(portFile)) { proc.kill(); throw new Error("the browser did not open its DevTools port"); }
  const port = readFileSync(portFile, "utf8").split("\n")[0].trim();
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page"); } catch {}
    if (!target) await sleep(100);
  }
  if (!target) { proc.kill(); throw new Error("no page target in the browser"); }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error("could not connect to the browser")); });
  let id = 0;
  const pending = new Map(), waiters = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(typeof m.data === "string" ? m.data : m.data.toString());
    if (msg.id && pending.has(msg.id)) { const p = pending.get(msg.id); pending.delete(msg.id); msg.error ? p.rej(new Error(msg.error.message)) : p.res(msg.result); }
    else if (msg.method) for (const w of waiters.slice()) if (w.method === msg.method && w.test(msg.params)) { waiters.splice(waiters.indexOf(w), 1); w.res(msg.params); }
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const n = ++id; pending.set(n, { res, rej }); ws.send(JSON.stringify({ id: n, method, params })); });
  const once = (method, test = () => true, ms = 45000) => new Promise((res, rej) => {
    const w = { method, test, res }; waiters.push(w);
    setTimeout(() => { const i = waiters.indexOf(w); if (i >= 0) { waiters.splice(i, 1); rej(new Error(`timed out waiting for ${method}`)); } }, ms);
  });
  await send("Page.enable");
  await send("Network.enable");
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 640 });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
  return {
    engine: "system-browser",
    async goto(url) {
      const doc = once("Network.responseReceived", (p) => p.type === "Document");
      const loaded = once("Page.loadEventFired");
      await send("Page.navigate", { url });
      const res = await doc.catch(() => null);
      await loaded.catch(() => {});
      return res ? res.response.status : 0;
    },
    async evaluate(expr) {
      const r = await send("Runtime.evaluate", { expression: typeof expr === "function" ? `(${expr})()` : expr, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    // fullPage keeps the viewport (so 100vh stays one screen) and captures beyond it, the whole document height.
    async screenshot({ fullPage = false } = {}) {
      if (!fullPage) return Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64");
      const { cssContentSize: c } = await send("Page.getLayoutMetrics");
      const clip = { x: 0, y: 0, width: Math.ceil(c.width), height: Math.min(Math.ceil(c.height), 16000), scale: 1 };
      return Buffer.from((await send("Page.captureScreenshot", { format: "png", clip, captureBeyondViewport: true })).data, "base64");
    },
    async scrollTo(y) { await send("Runtime.evaluate", { expression: `window.scrollTo(0, ${Math.round(y)})` }); },
    async close() {
      const exited = new Promise((r) => (proc.exitCode !== null ? r() : proc.once("exit", r)));
      send("Browser.close").catch(() => {}); // the browser closes before it can answer, so never wait for the reply
      await Promise.race([exited, sleep(1500)]);
      try { ws.close(); } catch {}
      await Promise.race([exited, sleep(3000)]);
      proc.kill();
      for (let i = 0; i < 10; i++) { // Windows keeps the profile locked for a moment after the browser exits
        try { rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(300); }
      }
    },
  };
}

/** Opens a session at a viewport size. Playwright first, then the system browser. */
export async function openSession({ width = 1440, height = 900 } = {}) {
  try { return await playwrightSession({ width, height }); }
  catch (e) { if (!/Cannot find|ERR_MODULE_NOT_FOUND/.test(String(e?.message ?? e))) throw e; }
  return cdpSession({ width, height });
}

/** True when a loaded page is a login wall, a bot check or an error page rather than the work itself. */
export function looksBlocked({ status, title }) {
  return status === 401 || status === 403 || status === 429 || status >= 500 || BLOCK_TITLE.test(title || "");
}

export { sleep };
