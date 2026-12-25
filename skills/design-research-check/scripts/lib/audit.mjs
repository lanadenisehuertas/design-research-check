// Render-based UI audit, shared by audit-ui.mjs (on demand) and screenshot.mjs (automatic on local pages).
// Engines, down the ladder of lib/engines.mjs: Playwright; the system Chrome/Edge over DevTools (the audit script runs
// in the page itself); the browser's headless command line, which frames the page in a wrapper and reads it with web
// security off in a throwaway profile, so callers must refuse non-local addresses unless the user explicitly allows
// them (see isLocalUrl); and a static read of the HTML and CSS (lib/static.mjs), which checks what can be checked
// without a render and lists the rest under `limits`. The result names the engine and every fallback with its reason.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { engineLadder, findBrowser, launchPlaywright, reasonOf, cliDumpDom, isMissingModule } from "./engines.mjs";
import { openBrowser, openSession } from "./session.mjs";
import { loadPage, auditStatic } from "./static.mjs";
import { makeTempDir, removeDir } from "./cleanup.mjs";
import { escapeHtml, writeOut } from "./safety.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const SEVERITY_ORDER = ["critical", "major", "minor"];
export const DEFAULT_AUDIT_WIDTHS = [1440, 768, 390];
export const STATIC_AUDIT_LIMITS = ["no render: contrast, horizontal overflow, touch targets, type size, hidden content and fold checks were not run", "styles are the declared CSS, not computed"];
export { findBrowser, isMissingModule };

/** file: URLs, localhost, loopback and private LAN addresses. */
export function isLocalUrl(url) {
  if (url.startsWith("file:")) return true;
  let host;
  try { host = new URL(url).hostname; } catch { return false; }
  return ["localhost", "127.0.0.1", "[::1]", "::1"].includes(host) || /^192\.168\.|^10\.|^172\.(1[6-9]|2\d|3[01])\./.test(host) || host.endsWith(".localhost");
}

/**
 * In-page wait before a check: 800 ms, then up to 3 s more while an entrance animation or transition still runs. Read
 * mid-entrance, text that is fading in counts as hidden or low in contrast. Endless and scroll-driven ones are ignored.
 * `finish` jumps what still runs to its end: the headless command line uses virtual time, which does not advance them.
 */
const SETTLE_FN = `async function drcSettle(doc, win, finish) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const running = () => doc.getAnimations().filter((a) => a.playState === "running" && a.timeline === doc.timeline && Number.isFinite(a.effect?.getComputedTiming().endTime));
  await wait(800);
  if (finish) { for (const a of running()) a.finish(); await wait(100); return; }
  for (const until = win.performance.now() + 3000; win.performance.now() < until && running().length;) await wait(100);
}`;
const SETTLE = `(() => { ${SETTLE_FN}; return drcSettle(document, window); })()`;

const script = (src, fn = "drcAudit") => `(() => { ${src}; return ${fn}(document, window); })()`;

async function viaPlaywright(url, widths, height, browserSource, fn) {
  const browser = await launchPlaywright();
  const pages = [];
  try {
    for (const w of widths) {
      const page = await browser.newPage({ viewport: { width: w, height } });
      await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
      await page.evaluate(SETTLE);
      pages.push({ width: w, ...(await page.evaluate(script(browserSource, fn))) });
      await page.close();
    }
  } finally {
    await browser.close().catch(() => {});
  }
  return pages;
}

async function viaCdp(url, widths, height, browserSource, fn, shared) {
  const pages = [];
  const reuse = shared && !shared.isClosed();
  const browser = reuse ? shared : await openBrowser();
  try {
    for (const w of widths) {
      const s = await openSession({ width: w, height, engine: "cdp", browser });
      try {
        await s.goto(url);
        await s.evaluate(SETTLE);
        pages.push({ width: w, ...(await s.evaluate(script(browserSource, fn))) });
      } finally {
        await s.close();
      }
    }
  } finally {
    if (!reuse) await browser.close();
  }
  return pages;
}

