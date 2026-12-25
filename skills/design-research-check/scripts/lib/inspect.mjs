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
import { openBrowser, openSession, gotoWithRetry, looksBlocked, sleep } from "./session.mjs";
import { engineLadder, findBrowser, reasonOf, cliScreenshot, cliDumpDom } from "./engines.mjs";
import { loadPage, measureStatic, STATIC_LIMITS, CLI_LIMITS } from "./static.mjs";
import { toTarget, safeName, inside, ensureDir, writeOut } from "./safety.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const inPage = (file) => `(${readFileSync(join(here, file), "utf8").replace(/^\s*\/\/.*$/gm, "").trim()})()`;
const MEASURE = inPage("measure-page.js");
const SCROLL_SAMPLE = inPage("scroll-sample.js");
const ANIMS = `(() => (document.getAnimations ? document.getAnimations() : []).map((a) => { const t = a.effect && a.effect.getTiming ? a.effect.getTiming() : {}; const e = a.effect && a.effect.target; let props = []; try { props = Array.from(new Set(a.effect.getKeyframes().flatMap((f) => Object.keys(f).filter((p) => !["offset", "computedOffset", "easing", "composite"].includes(p))))); } catch {} return { kind: a.constructor.name, name: a.animationName || a.transitionProperty || a.id || "", target: e && e.tagName ? e.tagName.toLowerCase() + (e.id ? "#" + e.id : (e.getAttribute("class") ? "." + String(e.getAttribute("class")).trim().split(/\\s+/).slice(0, 2).join(".") : "")) : "", duration: typeof t.duration === "number" ? Math.round(t.duration) : String(t.duration), delay: Math.round(t.delay || 0), easing: t.easing || "", props }; }))()`;

// Cookie and consent banners are never accepted, declined or clicked: consent is the visitor's choice, not ours. They
// are hidden with CSS before the first frame (the common consent platforms by id or class) and again before measuring
// (any fixed layer named or worded as cookie or consent), so their text never counts as the page's type or colour.
// The JSON records how many were hidden (consentHidden).
const CONSENT_CSS = "#onetrust-consent-sdk,#onetrust-banner-sdk,.onetrust-pc-dark-filter,#onetrust-pc-sdk,#CybotCookiebotDialog,#CybotCookiebotDialogBodyUnderlay,#didomi-host,#usercentrics-root,#usercentrics-cmp-ui,#qc-cmp2-container,.qc-cmp2-container,#truste-consent-track,.truste_overlay,.truste_box_overlay,#cmpbox,#cmpbox2,.cc-window,.cc-banner,#CookieConsent,#cookie-banner,.cookie-banner,#cookie-notice,.cky-consent-container,.cky-overlay,#cmplz-cookiebanner-container,.osano-cm-window,#iubenda-cs-banner,#sp_message_container,.fc-consent-root{display:none!important}";
const CONSENT_RE = "cookie|consent|onetrust|cybot|didomi|usercentrics|qc-cmp|truste|cmpbox|gdpr|cky-|cmplz|osano|iubenda";
const HIDE_CONSENT = `(() => {
  if (!document.querySelector("style[data-drc-consent]")) { const st = document.createElement("style"); st.setAttribute("data-drc-consent", ""); st.textContent = ${JSON.stringify(CONSENT_CSS)}; (document.head || document.documentElement).appendChild(st); }
  const named = new RegExp(${JSON.stringify(CONSENT_RE)}, "i"); let n = 0;
  for (const e of document.querySelectorAll("body *")) {
    if (e.closest("[data-drc-hidden]")) continue;
    const s = getComputedStyle(e); if (s.position !== "fixed" && s.position !== "sticky") continue;
    const label = String(e.id) + " " + String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className);
    const worded = e.matches('[role="dialog"], [role="alertdialog"], [role="region"], [aria-modal="true"], dialog') && /cookie|consent/i.test(String(e.textContent).slice(0, 2000));
    if (named.test(label) || worded) { e.setAttribute("data-drc-hidden", "consent"); e.style.setProperty("display", "none", "important"); n++; }
  }
  return n;
})()`;

