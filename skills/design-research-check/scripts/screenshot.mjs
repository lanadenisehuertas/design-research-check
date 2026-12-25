#!/usr/bin/env node
// Usage: node screenshot.mjs --url <url-or-file-path> --out <dir> [--widths 1440,390] [--height 900] [--name page] [--no-audit]
// Captures a page at each width, down the engine ladder of lib/engines.mjs: Playwright (full page), the system
// Chrome/Edge over DevTools (full page), then its headless command line (first screen; narrow widths are captured
// through an iframe of exactly that width, because headless windows have a minimum width, and cropped to it).
// The static rung cannot draw a picture, so when no browser runs the JSON says so (exit 2) and the audit below still
// runs statically. The JSON names the engine and each fallback with its reason. DRC_ENGINE forces one rung.
// Local pages (file:, localhost, LAN) are also audited automatically at 1440, 768 and 390 (see lib/audit.mjs).
// The result goes to <out>/<name>.audit.json and critical findings are printed, so defects that are easy to miss
// by eye (low contrast, horizontal overflow, unlabeled fields) are caught at every render. --no-audit turns it off.
// Remote pages (reference sites) are never audited. Only http, https and file URLs or local paths are accepted, and
// --name may hold letters, digits, dot, dash and underscore only.
// Before a full-page capture the page is scrolled through once (lazy pictures and scroll-revealed blocks load), then
// back to the top; each shot records it as scroll_through { steps, ms, pendingImages }.
// Exit 0 = captured, 2 = unavailable, refused or failed (JSON on stdout says why). Installs nothing.
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { readPngSize } from "./lib/png.mjs";
import { auditPage, isLocalUrl } from "./lib/audit.mjs";
import { engineLadder, findBrowser, launchPlaywright, reasonOf, cliScreenshot, describeLadder } from "./lib/engines.mjs";
import { openBrowser, openSession, scrollThrough } from "./lib/session.mjs";
import { installGuard } from "./lib/cleanup.mjs";
import { toTarget, safeName, inside, ensureDir, writeOut } from "./lib/safety.mjs";

const fail = (o) => { console.log(JSON.stringify(o)); process.exit(2); };
installGuard({ code: 2, onError: (reason) => console.log(JSON.stringify({ status: "unavailable", reason })) });
const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : d;
};
if (!opt("url") || !opt("out")) {
  console.error("usage: screenshot.mjs --url <url-or-file> --out <dir> [--widths 1440,390] [--height 900] [--name page] [--no-audit]");
  process.exit(2);
}
let url, name;
try { url = toTarget(opt("url")); name = safeName(opt("name", "page")); } catch (e) { fail({ status: "refused", reason: e.message }); }
const out = resolve(opt("out"));
const widths = opt("widths", "1440,390").split(",").map(Number).filter((w) => w >= 200 && w <= 4000);
const height = Math.max(200, Math.min(4000, Number(opt("height", "900")) || 900));
if (!widths.length) fail({ status: "refused", reason: "--widths needs numbers between 200 and 4000, such as 1440,390" });
try { ensureDir(out); } catch (e) { fail({ status: "unavailable", reason: e.message }); }
const fileFor = (w) => inside(out, `${name}-${w}.png`);

async function viaPlaywright() {
  const browser = await launchPlaywright();
  const shots = [];
  try {
    for (const w of widths) {
      const page = await browser.newPage({ viewport: { width: w, height } });
      const errors = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
      await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
      const scrolled = await scrollThrough((e) => page.evaluate(e));
      const file = fileFor(w);
      writeOut(file, await page.screenshot({ fullPage: true }));
      shots.push({ width: w, file, console_errors: errors, note: "full page", ...(scrolled ? { scroll_through: scrolled } : {}) });
      await page.close();
    }
  } finally {
    await browser.close().catch(() => {});
  }
  return shots;
}

let browser = null; // the cdp rung's browser, kept open for the audit below
async function viaCdp() {
  const shots = [];
  browser = await openBrowser();
  for (const w of widths) {
    const s = await openSession({ width: w, height, engine: "cdp", browser });
    try {
      await s.goto(url);
      await new Promise((r) => setTimeout(r, 500));
      // Scroll through first so lazy pictures and scroll-revealed blocks below the fold are painted, not blank.
      const scrolled = await scrollThrough((e) => s.evaluate(e));
      const file = fileFor(w);
      writeOut(file, await s.screenshot({ fullPage: true }));
      shots.push({ width: w, file, size: readPngSize(readFileSync(file)), note: "full page", ...(scrolled ? { scroll_through: scrolled } : {}) });
    } finally {
      await s.close();
    }
  }
  return shots;
}

async function viaCli() {
  const bin = findBrowser();
  if (!bin) throw new Error("no Chrome, Edge or Chromium found");
  const shots = [];
  for (const w of widths) {
    const { file, note } = await cliScreenshot(bin, url, fileFor(w), { width: w, height });
    shots.push({ width: w, file, size: readPngSize(readFileSync(file)), note });
  }
  return shots;
}

const RUNNERS = { playwright: viaPlaywright, cdp: viaCdp, cli: viaCli };

/** Audit local renders automatically. Never fails the capture: an audit problem is reported, not thrown. */
async function autoAudit() {
  if (args.includes("--no-audit") || !isLocalUrl(url)) return null;
  const file = inside(out, `${name}.audit.json`);
  try {
    const full = await auditPage({ url, browser });
    writeOut(file, JSON.stringify(full, null, 2));
    const critical = full.summary
      .filter((f) => f.severity === "critical")
      .map(({ id, message, selector, widths: w }) => ({ id, message, selector, widths: w }));
    return { file, engine: full.engine, complete: full.complete, ...(full.limits.length ? { limits: full.limits } : {}), counts: full.counts, passed: full.passed, critical };
  } catch (e) {
    return { file: null, status: "unavailable", reason: String(e.message ?? e), next: "run audit-ui.mjs by hand, or check contrast and overflow by eye and say so" };
  }
}

const fallbacks = [];
let result = null;
const ladder = engineLadder(["playwright", "cdp", "cli", "static"]);
for (const engine of ladder) {
  if (engine === "static") { fallbacks.push({ engine, reason: "the static engine reads HTML and CSS but cannot draw a picture" }); break; }
  try {
    result = { engine, shots: await RUNNERS[engine]() };
    break;
  } catch (e) {
    if (e?.drcWrite) fail({ status: "unavailable", reason: e.message, fallbacks });
    fallbacks.push({ engine, reason: reasonOf(e) });
  }
}
const audit = await autoAudit();
await browser?.close();
console.error(describeLadder(result?.engine, fallbacks));
if (!result) {
  fail({ status: "unavailable", reason: `no engine could capture the page (${fallbacks.map((f) => `${f.engine}: ${f.reason}`).join("; ") || "no engine allowed"})`, engine: null, fallbacks, ...(audit ? { audit } : {}), next: "use the host's browser/screenshot tool, install Playwright, or ask the user for screenshots" });
}
console.log(JSON.stringify({ status: "ok", url, engine: result.engine, fallbacks, shots: result.shots, ...(audit ? { audit } : {}) }, null, 2));
if (audit?.critical?.length) {
  console.error(`AUDIT: ${audit.critical.length} critical finding(s) in ${audit.file}. Fix them before anyone sees this render:`);
  for (const f of audit.critical) console.error(`  - ${f.id} at ${f.widths.join("/")}px: ${f.message}${f.selector ? ` (${f.selector})` : ""}`);
}