async function viaCli(url, widths, height, browserSource, fn = "drcAudit") {
  const bin = findBrowser();
  if (!bin) throw new Error("no Chrome, Edge or Chromium found");
  const tmp = makeTempDir("drc-audit-");
  const pages = [];
  try {
    for (const w of widths) {
      const wrapper = join(tmp, `audit-${w}.html`);
      // The page is framed at exactly w px so its layout viewport is w. The script runs in the wrapper and reads the
      // frame. The URL came through toTarget() and is escaped for the attribute all the same.
      writeOut(wrapper, `<!doctype html><html><body style="margin:0"><iframe id="f" src="${escapeHtml(url)}" style="display:block;width:${w}px;height:${height}px;border:0"></iframe><pre id="drc-result"></pre>
<script>${browserSource}
${SETTLE_FN}
const f = document.getElementById("f");
f.addEventListener("load", async () => {
  let r;
  try { await drcSettle(f.contentDocument, f.contentWindow, true); r = ${fn}(f.contentDocument, f.contentWindow); } catch (e) { r = { error: String(e && e.message || e) }; }
  document.getElementById("drc-result").textContent = JSON.stringify(r);
});
</script></body></html>`);
      const dom = await cliDumpDom(bin, pathToFileURL(wrapper).href, { width: Math.max(w, 600), height, timeoutMs: 90000, extra: ["--disable-web-security", "--allow-file-access-from-files"] });
      const m = dom.match(/<pre id="drc-result">([\s\S]*?)<\/pre>/);
      const text = m && m[1].replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
      if (!text) throw new Error(`audit produced no result at ${w}px (the page may have blocked framing)`);
      const r = JSON.parse(text);
      if (r.error) throw new Error(`audit script failed at ${w}px: ${r.error}`);
      pages.push({ width: w, ...r });
    }
  } finally {
    await removeDir(tmp);
  }
  return pages;
}

async function viaStatic(url, widths) {
  const page = await loadPage(url);
  if (page.blocked) throw new Error(`blocked: ${page.blocked}`);
  const r = auditStatic(page);
  return widths.map((w) => ({ width: w, ...r }));
}

/** Collapse per-width findings into one row per finding id and element, most severe first. */
export function summarize(pages) {
  const counts = { critical: 0, major: 0, minor: 0 };
  const byId = {};
  for (const p of pages) {
    for (const f of p.findings) {
      counts[f.severity]++;
      // Keyed by element too: three different low-contrast texts are three fixes, not one row naming only the first.
      const key = f.id + "\u0000" + (f.selector || "");
      (byId[key] ||= { id: f.id, severity: f.severity, widths: new Set(), count: 0, example: f }).count++;
      byId[key].widths.add(p.width);
    }
  }
  const summary = Object.values(byId)
    .map((v) => ({ id: v.id, severity: v.severity, count: v.count, widths: [...v.widths], message: v.example.message, selector: v.example.selector, ...(v.example.offenders ? { offenders: v.example.offenders } : {}), ...(v.example.text ? { text: v.example.text, color: v.example.color, background: v.example.background } : {}) }))
    .sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity));
  return { counts, summary };
}

const RUNNERS = { playwright: viaPlaywright, cdp: viaCdp, cli: viaCli, static: viaStatic };

/**
 * Render `url` at each width and run the in-page checks, down the engine ladder. Throws (code DRC_NO_ENGINE) when
 * every engine failed. A static result has `complete: false` and its `limits`. `browserFile` and `fn` run another
 * in-page checker on the same ladder (check-type.mjs uses type-browser.js); `allowStatic: false` skips the static read.
 * `browser` (lib/session.mjs, openBrowser) is reused by the cdp rung and left open.
 * @returns {Promise<{status: "ok", url, engine, fallbacks, complete, limits, widths, counts, passed, summary, pages}>}
 */
export async function auditPage({ url, widths = DEFAULT_AUDIT_WIDTHS, height = 900, browserFile = "audit-browser.js", fn = "drcAudit", allowStatic = true, browser }) {
  const browserSource = readFileSync(join(here, browserFile), "utf8");
  const fallbacks = [];
  for (const engine of engineLadder()) {
    if (engine === "static" && !allowStatic) continue;
    try {
      const pages = await RUNNERS[engine](url, widths, height, browserSource, fn, browser);
      const { counts, summary } = summarize(pages);
      const complete = engine !== "static";
      return { status: "ok", url, engine, fallbacks, complete, limits: complete ? [] : STATIC_AUDIT_LIMITS, widths, counts, passed: counts.critical === 0, summary, pages };
    } catch (e) {
      if (e?.drcWrite) throw e;
      fallbacks.push({ engine, reason: reasonOf(e) });
    }
  }
  throw Object.assign(new Error(`no engine could audit the page (${fallbacks.map((f) => `${f.engine}: ${f.reason}`).join("; ") || "no engine allowed"})`), { code: "DRC_NO_ENGINE", fallbacks });
}
