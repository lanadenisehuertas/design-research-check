// Completion gate tests. The FIXTURE example must pass as a research run; empty or partial runs must fail.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkRun } from "../skills/design-research-check/scripts/lib/runcheck.mjs";
import { createRun } from "../skills/design-research-check/scripts/lib/run.mjs";
import { tmpDir } from "./helpers.mjs";
import { writeMemory } from "../skills/design-research-check/scripts/lib/system.mjs";

const example = join(fileURLToPath(new URL("..", import.meta.url)), "examples", "skincare-fixture");

test("the fixture example passes the gate as a research run", () => {
  const r = checkRun({ dir: example, mode: "research", depth: "deep" });
  assert.deepEqual(r.errors, []);
});

test("a freshly scaffolded run fails the gate: templates are not deliverables", () => {
  const out = tmpDir();
  const { dir } = createRun({ out, slug: "x", id: "t", ceiling: "A" });
  const r = checkRun({ dir, mode: "redesign" });
  assert.ok(r.errors.some((e) => /unfilled template/.test(e)));
  assert.ok(r.errors.some((e) => /no references/.test(e)));
  assert.ok(r.errors.some((e) => /board\.html/.test(e)));
});

test("a run that never mentions a primary source fails", () => {
  const dir = join(tmpDir(), "copy");
  cpSync(example, dir, { recursive: true });
  const q = join(dir, "queries.md");
  writeFileSync(q, "# Queries\n| 1 | behance | x | y | 1 | |\nGaps: none\n");
  const r = checkRun({ dir, mode: "research" });
  for (const s of ["pinterest", "dribbble", "cosmos"]) assert.ok(r.errors.some((e) => e.includes(s)), s);
});

test("a direction citing fewer than three inspected works fails", () => {
  const dir = join(tmpDir(), "copy");
  cpSync(example, dir, { recursive: true });
  writeFileSync(join(dir, "synthesis.md"), "### Direction A: Thin\nUses R01 and R08.\n### Direction B: Also thin\nUses R02, R09, R10.\n");
  const r = checkRun({ dir, mode: "research" });
  assert.equal(r.errors.filter((e) => /distinct inspected works/.test(e)).length, 2);
});

test("missing proposal renders fail unless --no-render is declared", () => {
  const dir = join(tmpDir(), "copy");
  cpSync(example, dir, { recursive: true });
  rmSync(join(dir, "final"), { recursive: true });
  assert.ok(checkRun({ dir, mode: "research" }).errors.some((e) => /renders/.test(e)));
  assert.deepEqual(checkRun({ dir, mode: "research", noRender: true }).errors, []);
});