// Newsletter popups, discount modals and drawers cover the frames and skew the measurement. Close them the way a
// visitor would (a close or dismiss button inside the overlay), then hide a fixed layer that is a dialog, or that covers
// a quarter of the screen above the page (z-index over 0) without pictures: a backdrop. A fixed hero (a video or picture
// layer behind the page, or its headline) is the page itself and stays. A login wall or bot check is never dismissed:
// looksBlocked stops the run before this. Consent banners are hidden first (HIDE_CONSENT), so nothing in them is clicked.
const DISMISS = `(() => {
  const vw = innerWidth, vh = innerHeight; let n = 0;
  const fixed = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) { const p = getComputedStyle(x).position; if (p === "fixed" || p === "sticky") return x; } return null; };
  const isBar = (e) => { const r = e.getBoundingClientRect(); return r.top <= 2 && r.height < 160 && /^(header|nav)$/i.test(e.tagName) || e.querySelector("nav") && r.height < 160 && r.top <= 2; };
  const closers = document.querySelectorAll('[aria-label*="close" i], [aria-label*="dismiss" i], [title*="close" i], button[class*="close" i], [class*="close-button" i], [class*="modal__close" i], [data-dismiss], [data-close]');
  for (const b of closers) { const layer = fixed(b); const r = b.getBoundingClientRect(); if (layer && !isBar(layer) && !b.closest("[data-drc-hidden]") && !/cookie|consent/i.test(String(layer.textContent).slice(0, 2000)) && r.width > 0 && r.height > 0) { try { b.click(); n++; } catch {} } }
  for (const e of document.querySelectorAll("body *")) {
    const s = getComputedStyle(e); if (s.position !== "fixed" || s.display === "none" || e.closest("[data-drc-hidden]")) continue;
    const r = e.getBoundingClientRect(); const area = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    const dialog = e.matches('[role="dialog"], [aria-modal="true"], dialog') || /modal|popup|overlay|newsletter|klaviyo/i.test(String(e.className) + " " + e.id);
    const above = parseInt(s.zIndex, 10) > 0;
    const pictures = /^(img|video|canvas|picture|iframe)$/i.test(e.tagName) || e.querySelector("img, video, canvas, picture, iframe");
    if (!isBar(e) && ((dialog && area > 0) || (area > vw * vh * 0.25 && above && !pictures))) { e.setAttribute("data-drc-hidden", ""); e.style.setProperty("display", "none", "important"); n++; }
  }
  for (const r of [document.documentElement, document.body]) if (getComputedStyle(r).overflow === "hidden") r.style.setProperty("overflow", "visible", "important");
  return n;
})()`;

// Waits until the first screen stops changing (text and painted pictures), at most maxMs: a hero that a script or a
// lazy loader paints after the load event is in the shot and the measurement, not a blank band under the nav.
const FIRST_SCREEN = `(() => { const vw = innerWidth, vh = innerHeight; let text = 0, media = 0;
  for (const e of document.body.querySelectorAll("*")) { const r = e.getBoundingClientRect(); if (r.bottom <= 0 || r.top >= vh || r.width < 2 || r.height < 2) continue;
    const s = getComputedStyle(e); if (s.visibility === "hidden" || Number(s.opacity) < 0.05) continue;
    if (/^(IMG|VIDEO|CANVAS)$/.test(e.tagName) && (e.tagName !== "IMG" || (e.complete && e.naturalWidth > 0))) media += Math.round(Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)) / 1000);
    for (const n of e.childNodes) if (n.nodeType === 3) text += n.textContent.trim().length; }
  return text + ":" + media; })()`;
export async function settleFirstScreen(s, { maxMs = 4000, everyMs = 300 } = {}) {
  let last = null, same = 0;
  for (let t = 0; t < maxMs; t += everyMs) {
    const now = await s.evaluate(FIRST_SCREEN).catch(() => null);
    if (now !== null && now === last && ++same >= 2) return true;
    if (now !== last) same = 0;
    last = now;
    await sleep(everyMs);
  }
  return false;
}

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

