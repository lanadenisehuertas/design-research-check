#!/usr/bin/env node
// Measure a reference page so it can be rebuilt to match: the type scale and roles, spacing, radii, grid, section
// outline, and its motion (an entrance filmstrip, a scroll filmstrip, running animations with their durations and
// easings, declared transitions, and the scroll and animation libraries it uses).
//
//   node inspect-ref.mjs --url <url-or-file> --out "$RUN/refs" --name R01 [--widths 1440,390] [--scroll-steps 5]
//
// Writes <out>/<name>.inspect.json, <out>/<name>-<width>.png (the first screen once settled) and the filmstrip
// frames <name>-<width>-load-<n>.png and <name>-<width>-scroll-<n>.png. A page that answers with a login wall or a
// bot check is recorded as blocked (exit 3) and nothing is retried. Exit 2 when no browser can be driven.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { inspectPage } from "./lib/inspect.mjs";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const url = opt("url"), out = opt("out"), name = opt("name");
if (!url || !out || !name) {
  console.error("usage: inspect-ref.mjs --url <url-or-file> --out <dir> --name <id> [--widths 1440,390] [--scroll-steps 5]");
  process.exit(1);
}
const widths = String(opt("widths", "1440,390")).split(",").map(Number).filter(Boolean);
try {
  const r = await inspectPage({ url, out, name, widths, scrollSteps: Number(opt("scroll-steps", 5)) });
  const file = join(out, `${name}.inspect.json`);
  writeFileSync(file, JSON.stringify(r, null, 2));
  if (r.blocked) { console.error(`blocked: ${r.blocked}. Record it as blocked in the ledger; do not retry.`); process.exit(3); }
  for (const [w, x] of Object.entries(r.widths)) {
    const s = x.spec;
    const h1 = s.roles.h1 ? `${s.roles.h1.family} ${s.roles.h1.size}px/${s.roles.h1.weight}` : "no h1";
    const body = s.roles.body ? `${s.roles.body.family} ${s.roles.body.size}px` : "?";
    const libs = Object.entries(s.motion.libraries).filter(([, v]) => v).map(([k]) => k).join(", ") || "none";
    console.log(`${w}px: h1 ${h1}; body ${body}; ${s.layout.sections.length} sections; radii ${s.shape.radii.map((x) => x.value).join("/") || "none"}; ` +
      `${s.motion.running.length} running and ${x.scrollAnimations.length} scroll-started animations; ${s.motion.transitions.length} transition styles; libraries: ${libs}`);
  }
  console.log(`wrote ${file} (${r.engine})`);
} catch (e) {
  console.error(String(e.message || e));
  process.exit(/no Chrome|Playwright or Node 22|DevTools port|no page target/.test(String(e.message)) ? 2 : 1);
}
