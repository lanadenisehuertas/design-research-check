#!/usr/bin/env node
// Measure a reference page so it can be rebuilt to match: the type scale and roles, spacing, radii, grid, section
// outline, and its motion (an entrance filmstrip, a scroll filmstrip, running animations with their durations and
// easings, scroll-driven transform and opacity changes, declared transitions, and the scroll and animation libraries).
//
//   node inspect-ref.mjs --url <url-or-file> --out "$RUN/refs" --name R01 [--widths 1440,390] [--scroll-steps 5]
//                        [--ledger "$RUN/refs/shard-<PREFIX>.json"] [--timeout 180]
//
// With --ledger, a live site gets its ledger entry too (text_only until annotate-refs.mjs adds what you saw), so
// measured sites never need a hand-written ledger script. A blocked page is written as blocked.
//
// Writes <out>/<name>.inspect.json, <out>/<name>-<width>.png (the first screen once settled) and the filmstrip
// frames <name>-<width>-load-<n>.png and <name>-<width>-scroll-<n>.png.
// Engines, in order (lib/engines.mjs): Playwright, the system Chrome/Edge over DevTools, its headless command line,
// then a static read of the HTML and CSS with no browser. The JSON names the engine, each fallback and its reason,
// and what the engine could not measure (`limits`). DRC_ENGINE=playwright|cdp|cli|static forces one.
// Only http, https and file URLs or local paths are accepted. A page that answers with a login wall or a bot check is
// recorded as blocked (exit 3) and nothing is retried. Cookie and consent banners are hidden with CSS, never accepted
// (consentHidden in the JSON). The whole run has a time limit (--timeout, seconds, default 180): past it the browsers
// are closed and "timed out after N s at step: <step>" is printed. Exit 2 when even the static read is impossible or
// the time limit ran out; 1 for bad usage or a write error (a full disk is reported plainly).
import { join, dirname, resolve } from "node:path";
import { inspectPage } from "./lib/inspect.mjs";
import { describeLadder } from "./lib/engines.mjs";
import { installGuard } from "./lib/cleanup.mjs";
import { safeName, toTarget, inside, writeOut } from "./lib/safety.mjs";

