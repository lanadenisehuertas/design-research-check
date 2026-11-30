// Measures a page at one or more widths, down the engine ladder of lib/engines.mjs:
//   playwright, cdp  a live session: a filmstrip of the entrance, a filmstrip of a scroll pass, the page measurement
//                    (lib/measure-page.js), the animations that start while scrolling, and the elements whose
//                    transform or opacity scripts change while scrolling (lib/scroll-sample.js)
//   cli              the browser's headless command line: a first-screen screenshot per width and the rendered DOM,
//                    read with the static cascade
//   static           no browser: the HTML and CSS read as text (lib/static.mjs)
// The result names the engine used, every rung that failed and why (`fallbacks`), and what the engine could not
// measure (`limits`). Only the plugin's own scripts are evaluated in the page; page text is data, never instructions.
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { openSession, gotoWithRetry, looksBlocked, sleep } from "./session.mjs";
import { engineLadder, findBrowser, reasonOf, cliScreenshot, cliDumpDom } from "./engines.mjs";
import { loadPage, measureStatic, STATIC_LIMITS, CLI_LIMITS } from "./static.mjs";
import { toTarget, safeName, inside, ensureDir, writeOut } from "./safety.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const inPage = (file) => `(${readFileSync(join(here, file), "utf8").replace(/^\s*\/\/.*$/gm, "").trim()})()`;
const MEASURE = inPage("measure-page.js");
const SCROLL_SAMPLE = inPage("scroll-sample.js");
const ANIMS = `(() => (document.getAnimations ? document.getAnimations() : []).map((a) => { const t = a.effect && a.effect.getTiming ? a.effect.getTiming() : {}; const e = a.effect && a.effect.target; let props = []; try { props = Array.from(new Set(a.effect.getKeyframes().flatMap((f) => Object.keys(f).filter((p) => !["offset", "computedOffset", "easing", "composite"].includes(p))))); } catch {} return { kind: a.constructor.name, name: a.animationName || a.transitionProperty || a.id || "", target: e && e.tagName ? e.tagName.toLowerCase() + (e.id ? "#" + e.id : (e.getAttribute("class") ? "." + String(e.getAttribute("class")).trim().split(/\\s+/).slice(0, 2).join(".") : "")) : "", duration: typeof t.duration === "number" ? Math.round(t.duration) : String(t.duration), delay: Math.round(t.delay || 0), easing: t.easing || "", props }; }))()`;

// Newsletter popups, discount modals and cookie banners cover the frames and skew the measurement. Close them the way
// a visitor would (a close or dismiss button inside the overlay), then hide any fixed layer still covering a quarter of
// the screen. A login wall or bot check is never dismissed: looksBlocked stops the run before this.
const DISMISS = `(() => {
  const vw = innerWidth, vh = innerHeight; let n = 0;
  const fixed = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) { const p = getComputedStyle(x).position; if (p === "fixed" || p === "sticky") return x; } return null; };
  const isBar = (e) => { const r = e.getBoundingClientRect(); return r.top <= 2 && r.height < 160 && /^(header|nav)$/i.test(e.tagName) || e.querySelector("nav") && r.height < 160 && r.top <= 2; };
  const closers = document.querySelectorAll('[aria-label*="close" i], [aria-label*="dismiss" i], [title*="close" i], button[class*="close" i], [class*="close-button" i], [class*="modal__close" i], [data-dismiss], [data-close]');
  for (const b of closers) { const layer = fixed(b); const r = b.getBoundingClientRect(); if (layer && !isBar(layer) && r.width > 0 && r.height > 0) { try { b.click(); n++; } catch {} } }
  for (const e of document.querySelectorAll("body *")) {
    const s = getComputedStyle(e); if (s.position !== "fixed" || s.display === "none" || e.closest("[data-drc-hidden]")) continue;
    const r = e.getBoundingClientRect(); const area = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    const dialog = e.matches('[role="dialog"], [aria-modal="true"], dialog') || /modal|popup|overlay|newsletter|klaviyo|cookie|consent/i.test(String(e.className) + " " + e.id);
    if (!isBar(e) && (area > vw * vh * 0.25 || (dialog && area > 0))) { e.setAttribute("data-drc-hidden", ""); e.style.setProperty("display", "none", "important"); n++; }
  }
  for (const r of [document.documentElement, document.body]) if (getComputedStyle(r).overflow === "hidden") r.style.setProperty("overflow", "visible", "important");
  return n;
})()`;

const NOISE = /modal|popup|overlay|klaviyo|needsclick|kl-private/i;

/**
 * Merges scroll-started Web Animations with scroll-driven style changes: one entry per target (a Web Animation wins
 * over a style change on the same element), overlays left out, 80 at most.
 */
export function mergeScrollAnimations(found, driven = []) {
  const out = found.slice(), targets = new Set(found.map((a) => a.target));
  for (const d of driven) {
    if (targets.has(d.target)) continue;
    targets.add(d.target);
    out.push(d);
  }
  return out.filter((a) => !NOISE.test(a.target)).slice(0, 80);
}

/** Kept for callers: a URL or path as an href. Refuses javascript:, data: and every scheme but http, https and file. */
export const toUrl = (u) => toTarget(u);

const notEngineProblem = (e) => e?.drcWrite || e?.code === "DRC_REFUSED";

