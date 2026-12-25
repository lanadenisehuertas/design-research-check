// A live page session for measuring a page in a real browser: navigate, run one of our own scripts in the page,
// scroll, take screenshots. Two engines (the first two rungs of the ladder in lib/engines.mjs): Playwright if it is
// installed with its browser; otherwise the system Chrome, Edge or Chromium over the DevTools protocol (needs the
// global WebSocket of Node 22+). The browser runs headless in a throwaway profile that is always removed, with its
// own honest user agent, and never signs in: a login wall or a bot check is reported blocked.
// Only scripts that ship with the plugin are evaluated in the page; nothing the page says is ever evaluated.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { findBrowser, launchPlaywright } from "./engines.mjs";
import { makeTempDir, removeDir, spawnTracked, killTree } from "./cleanup.mjs";
import { BLOCK_TITLE } from "./net.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NAV_TIMEOUT = 45000;

/** `promise`, or `late` after `ms`. The timer is cleared: one left running keeps a finished script alive. */
function within(promise, ms, late) {
  let timer;
  return Promise.race([promise, new Promise((r) => { timer = setTimeout(r, ms, late); })]).finally(() => clearTimeout(timer));
}

async function playwrightSession({ width, height }) {
  const browser = await launchPlaywright();
  try {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "no-preference" });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    return {
      engine: "playwright",
      async goto(url) { const res = await page.goto(url, { waitUntil: "load", timeout: NAV_TIMEOUT }); return res ? res.status() : 0; },
      evaluate: (expr) => page.evaluate(expr),
      screenshot: ({ fullPage = false } = {}) => page.screenshot({ type: "png", fullPage }),
      async scrollTo(y) { await page.evaluate((v) => window.scrollTo(0, v), y); },
      close: () => browser.close().catch(() => {}),
    };
  } catch (e) {
    await browser.close().catch(() => {});
    throw e;
  }
}

