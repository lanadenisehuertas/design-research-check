#!/usr/bin/env node
// Measure a build the same way as its reference and score how closely it matches: type sizes, weights, families,
// line height and letter spacing per role, the headline-to-body scale, radii, shadows, section count and padding,
// gaps, container width, content edge, grid, picture cover, transition durations and easings, entrance and
// scroll-triggered animation, and smooth scrolling. Colours only with --colors (a match usually keeps the user's
// own brand colours).
//
//   node compare-ref.mjs --ref "$RUN/refs/R01.inspect.json" --build <url-or-file> --out "$RUN/match" --name R01 [--colors]
//                        [--font "<reference family>=<build family>"]...
//
// --font (repeatable) declares a free stand-in for a licensed face the build cannot use, for example
// --font "GT America Extended Regular=Archivo" --font "futura-pt=Jost". Names match ignoring case, spaces, hyphens and
// underscores. A declared pair passes that role's family check, shown as "stand-in declared", and is listed under
// `substitutions` in the JSON and the page, so it is never read as an exact match. Other families compare exactly.
//
// Writes <out>/<name>.compare.json and <out>/<name>.compare.html (the two first screens side by side at each width
// and every check). The build is measured down the same engine ladder as inspect-ref.mjs; when either side was
// measured without a live session (cli or static engine), the checks that need a render are skipped and listed
// under `skipped`, and the score counts only the checks that ran.
// Exit 0 at or above the match threshold (80), 1 below it or for bad usage, 2 when the build cannot be measured at all.
import { existsSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { inspectPage, readInspection } from "./lib/inspect.mjs";
import { compareInspections, parseFontMap, MATCH_THRESHOLD } from "./lib/fidelity.mjs";
import { describeLadder } from "./lib/engines.mjs";
import { installGuard } from "./lib/cleanup.mjs";
import { safeName, toTarget, inside, ensureDir, writeOut, copyOut, escapeHtml as esc } from "./lib/safety.mjs";

installGuard({ code: 1 });
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const refFile = opt("ref"), build = opt("build"), out = opt("out"), name = opt("name");
if (!refFile || !build || !out || !name) {
  console.error("usage: compare-ref.mjs --ref <name.inspect.json> --build <url-or-file> --out <dir> --name <id> [--colors] [--font \"<reference family>=<build family>\"]...");
  process.exit(1);
}
let fonts;
try { fonts = parseFontMap(args.flatMap((a, i) => (a === "--font" ? [args[i + 1] ?? ""] : []))); } catch (e) { console.error(e.message); process.exit(1); }
try { safeName(name); toTarget(build); } catch (e) { console.error(e.message); process.exit(1); }

try {
  ensureDir(out);
  const ref = readInspection(refFile);
  if (ref.blocked) throw new Error(`${refFile} was blocked (${ref.blocked}); there is nothing to compare against`);
  const widths = Object.keys(ref.widths).map(Number).filter(Boolean);
  const built = await inspectPage({ url: build, out, name: `${name}-build`, widths, scrollSteps: 5 });
  writeOut(inside(out, `${name}-build.inspect.json`), JSON.stringify(built, null, 2));
  console.log(`build ${describeLadder(built.engine, built.fallbacks)}`);
  if (built.blocked) throw new Error(`the build was blocked: ${built.blocked}`);
  const result = compareInspections(ref, built, { colors: args.includes("--colors"), fonts });
  const skippedAll = [...new Set(Object.values(result.widths).flatMap((w) => w.skipped.map((s) => s.what)))];
  const report = {
    reference: refFile, build, compared_at: new Date().toISOString(), threshold: MATCH_THRESHOLD,
    fallbacks: built.fallbacks, limits: { reference: ref.limits ?? [], build: built.limits ?? [] },
    ...result,
  };
  writeOut(inside(out, `${name}.compare.json`), JSON.stringify(report, null, 2));

  const refDir = dirname(refFile);
  const panes = widths.map((w) => {
    const src = join(refDir, `${basename(refFile, ".inspect.json")}-${w}.png`), copy = `${name}-ref-${w}.png`, buildShot = `${name}-build-${w}.png`;
    const haveRef = existsSync(src) && Boolean(copyOut(src, inside(out, copy)));
    const haveBuild = existsSync(inside(out, buildShot));
    const fig = (have, file, label) => have ? `<figure><img src="${esc(file)}" alt="${esc(label)} at ${w}px"><figcaption>${esc(label)}</figcaption></figure>` : `<figure><div class="none">No render: measured without a browser</div><figcaption>${esc(label)}</figcaption></figure>`;
    const r = result.widths[w];
    const rows = (r?.checks || []).map((c) => `<tr class="${c.ok ? "ok" : "miss"}"><td>${esc(c.area)}</td><td>${esc(c.what)}</td><td>${esc(c.ref)}</td><td>${esc(c.build)}</td><td>${esc(c.tolerance)}</td><td>${c.substitution ? "stand-in" : c.ok ? "match" : "miss"}</td></tr>`).join("");
    const skippedRows = (r?.skipped || []).map((c) => `<tr class="skip"><td>${esc(c.area)}</td><td>${esc(c.what)}</td><td colspan="4">not run: ${esc(c.why)}</td></tr>`).join("");
    return `<section><h2>${w}px: ${r ? r.score : 0} of 100 (${r ? r.passed : 0} of ${r ? r.total : 0} checks)</h2>
<div class="pair">${fig(haveRef, copy, "Reference")}${fig(haveBuild, buildShot, "Build")}</div>
<table><thead><tr><th>Area</th><th>Check</th><th>Reference</th><th>Build</th><th>Tolerance</th><th></th></tr></thead><tbody>${rows}${skippedRows}</tbody></table></section>`;
  }).join("");
  const subs = result.substitutions.length ? `<p>Font stand-ins declared (not exact matches): ${result.substitutions.map((s) => `${esc(s.reference)} set as ${esc(s.build)}${s.applied ? ` (${esc(s.roles.join(", "))})` : " (not applied: no role used this pair)"}`).join("; ")}.</p>` : "";
  const engines = `<p>Reference measured with ${esc(ref.engine || "unknown")}, build with ${esc(built.engine)}.${skippedAll.length ? ` ${skippedAll.length} checks could not run without a live browser and are not scored.` : ""}</p>`;
  writeOut(inside(out, `${name}.compare.html`), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(name)}: match ${result.score}</title>
<style>body{margin:0;padding:32px;font:15px/1.5 system-ui,sans-serif;background:#f4f4f2;color:#18191b}h1{margin:0 0 4px}h2{margin:40px 0 12px;font-size:18px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:16px}figure{margin:0}img{width:100%;display:block;border:1px solid #ccc}.none{display:grid;place-items:center;aspect-ratio:16/10;border:1px dashed #999;color:#555}figcaption{font-size:13px;color:#555;margin-top:4px}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:14px}td,th{padding:6px 8px;border-bottom:1px solid #ddd;text-align:left}tr.miss td{background:#fdecea}tr.miss td:last-child{color:#a32012;font-weight:600}tr.skip td{color:#666;font-style:italic}</style></head>
<body><h1>Match score ${result.score} of 100</h1><p>Threshold ${MATCH_THRESHOLD}. Every miss either gets fixed or is listed under Deviations in match-spec.md with a reason.</p>${engines}${subs}${panes}</body></html>`);
  for (const [w, r] of Object.entries(result.widths)) {
    console.log(`${w}px: ${r.score}/100`);
    for (const c of r.checks.filter((x) => !x.ok)) console.log(`  miss ${c.area}: ${c.what}: reference ${c.ref}, build ${c.build} (${c.tolerance})`);
  }
  for (const s of result.substitutions) console.log(`stand-in: ${s.reference} = ${s.build}${s.applied ? ` (${s.roles.join(", ")})` : ": not applied, no role used this pair (check the spelling against the inspect JSON)"}`);
  if (skippedAll.length) console.log(`not scored (no live browser on one side): ${skippedAll.join(", ")}`);
  console.log(`match ${result.score}/100, threshold ${MATCH_THRESHOLD}. Wrote ${inside(out, `${name}.compare.html`)}`);
  process.exit(result.score >= MATCH_THRESHOLD ? 0 : 1);
} catch (e) {
  console.error(String(e.message || e));
  if (process.env.DRC_DEBUG) console.error(e.stack);
  process.exit(e.code === "DRC_NO_ENGINE" ? 2 : 1);
}
