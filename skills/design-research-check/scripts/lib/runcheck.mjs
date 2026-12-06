// Completion gate: a run is not finished until its folder holds the deliverables its mode requires.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { canonicalUrl, validateLedger } from "./ledger.mjs";
import { checkSpecCitations, checkVerificationClaims } from "./claims.mjs";
import { findFonts, hasMemoryPointer, parseTokens } from "./system.mjs";
import { MATCH_THRESHOLD } from "./fidelity.mjs";

export const MIN_INSPECTED = { quick: 5, standard: 10, deep: 15 };
const SOURCES = ["pinterest", "behance", "dribbble", "cosmos"];
const IMG = /\.(png|jpe?g|webp)$/i;

function read(dir, f) {
  const p = join(dir, f);
  return existsSync(p) ? readFileSync(p, "utf8") : null;
}

function images(dir, sub) {
  const p = join(dir, sub);
  if (!existsSync(p) || !statSync(p).isDirectory()) return [];
  return readdirSync(p).filter((f) => IMG.test(f) && statSync(join(p, f)).size > 0);
}

/** Audit results in a folder: `audit.json` (from audit-ui.mjs) or `<name>.audit.json` (written by screenshot.mjs). */
function audits(dir, sub) {
  const p = join(dir, sub);
  if (!existsSync(p) || !statSync(p).isDirectory()) return [];
  return readdirSync(p).filter((f) => f === "audit.json" || f.endsWith(".audit.json")).map((f) => `${sub}/${f}`);
}

export const MAX_WAIVERS = 5;

/**
 * RUN/waivers.json: a finding that is right not to fix is waived on purpose, one entry per finding:
 * [{ "check": "<finding id>", "target": "<proposal name, audit file or selector, 3+ chars>", "reason": "<12+ chars>" }].
 * Capped at MAX_WAIVERS, so waiving cannot replace fixing.
 */
export function readWaivers(dir) {
  const p = join(dir, "waivers.json");
  if (!existsSync(p)) return { waivers: [], errors: [] };
  let list;
  try {
    list = JSON.parse(readFileSync(p, "utf8"));
  } catch (e) {
    return { waivers: [], errors: [`waivers.json is not valid JSON: ${e.message}`] };
  }
  if (!Array.isArray(list)) return { waivers: [], errors: ["waivers.json must be an array of { check, target, reason }"] };
  const errors = [];
  const waivers = list.filter((w, i) => {
    const bad = !w || typeof w.check !== "string" || String(w.target ?? "").trim().length < 3 || String(w.reason ?? "").trim().length < 12;
    if (bad) errors.push(`waivers.json entry ${i + 1} needs check, a target of 3+ characters and a reason of 12+ characters`);
    return !bad;
  });
  if (list.length > MAX_WAIVERS) errors.push(`waivers.json has ${list.length} waivers; at most ${MAX_WAIVERS}. Fix findings instead of waiving them`);
  return { waivers, errors };
}

/** Critical findings in an audit file that no waiver covers. A waiver matches by check id and by a target in the file name or selector. */
function unwaivedCritical(dir, file, waivers) {
  try {
    const a = JSON.parse(readFileSync(join(dir, file), "utf8"));
    return (a.summary || []).filter((x) => x.severity === "critical" && !waivers.some((w) => w.check === x.id && (file.includes(w.target) || String(x.selector ?? "").includes(w.target))));
  } catch {
    return [{ id: "invalid-json", message: `${file} is not valid JSON` }];
  }
}

/** Unfilled template markers left in a file mean the phase was skipped. */
function stillTemplate(text) {
  return /\[assumed\|stated\] \.\.\.|\| P1 \| \| \| \||\| 1 \| pinterest \| mood\/composition \| \| \| \||- \*\*D1\*\*\s+\[refs: \]|### Direction A:\s*\n### Direction B:|- Concept: <one sentence|\| <reference element> \|/.test(text);
}

