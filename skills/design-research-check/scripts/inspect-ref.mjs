#!/usr/bin/env node
// Measure a reference page so it can be rebuilt to match: the type scale and roles, spacing, radii, grid, section
// outline, and its motion (an entrance filmstrip, a scroll filmstrip, running animations with their durations and
// easings, scroll-driven transform and opacity changes, declared transitions, and the scroll and animation libraries).
//
//   node inspect-ref.mjs --url <url-or-file> --out "$RUN/refs" --name R01 [--widths 1440,390] [--scroll-steps 5]
//
// Writes <out>/<name>.inspect.json, <out>/<name>-<width>.png (the first screen once settled) and the filmstrip
// frames <name>-<width>-load-<n>.png and <name>-<width>-scroll-<n>.png.
// Engines, in order (lib/engines.mjs): Playwright, the system Chrome/Edge over DevTools, its headless command line,
// then a static read of the HTML and CSS with no browser. The JSON names the engine, each fallback and its reason,
// and what the engine could not measure (`limits`). DRC_ENGINE=playwright|cdp|cli|static forces one.
// Only http, https and file URLs or local paths are accepted. A page that answers with a login wall or a bot check is
// recorded as blocked (exit 3) and nothing is retried. Exit 2 only when even the static read is impossible; 1 for
// bad usage or a write error (a full disk is reported plainly).
import { join } from "node:path";
import { inspectPage } from "./lib/inspect.mjs";
import { describeLadder } from "./lib/engines.mjs";
import { installGuard } from "./lib/cleanup.mjs";
import { safeName, toTarget, inside, writeOut } from "./lib/safety.mjs";

installGuard({ code: 1 });
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const url = opt("url"), out = opt("out"), name = opt("name");
if (!url || !out || !name) {
  console.error("usage: inspect-ref.mjs --url <url-or-file> --out <dir> --name <id> [--widths 1440,390] [--scroll-steps 5]");
  process.exit(1);
}
try { safeName(name); toTarget(url); } catch (e) { console.error(e.message); process.exit(1); }
const widths = String(opt("widths", "1440,390")).split(",").map(Number).filter((w) => w >= 200 && w <= 4000);
if (!widths.length) { console.error("--widths needs numbers between 200 and 4000, such as 1440,390"); process.exit(1); }
const scrollSteps = Math.max(0, Math.min(20, Number(opt("scroll-steps", 5)) || 0));
try {
  const r = await inspectPage({ url, out, name, widths, scrollSteps });
  const file = inside(out, `${name}.inspect.json`);
  writeOut(file, JSON.stringify(r, null, 2));
  console.log(describeLadder(r.engine, r.fallbacks));
  if (r.blocked) { console.error(`blocked: ${r.blocked}. Record it as blocked in the ledger; do not retry.`); process.exit(3); }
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
  console.error(String(e.message || e));
  if (process.env.DRC_DEBUG) console.error(e.stack);
  process.exit(e.code === "DRC_NO_ENGINE" ? 2 : 1);
}
