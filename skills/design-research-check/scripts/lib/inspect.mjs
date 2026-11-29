// Measures a page in a live browser at one or more widths: a filmstrip of its entrance, a filmstrip of a scroll
// pass, the page measurement (lib/measure-page.js) and the animations that start while scrolling.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { openSession, looksBlocked, sleep } from "./session.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const MEASURE = `(${readFileSync(join(here, "measure-page.js"), "utf8").replace(/^\s*\/\/.*$/gm, "").trim()})()`;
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

export const toUrl = (u) => (/^[a-z]+:\/\//i.test(u) || u.startsWith("file:") ? u : pathToFileURL(resolve(u)).href);

/**
 * @returns {Promise<{url, inspected_at, engine, blocked?, widths: {[w]: {spec, scrollAnimations, frames}}}>}
 */
export async function inspectPage({ url, out, name, widths = [1440, 390], scrollSteps = 5, now = new Date() }) {
  mkdirSync(out, { recursive: true });
  const href = toUrl(url);
  const result = { url, inspected_at: now.toISOString(), engine: null, widths: {} };
  for (const width of widths) {
    const height = width < 640 ? 844 : 900;
    const s = await openSession({ width, height });
    result.engine = s.engine;
    try {
      const status = await s.goto(href);
      const title = await s.evaluate("document.title").catch(() => "");
      if (!href.startsWith("file:") && looksBlocked({ status, title })) { result.blocked = `status ${status}, title "${String(title).slice(0, 60)}"`; return result; }
      const frames = [];
      const shot = async (label) => { const f = `${name}-${width}-${label}.png`; writeFileSync(join(out, f), await s.screenshot()); frames.push(f); };
      await shot("load-0");
      await sleep(400); await shot("load-1");
      await sleep(800); await shot("load-2");
      let overlaysDismissed = Number(await s.evaluate(DISMISS).catch(() => 0)) || 0;
      await sleep(300);
      overlaysDismissed += Number(await s.evaluate(DISMISS).catch(() => 0)) || 0;
      const spec = await s.evaluate(MEASURE);
      writeFileSync(join(out, `${name}-${width}.png`), await s.screenshot());
      const before = new Set(spec.motion.running.map((a) => `${a.target}|${a.name}`));
      const scrollAnimations = [];
      const room = Math.max(0, spec.page.height - height);
      for (let i = 1; i <= scrollSteps && room > 0; i++) {
        await s.scrollTo((room * i) / scrollSteps);
        await sleep(250);
        for (const a of await s.evaluate(ANIMS)) { const k = `${a.target}|${a.name}`; if (!before.has(k)) { before.add(k); scrollAnimations.push({ ...a, step: i }); } }
        await sleep(450);
        overlaysDismissed += Number(await s.evaluate(DISMISS).catch(() => 0)) || 0;
        await shot(`scroll-${i}`);
      }
      result.widths[width] = { spec, scrollAnimations: scrollAnimations.filter((a) => !/modal|popup|overlay|klaviyo|needsclick|kl-private/i.test(a.target)).slice(0, 80), frames, overlaysDismissed };
    } finally {
      await s.close();
    }
  }
  return result;
}

export function readInspection(file) {
  if (!existsSync(file)) throw new Error(`no inspection at ${file}`);
  return JSON.parse(readFileSync(file, "utf8"));
}