/** One DevTools connection: send a command, wait for an event. */
async function connect(address) {
  const ws = new WebSocket(address);
  let id = 0, closed = false;
  const pending = new Map(), waiters = [];
  ws.onmessage = (m) => {
    let msg;
    try { msg = JSON.parse(typeof m.data === "string" ? m.data : m.data.toString()); } catch { return; }
    if (msg.id && pending.has(msg.id)) { const p = pending.get(msg.id); pending.delete(msg.id); clearTimeout(p.timer); msg.error ? p.rej(new Error(msg.error.message)) : p.res(msg.result); }
    else if (msg.method) for (const w of waiters.slice()) if (w.method === msg.method && w.test(msg.params)) { waiters.splice(waiters.indexOf(w), 1); w.res(msg.params); }
  };
  const opened = await within(new Promise((res) => { ws.onopen = () => res(true); ws.onerror = () => res(false); }), 10000, false);
  if (!opened) { try { ws.close(); } catch {} throw new Error("could not connect to the browser"); }
  ws.onclose = () => { closed = true; for (const p of pending.values()) { clearTimeout(p.timer); p.rej(new Error("the browser closed the connection")); } pending.clear(); };
  const send = (method, params = {}, ms = 30000) => new Promise((res, rej) => {
    if (closed) { rej(new Error("the browser closed the connection")); return; }
    const n = ++id;
    const timer = setTimeout(() => { pending.delete(n); rej(new Error(`the browser did not answer ${method} within ${ms / 1000} s`)); }, ms);
    pending.set(n, { res, rej, timer });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const once = (method, test = () => true, ms = NAV_TIMEOUT) => new Promise((res, rej) => {
    // The timer is cleared on success and never keeps the process alive after the work is done.
    const timer = setTimeout(() => { const i = waiters.indexOf(w); if (i >= 0) { waiters.splice(i, 1); rej(new Error(`timed out waiting for ${method}`)); } }, ms);
    timer.unref?.();
    const w = { method, test, res: (v) => { clearTimeout(timer); res(v); } };
    waiters.push(w);
  });
  return { send, once, isClosed: () => closed, close: () => { try { ws.close(); } catch {} } };
}

/**
 * Starts the system browser once, for several sessions. Starting and closing it takes seconds, a session in it a
 * fraction of one, so a script that renders more than one width opens one browser and passes it to openSession().
 * Each session has its own window and its own cookies, storage and cache, as if it were a fresh browser.
 */
export async function openBrowser() {
  if (typeof WebSocket === "undefined") throw new Error(`Node ${process.version} has no built-in WebSocket (Node 22+ does)`);
  const bin = findBrowser();
  if (!bin) throw new Error("no Chrome, Edge or Chromium found");
  const profile = makeTempDir("drc-session-");
  const proc = spawnTracked(bin, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--mute-audio",
    "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"]);
  let conn;
  const abort = async (why) => {
    conn?.close();
    killTree(proc);
    await removeDir(profile);
    throw new Error(why);
  };
  let spawnError = null;
  proc.once("error", (e) => { spawnError = e; });
  // The file holds the port, then the path of the browser's own DevTools address. It can exist before it is complete.
  const portFile = join(profile, "DevToolsActivePort");
  let port = "", path = "";
  for (let i = 0; i < 300 && !path && !spawnError && proc.exitCode === null; i++) {
    try { [port = "", path = ""] = readFileSync(portFile, "utf8").split("\n").map((l) => l.trim()); } catch {}
    if (!path) await sleep(50);
  }
  if (spawnError) await abort(`could not start the browser: ${spawnError.message}`);
  if (!/^\d+$/.test(port) || !path.startsWith("/devtools/")) await abort("the browser did not open its DevTools port");
  try { conn = await connect(`ws://127.0.0.1:${port}${path}`); } catch (e) { await abort(e.message); }
  return {
    isClosed: () => conn.isClosed() || proc.exitCode !== null,
    /** A new window in its own browser context. `dispose` closes both. */
    async newPage({ width, height }) {
      const { browserContextId } = await conn.send("Target.createBrowserContext");
      const dispose = () => conn.send("Target.disposeBrowserContext", { browserContextId }, 5000).catch(() => {});
      try {
        const { targetId } = await conn.send("Target.createTarget", { url: "about:blank", browserContextId, newWindow: true, width, height });
        return { conn: await connect(`ws://127.0.0.1:${port}/devtools/page/${targetId}`), dispose };
      } catch (e) {
        await dispose();
        throw e;
      }
    },
    async close() {
      const exited = new Promise((r) => (proc.exitCode !== null ? r() : proc.once("exit", r)));
      if (!conn.isClosed()) conn.send("Browser.close", {}, 1500).catch(() => {}); // the browser closes before it can answer, so never wait for the reply
      await within(exited, 1500);
      conn.close();
      await within(exited, 3000);
      killTree(proc);
      await removeDir(profile); // retries while Windows keeps the profile locked for a moment
    },
  };
}

async function cdpSession({ width, height, browser }) {
  const owned = browser ? null : await openBrowser();
  let page = null;
  const close = async () => {
    page?.conn.close();
    if (owned) await owned.close(); else await page?.dispose();
  };
  try {
    page = await (browser ?? owned).newPage({ width, height });
  } catch (e) {
    await close();
    throw e;
  }
  const { send, once } = page.conn;
  try {
    await send("Page.enable");
    await send("Network.enable");
    // mobile: false, as Playwright's default viewport. Mobile emulation zooms an overflowing page out to fit its
    // content, so a 390 px render came back wider than 390 and the audit could never see horizontal overflow.
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    // Light, as Playwright's default: otherwise a machine in dark mode leaks into the render (system colours such as
    // a button's default text turned white on a white page) and the same page audits differently per machine.
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }, { name: "prefers-color-scheme", value: "light" }] });
  } catch (e) {
    await close();
    throw e;
  }
  return {
    engine: "cdp",
    async goto(url) {
      const doc = once("Network.responseReceived", (p) => p.type === "Document");
      const loaded = once("Page.loadEventFired");
      const nav = await send("Page.navigate", { url }, NAV_TIMEOUT);
      if (nav?.errorText) { doc.catch(() => {}); loaded.catch(() => {}); throw new Error(`navigation failed: ${nav.errorText}`); }
      // Once the page has loaded, wait only briefly for its Document response. A file: page never fires one.
      let res = null;
      doc.then((r) => { res = r; }, () => {});
      await loaded.catch(() => {});
      for (let i = 0; i < 5 && !res && !url.startsWith("file:"); i++) await sleep(100);
      return res ? res.response.status : 0;
    },
    async evaluate(expr) {
      const r = await send("Runtime.evaluate", { expression: typeof expr === "function" ? `(${expr})()` : expr, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    // fullPage keeps the viewport (so 100vh stays one screen) and captures beyond it, the whole document height.
    async screenshot({ fullPage = false } = {}) {
      if (!fullPage) return Buffer.from((await send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true })).data, "base64");
      const { cssContentSize: c } = await send("Page.getLayoutMetrics");
      const clip = { x: 0, y: 0, width: Math.ceil(c.width), height: Math.min(Math.ceil(c.height), 16000), scale: 1 };
      return Buffer.from((await send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true, clip, captureBeyondViewport: true })).data, "base64");
    },
    async scrollTo(y) { await send("Runtime.evaluate", { expression: `window.scrollTo(0, ${Math.round(Number(y) || 0)})` }); },
    close,
  };
}

