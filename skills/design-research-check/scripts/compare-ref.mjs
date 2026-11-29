#!/usr/bin/env node
// Measure a build the same way as its reference and score how closely it matches: type sizes, weights, families,
// line height and letter spacing per role, the headline-to-body scale, radii, shadows, section count and padding,
// gaps, container width, content edge, grid, picture cover, transition durations and easings, entrance and
// scroll-triggered animation, and smooth scrolling. Colours only with --colors (a match usually keeps the user's
// own brand colours).
//
//   node compare-ref.mjs --ref "$RUN/refs/R01.inspect.json" --build <url-or-file> --out "$RUN/match" --name R01 [--colors]
//
// Writes <out>/<name>.compare.json and <out>/<name>.compare.html (the two first screens side by side at each width
// and every check). Exit 0 at or above the match threshold (80), 1 below it, 2 when no browser can be driven.
import { writeFileSync, mkdirSync, copyFileSync, existsSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { inspectPage, readInspection } from "./lib/inspect.mjs";
import { compareInspections, MATCH_THRESHOLD } from "./lib/fidelity.mjs";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const refFile = opt("ref"), build = opt("build"), out = opt("out"), name = opt("name");
if (!refFile || !build || !out || !name) {
  console.error("usage: compare-ref.mjs --ref <name.inspect.json> --build <url-or-file> --out <dir> --name <id> [--colors]");
  process.exit(1);
}
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

try {
  mkdirSync(out, { recursive: true });
  const ref = readInspection(refFile);
  const widths = Object.keys(ref.widths).map(Number);
  const built = await inspectPage({ url: build, out, name: `${name}-build`, widths, scrollSteps: 5 });
  writeFileSync(join(out, `${name}-build.inspect.json`), JSON.stringify(built, null, 2));
  const result = compareInspections(ref, built, { colors: args.includes("--colors") });
  const report = { reference: refFile, build, compared_at: new Date().toISOString(), threshold: MATCH_THRESHOLD, ...result };
  writeFileSync(join(out, `${name}.compare.json`), JSON.stringify(report, null, 2));

  const refDir = dirname(refFile);
  const panes = widths.map((w) => {
    const src = join(refDir, `${basename(refFile, ".inspect.json")}-${w}.png`), copy = `${name}-ref-${w}.png`;
    if (existsSync(src)) copyFileSync(src, join(out, copy));
    const r = result.widths[w];
    const rows = (r?.checks || []).map((c) => `<tr class="${c.ok ? "ok" : "miss"}"><td>${esc(c.area)}</td><td>${esc(c.what)}</td><td>${esc(c.ref)}</td><td>${esc(c.build)}</td><td>${esc(c.tolerance)}</td><td>${c.ok ? "match" : "miss"}</td></tr>`).join("");
    return `<section><h2>${w}px: ${r ? r.score : 0} of 100 (${r ? r.passed : 0} of ${r ? r.total : 0} checks)</h2>
<div class="pair"><figure><img src="${esc(copy)}" alt="Reference at ${w}px"><figcaption>Reference</figcaption></figure><figure><img src="${esc(`${name}-build-${w}.png`)}" alt="Build at ${w}px"><figcaption>Build</figcaption></figure></div>
<table><thead><tr><th>Area</th><th>Check</th><th>Reference</th><th>Build</th><th>Tolerance</th><th></th></tr></thead><tbody>${rows}</tbody></table></section>`;
  }).join("");
  writeFileSync(join(out, `${name}.compare.html`), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(name)}: match ${result.score}</title>
<style>body{margin:0;padding:32px;font:15px/1.5 system-ui,sans-serif;background:#f4f4f2;color:#18191b}h1{margin:0 0 4px}h2{margin:40px 0 12px;font-size:18px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:16px}figure{margin:0}img{width:100%;display:block;border:1px solid #ccc}figcaption{font-size:13px;color:#555;margin-top:4px}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:14px}td,th{padding:6px 8px;border-bottom:1px solid #ddd;text-align:left}tr.miss td{background:#fdecea}tr.miss td:last-child{color:#a32012;font-weight:600}</style></head>
<body><h1>Match score ${result.score} of 100</h1><p>Threshold ${MATCH_THRESHOLD}. Every miss either gets fixed or is listed under Deviations in match-spec.md with a reason.</p>${panes}</body></html>`);
  for (const [w, r] of Object.entries(result.widths)) {
    console.log(`${w}px: ${r.score}/100`);
    for (const c of r.checks.filter((x) => !x.ok)) console.log(`  miss ${c.area}: ${c.what}: reference ${c.ref}, build ${c.build} (${c.tolerance})`);
  }
  console.log(`match ${result.score}/100, threshold ${MATCH_THRESHOLD}. Wrote ${join(out, `${name}.compare.html`)}`);
  process.exit(result.score >= MATCH_THRESHOLD ? 0 : 1);
} catch (e) {
  console.error(String(e.message || e));
  process.exit(/no Chrome|Playwright or Node 22|DevTools port|no page target/.test(String(e.message)) ? 2 : 1);
}