/** A reference belongs to the theme when its "themes" list names it (case and spacing ignored). */
export function hasTheme(ref, theme) {
  const n = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return Array.isArray(ref?.themes) && ref.themes.some((t) => n(t) === n(theme));
}

/** RUN/run.json, written by new-run.mjs: { id, mode, depth, ceiling, theme }. Older runs have none. */
export function readRunMeta(dir) {
  try { return JSON.parse(readFileSync(join(dir, "run.json"), "utf8")); } catch { return {}; }
}

export const THEME_MIN_INSPECTED = 3;

const AD_FIELDS = ["Concept", "Anchor", "Graphic device", "Type", "Colour", "Images", "Composition", "Signature", "Refs", "Critique"];
// A proposal carries the user's words, photographs and colours, so it is held to a lower fidelity bar than a match run.
export const ANCHOR_THRESHOLD = 70;
const ADJECTIVES = /^(?:(?:clean|modern|minimal|minimalist|premium|elegant|bold|simple|sleek|fresh|warm|luxurious|playful|professional|timeless|contemporary|sophisticated|vibrant|calm)[\s,.;]*(?:and\s+)?)+$/i;

/**
 * Art direction: one card per proposal in art-direction.md (## A: name ... ## B: name), every field filled,
 * a concept that is more than adjectives, at least three inspected references from the ledger, and an anchor: the one
 * real, shipped reference the proposal is built to. A measured anchor (refs/<id>.inspect.json) needs a
 * proposals/<x>.compare.json at or above ANCHOR_THRESHOLD; proposals imagined from scratch read as AI-made.
 * @returns {{errors: string[], warnings: string[]}}
 */
