// Model and effort routing: visual jobs never drop below Opus 5.5 high, and the agent files match the table.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { ROUTES, MODELS, EFFORTS, meetsVisualFloor, rank } from "../skills/design-research-check/scripts/lib/models.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SKILL = join(ROOT, "skills", "design-research-check");
const front = (f) => Object.fromEntries(readFileSync(join(ROOT, "agents", f), "utf8").split(/\r?\n---/)[0].split(/\r?\n/).slice(1).map((l) => l.split(/:\s(.*)/s).slice(0, 2)));

test("every route uses a known model and effort; visual routes meet the Opus-high floor, others are not visual", () => {
  for (const [job, r] of Object.entries(ROUTES)) {
    if (r.model === null) { assert.equal(r.effort, null, job); continue; }
    assert.ok(MODELS.includes(r.model) && EFFORTS.includes(r.effort), job);
    if (r.visual) assert.ok(meetsVisualFloor(r), `${job}: visual work needs Opus high or higher, got ${r.model} ${r.effort}`);
  }
  for (const job of ["look", "design", "signature", "implement"]) assert.ok(ROUTES[job].visual, job);
  for (const job of ["scout", "queries", "facts", "mechanical"]) assert.ok(!ROUTES[job].visual, job);
  assert.ok(rank(EFFORTS, ROUTES.signature.effort) > rank(EFFORTS, ROUTES.design.effort), "the signature moment gets more effort");
});

test("agent files exist for every routed agent and carry the table's model; visual agents meet the floor", () => {
  const files = readdirSync(join(ROOT, "agents")).filter((f) => f.endsWith(".md"));
  const named = new Set(Object.values(ROUTES).map((r) => r.agent).filter(Boolean));
  assert.deepEqual(new Set(files.map((f) => f.replace(/\.md$/, ""))), named);
  for (const [job, r] of Object.entries(ROUTES)) {
    if (!r.agent) continue;
    const fm = front(`${r.agent}.md`);
    assert.equal(fm.name, r.agent);
    assert.equal(fm.model, r.model, `${r.agent} model`);
    assert.ok(rank(EFFORTS, fm.effort) >= 0 && rank(EFFORTS, fm.effort) <= rank(EFFORTS, r.effort), `${r.agent} effort ${fm.effort} vs ${r.effort} (${job})`);
    if (r.visual) assert.ok(meetsVisualFloor({ model: fm.model, effort: fm.effort }), `${r.agent} must meet the visual floor`);
  }
});

test("scouts cannot be sent to look: the brief stops after capture and the agent refuses visual jobs", () => {
  const brief = readFileSync(join(SKILL, "references", "fanout.md"), "utf8");
  assert.doesNotMatch(brief, /open each sheet|contact-sheet\.mjs \[RUN\]/);
  assert.match(brief, /Do not open or describe any image/);
  const scout = readFileSync(join(ROOT, "agents", "drc-scout.md"), "utf8");
  assert.match(scout, /Never open or describe an image/);
});

test("route.mjs prints a job, the whole table, JSON, and rejects an unknown job", () => {
  const run = (...a) => spawnSync(process.execPath, [join(SKILL, "scripts", "route.mjs"), ...a], { encoding: "utf8" });
  assert.match(run("look").stdout, /model opus, effort high \(visual/);
  assert.equal(run().stdout.trim().split("\n").length, Object.keys(ROUTES).length);
  assert.equal(JSON.parse(run("signature", "--json").stdout).signature.effort, "xhigh");
  assert.equal(run("nope").status, 2);
});

test("SKILL.md and the standalone prompt state the visual rule", () => {
  assert.match(readFileSync(join(SKILL, "SKILL.md"), "utf8"), /Opus 5\.5 at high effort or higher, never lower/);
  assert.match(readFileSync(join(SKILL, "references", "models.md"), "utf8"), /Never Sonnet, never Haiku/);
});