/**
 * Opens a live session at a viewport size with one engine ("playwright" or "cdp"), or, without one, Playwright
 * first and then the system browser. Throws with a one-line reason when the engine cannot run. `browser` (from
 * openBrowser) reuses that running browser for a "cdp" session; closing the session leaves it running.
 */
export async function openSession({ width = 1440, height = 900, engine, browser } = {}) {
  if (engine === "playwright") return playwrightSession({ width, height });
  if (engine === "cdp") return cdpSession({ width, height, browser });
  try { return await playwrightSession({ width, height }); } catch {}
  return cdpSession({ width, height });
}

/**
 * In-page script: scroll from top to bottom one viewport at a time (150 ms a step, at most 40 steps or 12 s), wait up
 * to 3 s for images to finish, then return to the top and wait 300 ms. Content revealed by IntersectionObserver and
 * loading="lazy" pictures below the fold are then painted in a full-page capture instead of blank. Run it after any
 * first-screen shot or entrance filmstrip, so those still show the true first paint. Resolves { steps, ms, pendingImages }.
 */
export const SCROLL_THROUGH = `(async () => {
  const t0 = performance.now(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const step = Math.max(200, innerHeight); let steps = 0, y = 0;
  while (steps < 40 && performance.now() - t0 < 12000 && y + innerHeight < document.documentElement.scrollHeight) {
    y += step; scrollTo(0, y); steps++; await wait(150);
  }
  let pending = 0;
  const until = performance.now() + 3000;
  while (performance.now() < until) { pending = Array.from(document.images).filter((i) => !i.complete).length; if (!pending) break; await wait(150); }
  scrollTo(0, 0); await wait(300);
  return { steps, ms: Math.round(performance.now() - t0), pendingImages: pending };
})()`;

/** Runs SCROLL_THROUGH with a session's or Playwright page's evaluate(). Never throws: a page that breaks it is captured as it is. */
export async function scrollThrough(evaluate) {
  try { return (await evaluate(SCROLL_THROUGH)) || null; } catch { return null; }
}

/** True when a loaded page is a login wall, a bot check or an error page rather than the work itself. */
export function looksBlocked({ status, title }) {
  return status === 401 || status === 403 || status === 429 || status >= 500 || BLOCK_TITLE.test(title || "");
}

/** Navigates with one retry after a short backoff for a transient failure (network error, timeout, 5xx). Never retries 401/403/429. */
export async function gotoWithRetry(session, url, { backoffMs = 1500 } = {}) {
  let status;
  try { status = await session.goto(url); } catch (e) {
    await sleep(backoffMs);
    return { status: await session.goto(url), retried: true, firstError: String(e.message ?? e) };
  }
  if (status >= 500) { await sleep(backoffMs); return { status: await session.goto(url), retried: true }; }
  return { status, retried: false };
}

export { sleep };