export function checkArtDirection({ text, proposals, ledger, dir = null, theme = null }) {
  // Theme lock (new-run --theme): each anchor is a work of the searched theme, and is matched at the match-mode bar.
  const threshold = theme ? MATCH_THRESHOLD : ANCHOR_THRESHOLD;
  const errors = [];
  const warnings = [];
  const cards = new Map();
  for (const part of text.split(/^##\s+/m).slice(1)) {
    const m = part.match(/^([A-Ca-c])\b/);
    if (m) cards.set(m[1].toLowerCase(), part);
  }
  const byId = new Map((ledger?.references ?? []).map((r) => [r.id, r]));
  for (const p of proposals) {
    const key = p.replace(/\.html$/, "").toLowerCase().slice(0, 1);
    const card = cards.get(key);
    if (!card) { errors.push(`art-direction.md has no card for proposal ${p} (a "## ${key.toUpperCase()}: <name>" section)`); continue; }
    const field = (name) => {
      const m = card.match(new RegExp(`^[-*]\\s*\\**${name}\\**:\\s*(.*)$`, "im"));
      return m ? m[1].trim() : null;
    };
    for (const f of AD_FIELDS) {
      const v = field(f);
      if (v === null || v.length < 3 || /^<.*>$/.test(v)) errors.push(`art-direction card ${key.toUpperCase()}: "${f}" is empty`);
    }
    const concept = field("Concept");
    if (concept && (ADJECTIVES.test(concept.replace(/[.!]$/, "")) || concept.split(/\s+/).length < 6)) {
      errors.push(`art-direction card ${key.toUpperCase()}: the concept "${concept}" is adjectives, not an idea; say what the page is about, from a fact`);
    }
    const critique = field("Critique");
    if (critique && critique.length < 20) errors.push(`art-direction card ${key.toUpperCase()}: the critique is too short; compare the render with the strongest references and say what changed`);
    const ids = [...new Set(card.match(/\b[A-Z]{1,2}\d{1,3}[a-z]?\b/g) ?? [])].filter((id) => byId.has(id));
    const inspected = ids.filter((id) => byId.get(id).evidence_type?.startsWith("visually_inspected"));
    if (ledger && inspected.length < 3) errors.push(`art-direction card ${key.toUpperCase()} cites ${inspected.length} inspected references; needs at least 3`);
    const anchor = (field("Anchor") ?? "").match(/\b[A-Z]{1,2}\d{1,3}[a-z]?\b/)?.[0];
    if (field("Anchor") !== null && !anchor) errors.push(`art-direction card ${key.toUpperCase()}: the anchor names no reference ID; build each proposal to one real, shipped reference`);
    else if (anchor && ledger && !byId.has(anchor)) errors.push(`art-direction card ${key.toUpperCase()}: anchor ${anchor} is not in references.json`);
    else if (anchor && theme && !hasTheme(byId.get(anchor), theme)) errors.push(`art-direction card ${key.toUpperCase()}: anchor ${anchor} is not tagged with the run's theme "${theme}"; theme lock builds each proposal to a work of that theme (add "themes" in annotate-refs notes, or pick a theme work)`);
    else if (anchor && dir) {
      const inspection = [anchor, anchor.toLowerCase()].map((id) => join(dir, "refs", `${id}.inspect.json`)).find((f) => existsSync(f));
      const base = p.replace(/\.html$/, "");
      const compareFile = join(dir, "proposals", `${base}.compare.json`);
      if (!inspection) warnings.push(`art-direction card ${key.toUpperCase()}: anchor ${anchor} was not measured; if it is a live site, run inspect-ref.mjs on it and compare-ref.mjs against proposals/${p}`);
      else if (!existsSync(compareFile)) errors.push(`proposal ${base} is anchored to ${anchor} but has no proposals/${base}.compare.json (compare-ref.mjs --ref refs/${anchor}.inspect.json --build proposals/${p} --out proposals --name ${base})`);
      else {
        let c = null;
        try { c = JSON.parse(readFileSync(compareFile, "utf8")); } catch { errors.push(`proposals/${base}.compare.json is not valid JSON`); }
        if (c && typeof c.score === "number" && c.score < threshold) errors.push(`proposal ${base} scores ${c.score} against its anchor ${anchor} (needs ${threshold}${theme ? ", theme lock" : ""}); rebuild the type scale, spacing, grid and motion to the measurements`);
      }
    }
  }
  return { errors, warnings };
}

/**
 * match-spec.md, the element-by-element plan of a match run: an Elements table (one row per element of the
 * reference, each marked matched, adapted or deviated), a Motion section with measured timings, the Related sources
 * searched for missing states and licensed code, and Deviations (every compare-ref miss, with a reason).
 */
export function checkMatchSpec(text) {
  const errors = [];
  const section = (name) => { const parts = text.split(new RegExp(`^##\\s+${name}.*$`, "im")); return parts.length > 1 ? parts[1].split(/^##\s/m)[0] : null; };
  const elements = section("Elements");
  if (elements === null) errors.push("match-spec.md needs an `## Elements` table");
  else {
    const rows = elements.split("\n").map((l) => l.trim()).filter((l) => /^\|/.test(l) && !/^\|\s*:?-/.test(l) && !/reference element/i.test(l));
    if (rows.length < 5) errors.push(`match-spec.md lists ${rows.length} elements; list every element of the reference (at least 5 rows)`);
    const unmarked = rows.filter((r) => !/\b(matched|adapted|deviated)\b/i.test(r));
    if (unmarked.length) errors.push(`${unmarked.length} element rows in match-spec.md are not marked matched, adapted or deviated`);
  }
  const motion = section("Motion");
  if (motion === null || !/\d+\s*ms|\bnone\b|cubic-bezier|ease/i.test(motion)) errors.push("match-spec.md needs a `## Motion` section with the measured durations and easings (or `none`)");
  const related = section("Related sources");
  if (related === null || !/\S/.test(related.replace(/<[^>]+>/g, ""))) errors.push("match-spec.md needs `## Related sources`: the relatives searched for states the reference does not show, and any licensed code used");
  const deviations = section("Deviations");
  if (deviations === null) errors.push("match-spec.md needs a `## Deviations` section (write `none` if there are none)");
  return { errors, deviations: deviations ?? "" };
}

function checkMatch({ dir, noRender, errors, warnings, need }) {
  const { waivers, errors: waiverErrors } = readWaivers(dir);
  errors.push(...waiverErrors);
  const brief = need("brief.md");
  if (brief && !/assum/i.test(brief)) errors.push("brief.md has no assumptions block");
  const spec = need("match-spec.md");
  const ms = spec ? checkMatchSpec(spec) : { errors: [], deviations: "" };
  errors.push(...ms.errors);
  const raw = read(dir, "references.json");
  if (raw === null) errors.push("missing references.json (record each reference; the user's own with origin user_provided)");
  else {
    try { errors.push(...validateLedger(JSON.parse(raw), { baseDir: dir }).errors.map((e) => `ledger: ${e}`)); }
    catch (e) { errors.push(`references.json is not valid JSON: ${e.message}`); }
  }
  const refsDir = join(dir, "refs");
  const inspections = existsSync(refsDir) ? readdirSync(refsDir).filter((f) => f.endsWith(".inspect.json")).filter((f) => { try { return !JSON.parse(readFileSync(join(refsDir, f), "utf8")).blocked; } catch { return false; } }) : [];
  const matchDir = join(dir, "match");
  const compares = existsSync(matchDir) ? readdirSync(matchDir).filter((f) => f.endsWith(".compare.json")) : [];
  if (inspections.length === 0) {
    warnings.push("no refs/*.inspect.json: the references are images only, so nothing was measured; the match rests on the side-by-side renders");
    if (spec && !/^##\s+Visual comparison/im.test(spec)) errors.push("image-only references need a `## Visual comparison` section in match-spec.md (each element, reference against build, from the renders)");
  } else if (compares.length === 0) errors.push("no match/*.compare.json: run compare-ref.mjs for each measured reference against the build");
  for (const f of compares) {
    let c;
    try { c = JSON.parse(readFileSync(join(matchDir, f), "utf8")); } catch { errors.push(`match/${f} is not valid JSON`); continue; }
    const threshold = c.threshold ?? MATCH_THRESHOLD;
    if (c.score >= threshold) continue;
    const misses = Object.values(c.widths || {}).flatMap((w) => (w.checks || []).filter((x) => !x.ok).map((x) => x.what));
    const unexplained = [...new Set(misses)].filter((w) => !ms.deviations.toLowerCase().includes(w.toLowerCase()));
    if (unexplained.length) errors.push(`match/${f} scores ${c.score} (threshold ${threshold}); fix each miss or list it under Deviations with a reason: ${unexplained.slice(0, 4).join("; ")}`);
  }
  if (!noRender) {
    if (images(dir, "final").length === 0) errors.push("final/ has no screenshots of the build");
    const finalAudits = audits(dir, "final");
    if (finalAudits.length === 0) errors.push("missing final/<name>.audit.json (screenshot.mjs writes it for local pages)");
    for (const file of finalAudits) for (const f of unwaivedCritical(dir, file, waivers)) errors.push(`${file} has a critical "${f.id}" finding (${f.message}); fix it, or waive it in waivers.json with a reason`);
  }
  return { errors, warnings };
}

/**
 * @param {{dir: string, mode: "research"|"review"|"audit"|"redesign"|"match", depth?: string, noRender?: boolean}} o
 * @returns {{errors: string[], warnings: string[]}}
 */
export function checkRun({ dir, mode, depth = "deep", noRender = false }) {
  const errors = [];
  const warnings = [];
  const need = (f) => {
    const t = read(dir, f);
    if (t === null) errors.push(`missing ${f}`);
    else if (stillTemplate(t)) errors.push(`${f} is still the unfilled template`);
    return t;
  };

  // An audit or a measurement made without a browser (the static engine) checked only what needs no render.
  for (const file of ["baseline", "proposals", "final"].flatMap((sub) => audits(dir, sub))) {
    try {
      const a = JSON.parse(readFileSync(join(dir, file), "utf8"));
      if (a.complete === false) warnings.push(`${file} was audited without a browser (engine ${a.engine}): contrast, overflow and touch targets were not checked; check them by eye and say so`);
    } catch {}
  }

  if (mode === "match") return checkMatch({ dir, noRender, errors, warnings, need });

  // audit: fast path with no web research. Needs the rendered baseline, both scans and a written report.
  if (mode === "audit") {
    const report = need("report.md");
    if (report && report.trim().length < 400) errors.push("report.md is too short to be a report");
    if (!existsSync(join(dir, "baseline/slop.json"))) errors.push("missing baseline/slop.json");
    if (audits(dir, "baseline").length === 0) errors.push(noRender ? "missing baseline/audit.json (rendering was impossible; say so in report.md)" : "missing baseline/audit.json (screenshot.mjs writes one automatically for local pages)");
    if (!noRender && images(dir, "baseline").length === 0) errors.push("baseline/ has no screenshots");
    if (existsSync(join(dir, "..", "..", "design-system.md")) && !existsSync(join(dir, "baseline/system.json"))) {
      warnings.push("the project has a design-system.md but no baseline/system.json: run check-system.mjs to report drift");
    }
    return { errors, warnings };
  }

  const theme = readRunMeta(dir).theme || null;
  // Brief with an assumptions block.
  const { waivers, errors: waiverErrors } = readWaivers(dir);
  errors.push(...waiverErrors);
  const brief = need("brief.md");
  if (brief && !/assum/i.test(brief)) errors.push("brief.md has no assumptions block");
  // Specific copy comes from facts: research and redesign need a filled fact sheet and voice card.
  if (brief && (mode === "research" || mode === "redesign")) {
    const section = (name) => (brief.split(new RegExp(`^##\\s+${name}.*$`, "im"))[1] ?? "").split(/^##\s/m)[0];
    const filled = (text) => (text.match(/^-\s[^:\n]+:\s*\S.*$/gm) ?? []).length;
    if (filled(section("Fact sheet")) < 4) errors.push("brief.md needs a filled `## Fact sheet` (at least four lines with facts)");
    if (filled(section("Voice card")) < 2) errors.push("brief.md needs a filled `## Voice card` (register, person, house words)");
  }

  // Research: queries cover the four primary sources (tried or recorded as blocked).
  const queries = need("queries.md");
  if (queries) {
    for (const s of SOURCES) if (!new RegExp(s, "i").test(queries)) errors.push(`queries.md never mentions ${s}: attempt it or record it as blocked`);
    const searchRows = (queries.match(/^\|\s*\d+\s*\|/gm) ?? []).length;
    if (searchRows < 8 && depth === "deep") warnings.push(`only ${searchRows} logged queries for a deep run`);
  }

  // Ledger.
  const raw = read(dir, "references.json");
  let ledger = null;
  if (raw === null) errors.push("missing references.json");
  else {
    try {
      ledger = JSON.parse(raw);
    } catch (e) {
      errors.push(`references.json is not valid JSON: ${e.message}`);
    }
  }
  if (ledger) {
    const v = validateLedger(ledger, { baseDir: dir });
    errors.push(...v.errors.map((e) => `ledger: ${e}`));
    const min = MIN_INSPECTED[depth] ?? MIN_INSPECTED.deep;
    if (ledger.evidence_ceiling !== "C" && v.counts.inspected < min) {
      const gaps = queries && /gaps:\s*\S/i.test(queries);
      const msg = `${v.counts.inspected} references inspected, target for ${depth} is ${min}`;
      if (gaps) warnings.push(`${msg} (gaps documented)`);
      else errors.push(`${msg}: inspect more or document the gaps in queries.md`);
    }
    if (v.counts.unique === 0) errors.push("ledger has no references: research did not happen");
    if (theme) {
      const tagged = ledger.references.filter((r) => r.evidence_type?.startsWith("visually_inspected") && hasTheme(r, theme));
      if (tagged.length < THEME_MIN_INSPECTED) errors.push(`theme lock "${theme}": ${tagged.length} inspected references are tagged with the theme; needs at least ${THEME_MIN_INSPECTED}, so elements are copied from that theme and not from a general average`);
    }
  }
  if (!existsSync(join(dir, "board.html"))) errors.push("missing board.html (run build-board.mjs)");

  if (mode === "research" || mode === "redesign") {
    const synthesis = need("synthesis.md");
    if (synthesis && ledger) {
      const sections = synthesis.split(/^###\s+/m).slice(1).filter((s) => /^(direction\s+)?[A-C][.:)\s]/i.test(s));
      if (sections.length < 2) errors.push("synthesis.md needs two or three `### Direction` sections");
      const byId = new Map(ledger.references.map((r) => [r.id, r]));
      for (const s of sections) {
        const title = s.split("\n")[0].trim();
        const ids = [...new Set(s.match(/\b[A-Z]{1,2}\d+[\w-]*\b/g) ?? [])];
        const works = new Set(
          ids.map((id) => byId.get(id))
            .filter((r) => r && r.evidence_type?.startsWith("visually_inspected"))
            .map((r) => canonicalUrl(r.original_url ?? r.source_url)),
        );
        if (works.size < 3) errors.push(`direction "${title}" cites ${works.size} distinct inspected works; needs at least 3`);
      }
    }
    const spec = need("design-spec.md");
    if (spec && ledger) errors.push(...checkSpecCitations({ specText: spec, ledger }).errors.map((e) => `design-spec: ${e}`));

    // compare-ref.mjs writes <name>.compare.html next to the proposals; that report is not a proposal.
    const props = existsSync(join(dir, "proposals")) ? readdirSync(join(dir, "proposals")).filter((f) => f.endsWith(".html") && !f.endsWith(".compare.html")) : [];
    if (props.length < 2) errors.push(`proposals/ has ${props.length} HTML proposals; needs two or three`);
    // Directions must differ in more than color: the same primary face in every proposal usually means one layout recolored.
    const faces = props.map((p) => findFonts(readFileSync(join(dir, "proposals", p), "utf8"))[0]?.family).filter(Boolean);
    if (faces.length >= 2 && new Set(faces).size === 1) warnings.push(`every proposal uses the same primary font (${faces[0]}); directions should differ in type and composition, not only color`);
    // The graphic designer's pass: a concept, a made device and a critique per proposal, before and after rendering.
    const ad = props.length ? need("art-direction.md") : null;
    if (ad) {
      const r = checkArtDirection({ text: ad, proposals: props, ledger, dir, theme });
      errors.push(...r.errors);
      warnings.push(...r.warnings);
    }
    if (!noRender) {
      const shots = [...images(dir, "proposals"), ...images(dir, "final")].filter((f) => !/^final-|^after-/i.test(f));
      if (shots.length < props.length * 2) errors.push(`${shots.length} proposal renders found; need desktop and mobile for each proposal (or pass --no-render and disclose it)`);
      // Every proposal is audited before anyone sees it: eyeballing renders missed 1.07:1 text and 463px of overflow.
      for (const p of props) {
        const base = p.replace(/\.html$/, "");
        const file = `proposals/${base}.audit.json`;
        if (!existsSync(join(dir, file))) {
          errors.push(`missing ${file} (screenshot.mjs --name ${base} writes it; or run audit-ui.mjs --url proposals/${p} --out "$RUN/${file}")`);
          continue;
        }
        for (const f of unwaivedCritical(dir, file, waivers)) {
          errors.push(`proposal ${base} has a critical "${f.id}" finding (${f.message}); fix the proposal, or waive it in waivers.json with a reason`);
        }
      }
    }
  }

  if (mode === "review" || mode === "redesign") {
    need("baseline.md");
    if (!noRender && images(dir, "baseline").length === 0) errors.push("baseline/ has no screenshots (or pass --no-render and disclose it)");
  }

  if (mode === "redesign") {
    need("decision-map.md");
    const ver = need("verification.md");
    if (ver && ledger) errors.push(...checkVerificationClaims({ ceiling: ledger.evidence_ceiling, text: ver }).errors.map((e) => `verification: ${e}`));
    if (ver && !/\b(pass|partial|fail|not tested)\b/i.test(ver)) errors.push("verification.md has no pass/partial/fail/not tested results");
    if (!noRender && images(dir, "final").length === 0) errors.push("final/ has no screenshots of the implemented result");
    // AI-default tell scan: advisory, because a tell can be a deliberate brand choice that verification.md explains.
    const slopPath = (p) => join(dir, p);
    if (!existsSync(slopPath("baseline/slop.json")) || !existsSync(slopPath("final/slop.json"))) {
      warnings.push("no detect-slop scan in baseline/slop.json and final/slop.json");
    } else {
      try {
        const b = JSON.parse(readFileSync(slopPath("baseline/slop.json"), "utf8"));
        const f = JSON.parse(readFileSync(slopPath("final/slop.json"), "utf8"));
        if (b.weighted > 0 && f.weighted >= b.weighted) warnings.push(`AI-tell score did not drop (${b.weighted} before, ${f.weighted} after); explain each remaining tell in verification.md`);
      } catch {
        warnings.push("baseline/slop.json or final/slop.json is not valid JSON");
      }
    }
    // Render-based UI audit: critical findings (contrast, overflow, labels, alt text, zoom) must be fixed or explained.
    const finalAudits = audits(dir, "final");
    if (finalAudits.length === 0) {
      if (!noRender) errors.push("missing final/audit.json (screenshot.mjs writes final/<name>.audit.json for local pages, or run audit-ui.mjs)");
    } else {
      for (const file of finalAudits) {
        for (const f of unwaivedCritical(dir, file, waivers)) errors.push(`${file} has a critical "${f.id}" finding (${f.message}); fix it, or waive it in waivers.json with a reason`);
      }
    }
    // Memory: the persisted design system, its tokens, a pointer agents load, and no drift in the result.
    const root = join(dir, "..", "..");
    const system = read(root, "design-system.md");
    if (system === null) errors.push("missing design-system.md in the project root (the rules later pages must follow)");
    else {
      try {
        const t = parseTokens(system);
        if (t.colors.size < 3 || t.fonts.size < 1) errors.push(`design-system.md tokens block declares ${t.colors.size} colors and ${t.fonts.size} fonts; fill in the real values`);
      } catch (e) {
        errors.push(e.message);
      }
      if (!hasMemoryPointer(root)) errors.push("no design-system pointer in CLAUDE.md or AGENTS.md (run remember.mjs <project-root>)");
      const drift = read(dir, "final/system.json");
      if (drift === null) errors.push("missing final/system.json (run check-system.mjs design-system.md <source folders> --out \"$RUN/final/system.json\")");
      else {
        try {
          const d = JSON.parse(drift);
          if (d.drift?.length) errors.push(`final/system.json: ${d.drift.length} uses of colors or fonts outside the tokens (first: ${d.drift[0].file}:${d.drift[0].line} ${d.drift[0].value}); use a token or add the value to design-system.md`);
        } catch {
          errors.push("final/system.json is not valid JSON");
        }
      }
    }
    if (!noRender && !existsSync(slopPath("compare.html"))) warnings.push("no compare.html (run build-compare.mjs)");
  }

  return { errors, warnings };
}