installGuard({ code: 1 });
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const url = opt("url"), out = opt("out"), name = opt("name");
if (!url || !out || !name) {
  console.error("usage: inspect-ref.mjs --url <url-or-file> --out <dir> --name <id> [--widths 1440,390] [--scroll-steps 5] [--ledger <shard.json>] [--timeout 180]");
  process.exit(1);
}
try { safeName(name); toTarget(url); } catch (e) { console.error(e.message); process.exit(1); }
const widths = String(opt("widths", "1440,390")).split(",").map(Number).filter((w) => w >= 200 && w <= 4000);
if (!widths.length) { console.error("--widths needs numbers between 200 and 4000, such as 1440,390"); process.exit(1); }
const scrollSteps = Math.max(0, Math.min(20, Number(opt("scroll-steps", 5)) || 0));
const limit = Number(opt("timeout", 180));
if (!(limit >= 10)) { console.error("--timeout needs a number of seconds, 10 or more"); process.exit(1); }
let step = "starting";
// A page that holds the browser (a hung navigation, a script that never yields) must not hang the run: process.exit
// runs the exit sweep, which closes every browser and removes the temporary profiles.
const timer = setTimeout(() => {
  console.error(`timed out after ${limit} s at step: ${step}. Browsers closed; nothing more was measured. Try --widths 1440, --scroll-steps 2 or a longer --timeout.`);
  process.exit(2);
}, limit * 1000);
try {
  const r = await inspectPage({ url, out, name, widths, scrollSteps, onStep: (s) => { step = s; } });
  clearTimeout(timer);
  const file = inside(out, `${name}.inspect.json`);
  writeOut(file, JSON.stringify(r, null, 2));
  console.log(describeLadder(r.engine, r.fallbacks));
  const consent = Object.entries(r.widths || {}).filter(([, x]) => x.consentHidden).map(([w, x]) => `${x.consentHidden} at ${w}px`);
  if (consent.length) console.log(`consent banners hidden, not accepted: ${consent.join(", ")}`);
  const ledgerPath = opt("ledger");
  if (ledgerPath && /^https?:/i.test(url)) {
    const { existsSync, readFileSync } = await import("node:fs");
    // A new shard takes run_id and the evidence ceiling from its run (RUN/refs/shard-X.json or RUN/references.json),
    // as capture-refs.mjs does; without them annotate-refs.mjs and validate-ledger.mjs reject the shard.
    const read = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return {}; } };
    const runDir = [dirname(resolve(ledgerPath)), dirname(dirname(resolve(ledgerPath)))].find((d) => existsSync(join(d, "run.json")));
    const main = runDir ? read(join(runDir, "references.json")) : {}, run = runDir ? read(join(runDir, "run.json")) : {};
    const ledger = existsSync(ledgerPath) ? JSON.parse(readFileSync(ledgerPath, "utf8")) : { run_id: main.run_id ?? run.id ?? null, fixture: false, evidence_ceiling: main.evidence_ceiling ?? run.ceiling ?? "C", references: [] };
    ledger.references ||= [];
    const host = new URL(url).hostname.replace(/^www\./, "");
    // The widest first-screen shot is the one to look at and cite (object keys come out in ascending order: 390 first).
    const first = Object.keys(r.widths || {}).sort((a, b) => Number(b) - Number(a))[0];
    const entry = {
      id: name, platform: "other", source_url: url, original_url: url,
      title: String(r.widths?.[first]?.spec?.page?.title || host).slice(0, 120), creator: host,
      accessed_at: new Date().toISOString().slice(0, 10),
      access_status: r.blocked ? "blocked" : "ok", evidence_type: "text_only", origin: "discovered",
      relevance: "not assessed yet", limitations: r.blocked ? String(r.blocked) : `measured with inspect-ref.mjs (${r.engine}) at ${widths.join(", ")}px`,
      proposed_use: "none yet", avoid: "none yet", local_image: r.blocked || !first ? null : `refs/${name}-${first}.png`, image_url: null, elements: [], curated: false,
    };
    ledger.references = ledger.references.filter((e) => e.id !== name).concat(entry);
    writeOut(ledgerPath, JSON.stringify(ledger, null, 2) + "\n");
    console.log(`ledger: ${name} written to ${ledgerPath}; look at the frames, then annotate-refs.mjs adds what you saw`);
  }
  if (r.blocked) { console.error(`blocked: ${r.blocked}. Recorded as blocked${ledgerPath ? " in the ledger" : "; record it in the ledger"}; do not retry.`); process.exit(3); }
  for (const [w, x] of Object.entries(r.widths)) {
    const s = x.spec;
    const h1 = s.roles.h1 ? `${s.roles.h1.family} ${s.roles.h1.size}px/${s.roles.h1.weight}` : "no h1";
    const body = s.roles.body ? `${s.roles.body.family} ${s.roles.body.size}px` : "?";
    const libs = Object.entries(s.motion.libraries).filter(([, v]) => v).map(([k]) => k).join(", ") || "none";
    const driven = x.scrollAnimations.filter((a) => a.kind === "ScrollDriven").length;
    console.log(`${w}px (${x.engine}): h1 ${h1}; body ${body}; ${s.partial ? "sections not measured" : `${s.layout.sections.length} sections`}; radii ${s.shape.radii.map((v) => v.value).join("/") || "none"}; ` +
      `${s.motion.running.length} running and ${x.scrollAnimations.length} scroll-started animations${driven ? ` (${driven} script-driven)` : ""}; ${s.motion.transitions.length} transition styles; libraries: ${libs}`);
  }
  if (r.limits.length) console.log(`limits of the ${r.engine} engine: ${r.limits.join("; ")}`);
  console.log(`wrote ${file} (${r.engine})`);
} catch (e) {
  clearTimeout(timer);
  console.error(String(e.message || e));
  if (process.env.DRC_DEBUG) console.error(e.stack);
  process.exit(e.code === "DRC_NO_ENGINE" ? 2 : 1);
}