async function measureLive(engine, { href, out, name, width, height, scrollSteps, browser, step = () => {} }) {
  step(`${width}px: opening the page (${engine})`);
  const s = await openSession({ width, height, engine, browser });
  try {
    step(`${width}px: loading the page`);
    const nav = await gotoWithRetry(s, href);
    const title = await s.evaluate("document.title").catch(() => "");
    if (!href.startsWith("file:") && looksBlocked({ status: nav.status, title })) return { blocked: `status ${nav.status}${nav.retried ? " after one retry" : ""}, title "${String(title).slice(0, 60)}"` };
    let consentHidden = Number(await s.evaluate(HIDE_CONSENT).catch(() => 0)) || 0;
    const frames = [];
    const shot = async (label) => { const f = `${name}-${width}-${label}.png`; writeOut(inside(out, f), await s.screenshot()); frames.push(f); };
    step(`${width}px: entrance filmstrip`);
    await shot("load-0");
    await sleep(400); await shot("load-1");
    await sleep(800); await shot("load-2");
    step(`${width}px: hiding consent banners and closing popups`);
    consentHidden += Number(await s.evaluate(HIDE_CONSENT).catch(() => 0)) || 0;
    let overlaysDismissed = Number(await s.evaluate(DISMISS).catch(() => 0)) || 0;
    await sleep(300);
    overlaysDismissed += Number(await s.evaluate(DISMISS).catch(() => 0)) || 0;
    step(`${width}px: waiting for the first screen to settle`);
    const settled = await settleFirstScreen(s);
    consentHidden += Number(await s.evaluate(HIDE_CONSENT).catch(() => 0)) || 0;
    step(`${width}px: measuring`);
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
      step(`${width}px: scroll pass ${i} of ${scrollSteps}`);
      await s.scrollTo((room * i) / scrollSteps);
      await sleep(250);
      for (const a of (await s.evaluate(ANIMS).catch(() => [])) || []) { const k = `${a.target}|${a.name}`; if (!before.has(k)) { before.add(k); scrollAnimations.push({ ...a, step: i }); } }
      await sleep(450);
      await sample(i);
      consentHidden += Number(await s.evaluate(HIDE_CONSENT).catch(() => 0)) || 0;
      overlaysDismissed += Number(await s.evaluate(DISMISS).catch(() => 0)) || 0;
      await shot(`scroll-${i}`);
    }
    const runningTargets = new Set(spec.motion.running.map((a) => a.target));
    return { data: { engine, spec, scrollAnimations: mergeScrollAnimations(scrollAnimations, driven.filter((d) => !runningTargets.has(d.target))), frames, overlaysDismissed, consentHidden, ...(settled ? {} : { unsettled: "the first screen was still changing after 4 s; the shot and measurement are of that moment" }), ...(nav.retried ? { retried: true } : {}) } };
  } finally {
    await s.close();
  }
}

/**
 * @returns {Promise<{url, inspected_at, engine, fallbacks: {engine, width, reason}[], limits: string[], blocked?,
 *   widths: {[w]: {engine, spec, scrollAnimations, frames}}}>}
 * Throws (code DRC_NO_ENGINE) only when every rung failed, the static one included.
 */
export async function inspectPage({ url, out, name, widths = [1440, 390], scrollSteps = 5, now = new Date(), onStep = () => {} }) {
  safeName(name);
  const href = toTarget(url);
  ensureDir(out);
  const result = { url, inspected_at: now.toISOString(), engine: null, fallbacks: [], limits: [], widths: {} };
  const ladder = engineLadder();
  let page = null, dom = null;
  const staticPage = async () => (page ??= await loadPage(href));
  const blocked = (engine, why) => Object.assign(result, { engine, blocked: why });
  let rung = 0;
  let browser = null; // the cdp rung's browser, shared by the widths
  try {
    for (const width of widths) {
      const height = width < 640 ? 844 : 900;
      for (; rung < ladder.length; rung++) {
        const engine = ladder[rung];
        try {
          if (engine === "playwright" || engine === "cdp") {
            if (engine === "cdp" && (!browser || browser.isClosed())) {
              onStep("starting the browser (cdp)");
              await browser?.close();
              browser = await openBrowser();
            }
            const r = await measureLive(engine, { href, out, name, width, height, scrollSteps, browser, step: onStep });
            if (r.blocked) return blocked(engine, r.blocked);
            result.widths[width] = r.data;
          } else if (engine === "cli") {
            onStep(`${width}px: headless command line`);
            const bin = findBrowser();
            if (!bin) throw new Error("no Chrome, Edge or Chromium found");
            if (!href.startsWith("file:")) { const p = await staticPage(); if (p.blocked) return blocked(engine, p.blocked); }
            if (dom === null) dom = await loadPage(href, { html: await cliDumpDom(bin, href, { width: 1440, height: 900 }) });
            if (dom.blocked) return blocked(engine, dom.blocked);
            const shot = await cliScreenshot(bin, href, inside(out, `${name}-${width}.png`), { width, height });
            result.widths[width] = { engine, spec: measureStatic(dom, { width, height, engine }), scrollAnimations: [], frames: [], overlaysDismissed: 0, note: shot.note };
            result.limits = CLI_LIMITS;
          } else {
            onStep(`${width}px: static read`);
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
  } finally {
    await browser?.close();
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
