// Scores how closely a build matches a reference, from two measurements taken by inspect-ref.mjs at the same width.
// Every check names what was compared, both values and the tolerance, so a miss says exactly what to change.
// Colours are compared only with { colors: true }: a match run usually keeps the user's own brand colours.

const rel = (a, b) => Math.abs(a - b) / Math.max(Math.abs(a), 1e-9);
const median = (xs) => { const s = xs.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const norm = (f) => String(f || "").toLowerCase().replace(/\s+/g, " ").trim();
const rgb = (h) => { const m = String(h || "").match(/^#([0-9a-f]{6})$/i); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null; };
const colorDist = (a, b) => { const x = rgb(a), y = rgb(b); return x && y ? Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) : Infinity; };

/** "transform 600ms cubic-bezier(0.2, 0, 0, 1)" -> { prop, ms, ease } */
export function parseTransition(s) {
  const m = String(s).match(/^(\S+)\s+(\d+)ms\s+(.+)$/);
  return m ? { prop: m[1], ms: Number(m[2]), ease: m[3].trim() } : null;
}

/** Same easing family: equal keywords, or cubic-beziers whose four numbers are each within 0.15. */
export function sameEase(a, b) {
  const nums = (s) => (String(s).match(/cubic-bezier\(([^)]+)\)/) || [])[1]?.split(",").map(Number);
  const x = nums(a), y = nums(b);
  if (x && y) return x.every((v, i) => Math.abs(v - y[i]) <= 0.15);
  const kw = { ease: "0.25,0.1,0.25,1", "ease-in": "0.42,0,1,1", "ease-out": "0,0,0.58,1", "ease-in-out": "0.42,0,0.58,1", linear: "0,0,1,1" };
  const ax = x || kw[String(a).trim()]?.split(",").map(Number), by = y || kw[String(b).trim()]?.split(",").map(Number);
  return Boolean(ax && by && ax.every((v, i) => Math.abs(v - by[i]) <= 0.15));
}

/** Font family names compared loosely for stand-in pairs: case, spaces, hyphens and underscores ignored. */
const fontKey = (f) => String(f || "").toLowerCase().replace(/["']/g, "").replace(/[\s_-]+/g, "");

/**
 * Parses --font values, "<reference family>=<build family>", into pairs. Throws on a value without both sides.
 * A pair says the build sets a free stand-in where the reference uses a licensed face; it is reported, never hidden.
 */
export function parseFontMap(values = []) {
  return values.map((v) => {
    const i = String(v).indexOf("=");
    const ref = i > 0 ? String(v).slice(0, i).trim() : "", build = i > 0 ? String(v).slice(i + 1).trim() : "";
    if (!ref || !build) throw new Error(`--font needs "<reference family>=<build family>", got "${v}"`);
    return { reference: ref, build };
  });
}

const smooth = (m) => Boolean(m?.libraries && (m.libraries.lenis || m.libraries.locomotive || m.libraries.smoothScrollCss));
// Entrance choreography: the step between staggered starts. Needs three or more one-shot animations with distinct
// delays; returns null otherwise (a page that starts everything at once has no stagger to match).
export function staggerStep(running = []) {
  const delays = [...new Set(running.map((a) => a?.delay).filter((d) => typeof d === "number" && d >= 0 && d < 10000))].sort((a, b) => a - b);
  if (delays.length < 3) return null;
  const steps = delays.slice(1).map((d, i) => d - delays[i]).filter((d) => d > 0);
  return steps.length ? median(steps) : null;
}
const durationsOf = (running = []) => running.map((a) => a?.duration).filter((d) => typeof d === "number" && d > 0 && d < 20000);

/**
 * Compare one width. `ref` and `build` are the per-width objects of two .inspect.json files:
 * { spec, scrollAnimations } where spec is the page measurement.
 */
export function compareWidth(ref, build, { colors = false, fonts = [] } = {}) {
  const standIn = (r, b) => fonts.find((p) => fontKey(p.reference) === fontKey(r) && fontKey(p.build) === fontKey(b));
  const checks = [], skipped = [];
  const R = ref.spec, B = build.spec;
  // A side measured without a live session (spec.partial: the cli or static engine) cannot show sections, edges,
  // picture cover or scroll motion, and what it did not see is not proof of absence: those checks are skipped, named.
  const pR = Boolean(R?.partial), pB = Boolean(B?.partial);
  const uR = pR && R.unseen !== false, uB = pB && B.unseen !== false; // absence is unknown only where scripts could add what was not seen
  const add = (area, what, refV, buildV, ok, tolerance, { absentR = false, absentB = false, render = false } = {}) => {
    if ((pR || pB) && render) { skipped.push({ area, what, why: "needs a live browser render" }); return; }
    if ((uR && absentR) || (uB && absentB)) { skipped.push({ area, what, why: `not seen without a live browser on the ${uR && absentR ? "reference" : "build"}, whose scripts may add it; absence is not proof` }); return; }
    checks.push({ area, what, ref: refV, build: buildV, ok: Boolean(ok), tolerance });
  };

  for (const role of ["h1", "h2", "h3", "p", "button", "body"]) {
    const r = R.roles?.[role], b = B.roles?.[role];
    if (!r) continue;
    if (!b) { add("type", `${role} exists`, "yes", "missing", false, "present", { absentB: true }); continue; }
    add("type", `${role} size`, `${r.size}px`, `${b.size}px`, rel(r.size, b.size) <= 0.1, "within 10%");
    add("type", `${role} weight`, r.weight, b.weight, Math.abs(r.weight - b.weight) <= 100, "within 100");
    const sub = norm(r.family) !== norm(b.family) && standIn(r.family, b.family);
    if (sub) checks.push({ area: "type", what: `${role} family`, ref: r.family, build: `${b.family} (stand-in)`, ok: true, tolerance: "stand-in declared", substitution: { reference: r.family, build: b.family } });
    else add("type", `${role} family`, r.family, b.family, norm(r.family) === norm(b.family), "same family");
    if (r.lineHeight && b.lineHeight) add("type", `${role} line height`, r.lineHeight.toFixed(2), b.lineHeight.toFixed(2), Math.abs(r.lineHeight - b.lineHeight) <= 0.12, "within 0.12");
    if (r.letterSpacing !== undefined && b.letterSpacing !== undefined && role !== "body") add("type", `${role} letter spacing`, `${r.letterSpacing.toFixed(3)}em`, `${b.letterSpacing.toFixed(3)}em`, Math.abs(r.letterSpacing - b.letterSpacing) <= 0.02, "within 0.02em");
  }
  if (R.roles?.h1 && R.roles?.body && B.roles?.h1 && B.roles?.body) {
    const rs = R.roles.h1.size / R.roles.body.size, bs = B.roles.h1.size / B.roles.body.size;
    add("type", "headline to body scale", `${rs.toFixed(2)}x`, `${bs.toFixed(2)}x`, rel(rs, bs) <= 0.12, "within 12%");
  }

  const bRadii = (B.shape?.radii || []).map((x) => x.value);
  let pillChecked = false;
  for (const { value, weight } of (R.shape?.radii || []).slice(0, 3)) {
    if (weight < 2) continue;
    if (value >= 500) { if (pillChecked) continue; pillChecked = true; } // 1000px and 33554400px are the same pill: one check
    // Any radius of 500px or more draws a pill: 999px, 9999px and Tailwind's calc(infinity * 1px) (33554400px) are one shape.
    const near = bRadii.find((v) => Math.abs(v - value) <= 2 || (value >= 500 && v >= 500));
    add("shape", `radius ${value >= 500 ? "pill" : value + "px"}`, value >= 500 ? "pill" : `${value}px`, near !== undefined ? (near >= 500 ? "pill" : `${near}px`) : bRadii.map((v) => (v >= 500 ? "pill" : `${v}px`)).join(", ") || "none", near !== undefined, "within 2px", { absentB: !bRadii.length });
  }
  add("shape", "shadows", (R.shape?.shadows || []).length ? "yes" : "no", (B.shape?.shadows || []).length ? "yes" : "no", Boolean((R.shape?.shadows || []).length) === Boolean((B.shape?.shadows || []).length), "same", { absentR: !(R.shape?.shadows || []).length, absentB: !(B.shape?.shadows || []).length });

  const rs = R.layout?.sections || [], bs = B.layout?.sections || [];
  add("layout", "section count", rs.length, bs.length, Math.abs(rs.length - bs.length) <= 1, "within 1", { render: true });
  const pad = (xs) => median(xs.map((s) => s.paddingTop + s.paddingBottom));
  if ((rs.length && bs.length) || pR || pB) add("layout", "section padding (median)", `${pad(rs)}px`, `${pad(bs)}px`, rel(pad(rs) || 1, pad(bs) || 1) <= 0.2, "within 20%", { render: true });
  const rGap = R.layout?.gaps?.[0]?.value, bGaps = (B.layout?.gaps || []).map((g) => g.value);
  if (rGap) { const near = bGaps.find((v) => rel(rGap, v) <= 0.2); add("layout", "main gap", `${rGap}px`, near !== undefined ? `${near}px` : bGaps.map((v) => `${v}px`).join(", ") || "none", near !== undefined, "within 20%", { absentB: !bGaps.length }); }
  const rC = R.layout?.containers?.[0]?.value, bC = B.layout?.containers?.[0]?.value;
  if (rC && bC) add("layout", "container width", `${rC}px`, `${bC}px`, rel(rC, bC) <= 0.06, "within 6%");
  const rE = R.layout?.edges?.[0]?.value, bE = B.layout?.edges?.[0]?.value;
  if ((rE !== undefined && bE !== undefined) || pR || pB) add("layout", "main content edge", `${rE}px`, `${bE}px`, Math.abs(rE - bE) <= 16, "within 16px", { render: true });
  const rG = R.layout?.grids?.[0]?.value, bG = (B.layout?.grids || []).map((g) => g.value);
  if (rG) add("layout", "grid", rG, bG.includes(rG) ? rG : bG[0] || "none", bG.includes(rG), "same column count", { absentB: !bG.length });
  if ((R.media && B.media) || pR || pB) add("layout", "first-screen picture cover", R.media?.firstScreenCover, B.media?.firstScreenCover, Math.abs(R.media?.firstScreenCover - B.media?.firstScreenCover) <= 0.15, "within 0.15", { render: true });

  // Composition: density and texture. Without these a page can copy every token of a reference and still read as a
  // template: three times the words per screen, most of them in small monospace labels.
  const tR = R.text, tB = B.text;
  if (tR && tB) {
    add("composition", "page length", `${tR.screens} screens`, `${tB.screens} screens`, rel(tR.screens || 1, tB.screens || 1) <= 0.35, "within 35%", { render: true });
    add("composition", "words per screen", tR.wordsPerScreen, tB.wordsPerScreen, rel(tR.wordsPerScreen || 1, tB.wordsPerScreen || 1) <= 0.4, "within 40%", { render: true });
    add("composition", "monospace share of text", `${Math.round(tR.monoShare * 100)}%`, `${Math.round(tB.monoShare * 100)}%`, Math.abs(tR.monoShare - tB.monoShare) <= 0.15, "within 15 points");
    add("composition", "text under 13px", `${Math.round(tR.smallShare * 100)}%`, `${Math.round(tB.smallShare * 100)}%`, Math.abs(tR.smallShare - tB.smallShare) <= 0.15, "within 15 points");
  }

  const rT = (R.motion?.transitions || []).map((t) => parseTransition(t.value)).filter(Boolean);
  const bT = (B.motion?.transitions || []).map((t) => parseTransition(t.value)).filter(Boolean);
  add("motion", "hover and state transitions", rT.length ? "yes" : "no", bT.length ? "yes" : "no", Boolean(rT.length) === Boolean(bT.length), "same", { absentR: !rT.length, absentB: !bT.length });
  if (rT.length && bT.length) {
    add("motion", "transition duration (median)", `${median(rT.map((t) => t.ms))}ms`, `${median(bT.map((t) => t.ms))}ms`, rel(median(rT.map((t) => t.ms)), median(bT.map((t) => t.ms))) <= 0.3, "within 30%");
    add("motion", "transition easing", rT[0].ease, bT[0].ease, bT.some((t) => sameEase(rT[0].ease, t.ease)), "same curve family");
  }
  const loadR = (R.motion?.running || []).length, loadB = (B.motion?.running || []).length;
  add("motion", "entrance or running animation", loadR ? "yes" : "no", loadB ? "yes" : "no", Boolean(loadR) === Boolean(loadB), "same", { absentR: !loadR, absentB: !loadB });
  const dR = durationsOf(R.motion?.running), dB = durationsOf(B.motion?.running);
  if (dR.length && dB.length) add("motion", "entrance duration (median)", `${median(dR)}ms`, `${median(dB)}ms`, rel(median(dR), median(dB)) <= 0.3, "within 30%");
  const sR = staggerStep(R.motion?.running);
  if (sR !== null && loadB) { const sB = staggerStep(B.motion?.running); add("motion", "entrance stagger step", `${sR}ms`, sB === null ? "none" : `${sB}ms`, sB !== null && Math.abs(sR - sB) <= Math.max(30, sR * 0.4), "within 40% or 30ms"); }
  const scrR = (ref.scrollAnimations || []).length, scrB = (build.scrollAnimations || []).length;
  add("motion", "scroll-triggered animation", scrR ? `${scrR}` : "none", scrB ? `${scrB}` : "none", Boolean(scrR) === Boolean(scrB), "both or neither", { render: true });
  add("motion", "smooth (inertia) scrolling", smooth(R.motion) ? "yes" : "no", smooth(B.motion) ? "yes" : "no", smooth(R.motion) === smooth(B.motion), "same", { absentR: !smooth(R.motion), absentB: !smooth(B.motion) });

  if (colors) {
    for (const [what, key] of [["main background", "background"], ["main text colour", "text"]]) {
      const r = R.color?.[key]?.[0]?.value, b = B.color?.[key]?.[0]?.value;
      if (r && b) add("color", what, r, b, colorDist(r, b) <= 40, "within 40 (RGB distance)");
    }
  }

  const passed = checks.filter((c) => c.ok).length;
  return { score: checks.length ? Math.round((passed / checks.length) * 100) : 0, passed, total: checks.length, checks, skipped };
}

/** Compare every width the reference was measured at. The overall score is the mean of the widths. */
export function compareInspections(ref, build, opts = {}) {
  const widths = {};
  for (const w of Object.keys(ref.widths || {})) if (build.widths?.[w]) widths[w] = compareWidth(ref.widths[w], build.widths[w], opts);
  const scores = Object.values(widths).map((x) => x.score);
  const engines = { reference: ref.engine ?? null, build: build.engine ?? null };
  const note = "A fidelity score measures how closely the numbers match the reference. It is not a quality score: put the two renders side by side and look, and have someone who did not build it critique it.";
  // Every declared stand-in, with the roles and widths it was applied to: a substituted family is not an exact match.
  const substitutions = (opts.fonts || []).map((p) => {
    const hits = Object.entries(widths).flatMap(([w, x]) => x.checks.filter((c) => c.substitution && fontKey(c.substitution.reference) === fontKey(p.reference) && fontKey(c.substitution.build) === fontKey(p.build)).map((c) => ({ w: Number(w), role: c.what.replace(/ family$/, "") })));
    return { reference: p.reference, build: p.build, roles: [...new Set(hits.map((h) => h.role))], widths: [...new Set(hits.map((h) => h.w))], applied: hits.length > 0 };
  });
  return { score: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0, engines, widths, substitutions, note };
}

export const MATCH_THRESHOLD = 80;
