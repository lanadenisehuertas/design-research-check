// The browser fallback ladder shared by inspect-ref, compare-ref, screenshot and audit-ui:
//   1. playwright  Playwright's Chromium, when Playwright and its browser are installed
//   2. cdp         the system Chrome, Edge or Chromium driven over the DevTools protocol (needs Node 22+ WebSocket)
//   3. cli         the same browser's headless command line: --screenshot, --dump-dom (works on Node 20 and 21)
//   4. static      no browser at all: the HTML and CSS are fetched and read as text (lib/static.mjs)
// Each rung that fails records why, and the next one is tried. DRC_ENGINE=playwright|cdp|cli|static forces one rung
// (for tests, or to rule a rung out). DRC_BROWSER=<path> picks the browser binary; DRC_BROWSER=none hides it.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { RefusedError, escapeHtml, writeOut } from "./safety.mjs";
import { makeTempDir, removeDir, runTracked } from "./cleanup.mjs";
import { cropPng } from "./png.mjs";

export const ENGINES = ["playwright", "cdp", "cli", "static"];

/** The rungs to try, in order: `available` filtered by DRC_ENGINE when it is set. */
export function engineLadder(available = ENGINES) {
  const forced = String(process.env.DRC_ENGINE || "").trim().toLowerCase();
  if (!forced) return available.slice();
  if (!ENGINES.includes(forced)) throw new RefusedError(`DRC_ENGINE="${forced}" is not one of ${ENGINES.join(", ")}`);
  return available.includes(forced) ? [forced] : [];
}

/** A one-line account of the ladder: "static (playwright: not installed; cdp: no browser found; cli: ...)". */
export function describeLadder(engine, fallbacks = []) {
  const why = fallbacks.map((f) => `${f.engine}: ${f.reason}`).join("; ");
  return `engine: ${engine || "none"}${why ? ` (fell back past ${why})` : ""}`;
}

export function findBrowser() {
  const env = String(process.env.DRC_BROWSER || "").trim();
  if (env) return env.toLowerCase() === "none" ? undefined : existsSync(env) ? env : undefined;
  const local = process.env.LOCALAPPDATA || "";
  const c = process.platform === "win32"
    ? ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe", local && join(local, "Google/Chrome/Application/chrome.exe"), "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", local && join(local, "Chromium/Application/chrome.exe")]
    : process.platform === "darwin"
      ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/Applications/Chromium.app/Contents/MacOS/Chromium"]
      : ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/snap/bin/chromium", "/usr/bin/microsoft-edge"];
  return c.filter(Boolean).find((p) => existsSync(p));
}

export const isMissingModule = (e) => /Cannot find (package|module)|ERR_MODULE_NOT_FOUND/.test(String(e?.message ?? e)) || e?.code === "ERR_MODULE_NOT_FOUND";

/** Imports Playwright from the user's project first (where `npm i -D playwright` puts it), then from here. */
export async function loadPlaywright() {
  let spec = "playwright";
  try { spec = pathToFileURL(createRequire(join(process.cwd(), "package.json")).resolve("playwright")).href; } catch {}
  return import(spec);
}

/** Launches Playwright's Chromium, or throws with a short reason ("not installed", "its browser is not installed"). */
export async function launchPlaywright() {
  let chromium;
  try { ({ chromium } = await loadPlaywright()); } catch (e) { throw new Error(isMissingModule(e) ? "Playwright is not installed" : `Playwright did not load: ${String(e.message ?? e).split("\n")[0]}`); }
  try { return await chromium.launch({ timeout: 30000 }); } catch (e) {
    const m = String(e.message ?? e);
    throw new Error(/Executable doesn't exist|playwright install/i.test(m) ? "Playwright is installed but its browser is not (npx playwright install chromium)" : `Playwright could not start its browser: ${m.split("\n")[0]}`);
  }
}

/** A short reason for an engine failure, one line. */
export const reasonOf = (e) => String(e?.message ?? e).split("\n")[0].slice(0, 200);

const HEADLESS = ["--headless", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--mute-audio"];

/**
 * Screenshots `href` with the browser's headless command line. Widths under 600 are framed in an iframe of exactly
 * that width, because a headless window has a minimum width, and the PNG is cropped to it.
 * Each call runs in its own temporary profile, removed afterwards.
 */
export async function cliScreenshot(bin, href, file, { width, height, timeoutMs = 60000 }) {
  const tmp = makeTempDir("drc-cli-");
  try {
    let target = href, win = width;
    if (width < 600) {
      win = 600;
      const wrapper = join(tmp, `frame-${width}.html`);
      // href came through toTarget(), so it is an http(s) or file URL; it is still escaped for the attribute.
      writeOut(wrapper, `<!doctype html><html><body style="margin:0;background:#777"><iframe src="${escapeHtml(href)}" style="display:block;width:${width}px;height:${height}px;border:0;background:#fff"></iframe></body></html>`);
      target = pathToFileURL(wrapper).href;
    }
    const r = await runTracked(bin, [...HEADLESS, "--allow-file-access-from-files", `--user-data-dir=${join(tmp, "profile")}`, `--window-size=${win},${height}`, `--screenshot=${file}`, target], { timeoutMs });
    if (r.timedOut) throw new Error(`the browser did not finish the screenshot within ${Math.round(timeoutMs / 1000)} s`);
    if (!existsSync(file)) throw new Error(`the browser produced no screenshot at ${width}px`);
    if (win !== width) writeOut(file, cropPng(readFileSync(file), width));
    return { file, note: width < 600 ? `rendered as a ${width}px iframe, cropped to ${width}px` : "viewport only, not full page" };
  } finally {
    await removeDir(tmp);
  }
}

/** The DOM after the page's scripts ran, from the browser's headless command line (--dump-dom). */
export async function cliDumpDom(bin, href, { width = 1440, height = 900, timeoutMs = 60000, extra = [] } = {}) {
  const tmp = makeTempDir("drc-cli-");
  try {
    const r = await runTracked(bin, [...HEADLESS, ...extra, `--user-data-dir=${join(tmp, "profile")}`, `--window-size=${width},${height}`, "--virtual-time-budget=8000", "--dump-dom", href], { timeoutMs });
    if (r.timedOut) throw new Error(`the browser did not return the DOM within ${Math.round(timeoutMs / 1000)} s`);
    if (!r.stdout.trim()) throw new Error("the browser returned no DOM");
    return r.stdout;
  } finally {
    await removeDir(tmp);
  }
}
