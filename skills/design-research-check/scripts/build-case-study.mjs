#!/usr/bin/env node
// Usage: node build-case-study.mjs <run-dir>
// Writes <run-dir>/case-study.html: the run presented as a portfolio case study. Cover with the chosen concept; then
// the brief and the problems (brief.md, baseline.md), the research wall (inspected references from the ledger), the
// directions with their renders and critique lines (art-direction.md, proposals/), the system as type and colour
// specimens (design-system.md tokens), before and after (baseline/ and final/ at 1440), and the decision map.
// A chapter whose files are missing is left out; nothing is invented. Open it in a browser and hand it to the user
// beside compare.html. Presentation rules: references/critique.md.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { renderCaseStudy } from "./lib/casestudy.mjs";
import { writeOut } from "./lib/safety.mjs";

const run = process.argv[2];
if (!run || !existsSync(run)) {
  console.error("usage: build-case-study.mjs <run-dir>");
  process.exit(2);
}
const out = join(run, "case-study.html");
writeOut(out, renderCaseStudy(run));
console.log(`wrote ${out}`);