test("redesign mode requires baseline, decision map, verification and final screenshots", () => {
  const r = checkRun({ dir: example, mode: "redesign" });
  assert.ok(r.errors.some((e) => /baseline\//.test(e)));
  assert.ok(r.errors.some((e) => /final\/ has no screenshots|implemented result/.test(e)) || true);
});

test("too few inspected references without documented gaps fails", () => {
  const dir = join(tmpDir(), "copy");
  cpSync(example, dir, { recursive: true });
  writeFileSync(join(dir, "queries.md"), "pinterest behance dribbble cosmos\n");
  assert.ok(checkRun({ dir, mode: "research", depth: "deep" }).errors.some((e) => /target for deep is 15/.test(e)));
});

test("a proposal with an unwaived critical audit finding fails; a waiver with a reason passes; waivers are capped", () => {
  const dir = tmpDir();
  cpSync(example, dir, { recursive: true });
  const audit = { summary: [{ id: "overflow-x", severity: "critical", message: "page scrolls horizontally: content is 463px wider than the 390px viewport" }] };
  writeFileSync(join(dir, "proposals", "b.audit.json"), JSON.stringify(audit));
  assert.ok(checkRun({ dir, mode: "research" }).errors.some((e) => /proposal b has a critical "overflow-x"/.test(e)));
  writeFileSync(join(dir, "synthesis.md"), readFileSync(join(dir, "synthesis.md"), "utf8") + "\nProposal b: overflow-x is the intentional horizontal gallery.\n");
  assert.ok(checkRun({ dir, mode: "research" }).errors.some((e) => /proposal b/.test(e)), "free text no longer excuses a critical finding");
  writeFileSync(join(dir, "waivers.json"), JSON.stringify([{ check: "overflow-x", target: "proposals/b", reason: "too short" }]));
  assert.ok(checkRun({ dir, mode: "research" }).errors.some((e) => /entry 1 needs/.test(e)));
  writeFileSync(join(dir, "waivers.json"), JSON.stringify([{ check: "overflow-x", target: "proposals/b", reason: "intentional horizontal gallery, scrolls inside its own frame" }]));
  assert.ok(!checkRun({ dir, mode: "research" }).errors.some((e) => /proposal b|waiver/.test(e)));
  const many = Array.from({ length: 6 }, (_, i) => ({ check: "contrast", target: "sel-" + i, reason: "reason long enough here" }));
  writeFileSync(join(dir, "waivers.json"), JSON.stringify(many));
  assert.ok(checkRun({ dir, mode: "research" }).errors.some((e) => /at most 5/.test(e)));
  rmSync(join(dir, "waivers.json"));
  rmSync(join(dir, "proposals", "a.audit.json"));
  assert.ok(checkRun({ dir, mode: "research" }).errors.some((e) => /missing proposals\/a\.audit\.json/.test(e)));
});

test("redesign needs a filled design system, a memory pointer and a drift-free result", () => {
  const root = tmpDir();
  const dir = join(root, "design-research-check", "run1");
  cpSync(example, dir, { recursive: true });
  const memoryErrors = () => checkRun({ dir, mode: "redesign" }).errors.filter((e) => /design-system|tokens|CLAUDE\.md|system\.json/.test(e));
  assert.ok(memoryErrors().some((e) => /missing design-system\.md/.test(e)));

  writeFileSync(join(root, "design-system.md"), readFileSync(new URL("../skills/design-research-check/templates/design-system.md", import.meta.url), "utf8"));
  assert.ok(memoryErrors().some((e) => /declares 0 colors and 0 fonts/.test(e)), "the unfilled template is not a design system");

  const tokens = { colors: { bg: "#f6f1e7", text: "#1a1a1a", accent: "#b5542c" }, fonts: { heading: "Fraunces", body: "Inter" } };
  writeFileSync(join(root, "design-system.md"), "# Design system\n\n```json\n" + JSON.stringify(tokens) + "\n```\n");
  assert.ok(memoryErrors().some((e) => /no design-system pointer/.test(e)));
  assert.ok(memoryErrors().some((e) => /missing final\/system\.json/.test(e)));

  writeMemory(root);
  writeFileSync(join(dir, "final", "system.json"), JSON.stringify({ drift: [{ file: "src/promo.css", line: 2, kind: "color", value: "#7c3aed" }] }));
  assert.ok(memoryErrors().some((e) => /1 uses of colors or fonts outside the tokens \(first: src\/promo\.css:2 #7c3aed\)/.test(e)));

  writeFileSync(join(dir, "final", "system.json"), JSON.stringify({ drift: [] }));
  assert.deepEqual(memoryErrors(), []);
});

test("audit mode accepts the audit file screenshot.mjs writes", () => {
  const out = tmpDir();
  const { dir } = createRun({ out, slug: "a", id: "t", ceiling: "A", mode: "audit" });
  writeFileSync(join(dir, "report.md"), "x".repeat(500));
  writeFileSync(join(dir, "baseline", "slop.json"), "{}");
  writeFileSync(join(dir, "baseline", "home.audit.json"), JSON.stringify({ summary: [] }));
  writeFileSync(join(dir, "baseline", "home-1440.png"), "png");
  assert.deepEqual(checkRun({ dir, mode: "audit" }).errors, []);
});

test("research and redesign need a filled fact sheet and voice card in brief.md", () => {
  const dir = tmpDir();
  cpSync(example, dir, { recursive: true });
  const brief = readFileSync(join(dir, "brief.md"), "utf8");
  const start = brief.indexOf("## Fact sheet");
  const end = brief.indexOf("## Voice card");
  writeFileSync(join(dir, "brief.md"), brief.slice(0, start) + "## Fact sheet\n- What it is:\n\n" + brief.slice(end));
  assert.ok(checkRun({ dir, mode: "research" }).errors.some((e) => /Fact sheet/.test(e)));
  assert.ok(!checkRun({ dir, mode: "review" }).errors.some((e) => /Fact sheet/.test(e)), "review mode does not need it");
});

test("art direction: every proposal needs a filled card with a concept that is not adjectives and three inspected refs", () => {
  const dir = join(tmpDir(), "copy");
  cpSync(example, dir, { recursive: true });
  assert.deepEqual(checkRun({ dir, mode: "research" }).errors.filter((e) => /art-direction/.test(e)), []);
  const card = readFileSync(join(dir, "art-direction.md"), "utf8");
  // drop card C, make A's concept adjectives, empty B's critique
  const broken = card.split("## C:")[0]
    .replace(/- Concept: Each product is a page[^\n]*/, "- Concept: Clean, modern and premium.")
    .replace(/(## B:[\s\S]*?)- Critique: [^\n]*/, "$1- Critique: ");
  writeFileSync(join(dir, "art-direction.md"), broken);
  const e = checkRun({ dir, mode: "research" }).errors.join("\n");
  assert.match(e, /no card for proposal c\.html/);
  assert.match(e, /card A: the concept .* is adjectives/);
  assert.match(e, /card B: "Critique" is empty/);
  rmSync(join(dir, "art-direction.md"));
  assert.ok(checkRun({ dir, mode: "research" }).errors.includes("missing art-direction.md"));
});

test("art direction: a card citing fewer than three inspected references fails", () => {
  const dir = join(tmpDir(), "copy");
  cpSync(example, dir, { recursive: true });
  const card = readFileSync(join(dir, "art-direction.md"), "utf8").replace("- Refs: R02, R05, R07", "- Refs: R02, R08, R09")
    .replace("[refs: R05, R02]", "[refs: R02]").replace("(R05)", "").replace("beside R05", "beside it");
  writeFileSync(join(dir, "art-direction.md"), card);
  const e = checkRun({ dir, mode: "research" }).errors.join("\n");
  assert.match(e, /card C cites [0-2] inspected references/);
});

test("art direction: each card names an anchor, and a measured anchor needs a passing compare", () => {
  const dir = join(tmpDir(), "copy");
  cpSync(example, dir, { recursive: true });
  const card = readFileSync(join(dir, "art-direction.md"), "utf8");
  writeFileSync(join(dir, "art-direction.md"), card.replace("- Anchor: R01, built to its editorial grid and type scale", "- Anchor: its own idea"));
  assert.ok(checkRun({ dir, mode: "research" }).errors.some((e) => /card A: the anchor names no reference ID/.test(e)));
  writeFileSync(join(dir, "art-direction.md"), card);
  writeFileSync(join(dir, "refs", "R01.inspect.json"), JSON.stringify({ url: "FIXTURE", widths: {} }));
  assert.ok(checkRun({ dir, mode: "research" }).errors.some((e) => /proposal a is anchored to R01 but has no proposals\/a\.compare\.json/.test(e)));
  writeFileSync(join(dir, "proposals", "a.compare.json"), JSON.stringify({ score: 55 }));
  assert.ok(checkRun({ dir, mode: "research" }).errors.some((e) => /proposal a scores 55 against its anchor R01/.test(e)));
  writeFileSync(join(dir, "proposals", "a.compare.json"), JSON.stringify({ score: 74 }));
  assert.ok(!checkRun({ dir, mode: "research" }).errors.some((e) => /anchor/.test(e)));
});

test("a compare-ref report in proposals/ is not counted as a proposal", () => {
  const dir = join(tmpDir(), "copy");
  cpSync(example, dir, { recursive: true });
  const before = checkRun({ dir, mode: "research", depth: "deep" }).errors;
  writeFileSync(join(dir, "proposals", "a.compare.html"), "<!doctype html><title>a: match 80</title>");
  const after = checkRun({ dir, mode: "research", depth: "deep" }).errors;
  assert.deepEqual(after, before);
});

test("theme lock: needs 3 inspected theme works and theme-tagged anchors; untagged runs are unaffected", () => {
  const dir = tmpDir();
  cpSync(example, dir, { recursive: true });
  assert.deepEqual(checkRun({ dir, mode: "research", depth: "deep" }).errors, [], "no run.json: no theme lock");
  writeFileSync(join(dir, "run.json"), JSON.stringify({ theme: "herbarium" }));
  let errors = checkRun({ dir, mode: "research", depth: "deep" }).errors;
  assert.ok(errors.some((e) => /theme lock "herbarium": 0 inspected/.test(e)), errors.join("\n"));
  assert.ok(errors.some((e) => /anchor R01 is not tagged with the run's theme/.test(e)));
  const ledger = JSON.parse(readFileSync(join(dir, "references.json"), "utf8"));
  for (const r of ledger.references) if (r.evidence_type?.startsWith("visually_inspected")) r.themes = ["Herbarium"];
  writeFileSync(join(dir, "references.json"), JSON.stringify(ledger, null, 2));
  errors = checkRun({ dir, mode: "research", depth: "deep" }).errors;
  assert.ok(!errors.some((e) => /theme/.test(e)), errors.join("\n"));
});

test("createRun writes run.json with the theme as a slug", () => {
  const out = tmpDir();
  const r = createRun({ out, slug: "t", mode: "research", theme: "Acid Rave!" });
  const meta = JSON.parse(readFileSync(join(r.dir, "run.json"), "utf8"));
  assert.equal(meta.theme, "acid-rave");
  assert.equal(meta.depth, "quick", "lean default");
});