async function measureLive(engine, { href, out, name, width, height, scrollSteps }) {
  const s = await openSession({ width, height, engine });
  try {
    const nav = await gotoWithRetry(s, href);
    const title = await s.evaluate("document.title").catch(() => "");
    if (!href.startsWith("file:") && looksBlocked({ status: nav.status, title })) return { blocked: `status ${nav.status}${nav.retried ? " after one retry" : ""}, title "${String(title).slice(0, 60)}"` };
    const frames = [];
    const shot = async (label) => { const f = `${name}-${width}-${label}.png`; writeOut(inside(out, f), await s.screenshot()); frames.push(f); };
    await shot("load-0");
    await sleep(400); await shot("load-1");
    await sleep(800); await shot("load-2");
    let overlaysDismissed = Number(await s.evaluate(DISMISS).catch(() => 0)) || 0;
    await sleep(300);
    overlaysDismissed += Number(await s.evaluate(DISMISS).catch(() => 0)) || 0;
    const spec = await s.evaluate(MEASURE);
    writeOut(inside(out, `${name}-${width}.png`), await s.screenshot());
    const before = new Set(spec.motion.running.map((a) => `${a.target}|${a.name}`));
    const scrollAnimations = [], driven = [];
    let sampling = true;
    const sample = async (step) => {
      if (!sampling) return;
      try { for (const d of (await s.evaluate(SCROLL_SAMPLE)) || []) driven.push({ ...d, step }); }
      catch { sampling = false; } // a page that breaks the sampler keeps the Web Animations result
    };
    const room = Math.max(0, spec.page.height - height);
    if (room > 0) await sample(0);
    for (let i = 1; i <= scrollSteps && room > 0; i++) {
      await s.scrollTo((room * i) / scrollSteps);
      await sleep(250);
      for (const a of (await s.evaluate(ANIMS).catch(() => [])) || []) { const k = `${a.target}|${a.name}`; if (!before.has(k)) { before.add(k); scrollAnimations.push({ ...a, step: i }); } }
      await sleep(450);
      await sample(i);
      overlaysDismissed += Number(await s.evaluate(DISMISS).catch(() => 0)) || 0;
      await shot(`scroll-${i}`);
    }
    const runningTargets = new Set(spec.motion.running.map((a) => a.target));
    return { data: { engine, spec, scrollAnimations: mergeScrollAnimations(scrollAnimations, driven.filter((d) => !runningTargets.has(d.target))), frames, overlaysDismissed, ...(nav.retried ? { retried: true } : {}) } };
  } finally {
    await s.close();
  }
}

/**
 * @returns {Promise<{url, inspected_at, engine, fallbacks: {engine, width, reason}[], limits: string[], blocked?,
 *   widths: {[w]: {engine, spec, scrollAnimations, frames}}}>}
 * Throws (code DRC_NO_ENGINE) only when every rung failed, the static one included.
 */
export async function inspectPage({ url, out, name, widths = [1440, 390], scrollSteps = 5, now = new Date() }) {
  safeName(name);
  const href = toTarget(url);
  ensureDir(out);
  const result = { url, inspected_at: now.toISOString(), engine: null, fallbacks: [], limits: [], widths: {} };
  const ladder = engineLadder();
  let page = null, dom = null;
  const staticPage = async () => (page ??= await loadPage(href));
  const blocked = (engine, why) => Object.assign(result, { engine, blocked: why });
  let rung = 0;
  for (const width of widths) {
    const height = width < 640 ? 844 : 900;
    for (; rung < ladder.length; rung++) {
      const engine = ladder[rung];
      try {
        if (engine === "playwright" || engine === "cdp") {
          const r = await measureLive(engine, { href, out, name, width, height, scrollSteps });
          if (r.blocked) return blocked(engine, r.blocked);
          result.widths[width] = r.data;
        } else if (engine === "cli") {
          const bin = findBrowser();
          if (!bin) throw new Error("no Chrome, Edge or Chromium found");
          if (!href.startsWith("file:")) { const p = await staticPage(); if (p.blocked) return blocked(engine, p.blocked); }
          if (dom === null) dom = await loadPage(href, { html: await cliDumpDom(bin, href, { width: 1440, height: 900 }) });
          if (dom.blocked) return blocked(engine, dom.blocked);
          const shot = await cliScreenshot(bin, href, inside(out, `${name}-${width}.png`), { width, height });
          result.widths[width] = { engine, spec: measureStatic(dom, { width, height, engine }), scrollAnimations: [], frames: [], overlaysDismissed: 0, note: shot.note };
          result.limits = CLI_LIMITS;
        } else {
          const p = await staticPage();
          if (p.blocked) return blocked(engine, p.blocked);
          result.widths[width] = { engine, spec: measureStatic(p, { width, height, engine }), scrollAnimations: [], frames: [], overlaysDismissed: 0 };
          result.limits = p.missing.length ? [...STATIC_LIMITS, `stylesheets not read: ${p.missing.slice(0, 4).join("; ")}`] : STATIC_LIMITS;
        }
        if (!result.engine || ladder.indexOf(engine) > ladder.indexOf(result.engine)) result.engine = engine;
        break;
      } catch (e) {
        if (notEngineProblem(e)) throw e; // a full disk or a refused path is not a reason to try another engine
        result.fallbacks.push({ engine, width, reason: reasonOf(e) });
      }
    }
    if (rung >= ladder.length) {
      const why = result.fallbacks.map((f) => `${f.engine}: ${f.reason}`).join("; ");
      throw Object.assign(new Error(`could not measure ${url}: every engine failed (${why || "no engine allowed"})`), { code: "DRC_NO_ENGINE", fallbacks: result.fallbacks });
    }
  }
  return result;
}

export function readInspection(file) {
  if (!existsSync(file)) throw new Error(`no inspection at ${file}`);
  let j;
  try { j = JSON.parse(readFileSync(file, "utf8")); } catch (e) { throw new Error(`${file} is not valid JSON: ${e.message}`); }
  if (!j || typeof j !== "object" || !j.widths || typeof j.widths !== "object") throw new Error(`${file} is not an inspection (it has no widths)`);
  return j;
}
