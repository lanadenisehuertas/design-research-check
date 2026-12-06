// Create a run folder from templates. Never overwrites an existing run.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { initBudget } from "./budget.mjs";

const TEMPLATES = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "templates");
const RUN_FILES = ["brief.md", "baseline.md", "queries.md", "synthesis.md", "design-spec.md", "art-direction.md", "decision-map.md", "verification.md", "references.json"];
const SUBDIRS = ["baseline", "refs", "proposals", "final"];

export function runId({ slug, now = new Date() }) {
  const p = (n) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}`;
  const safe = String(slug ?? "run").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "run";
  return `${stamp}-${safe}`;
}

export function createRun({ out, slug, id, ceiling = "C", mode = "redesign", depth = "quick", theme = null }) {
  const rid = id ?? runId({ slug });
  const dir = join(out, "design-research-check", rid);
  if (existsSync(dir)) throw new Error(`run already exists, refusing to overwrite: ${dir}`);
  mkdirSync(dir, { recursive: true });
  const subdirs = mode === "match" ? [...SUBDIRS, "match"] : SUBDIRS;
  const files = mode === "match" ? [...RUN_FILES, "match-spec.md"] : RUN_FILES; // a match run also plans element by element
  for (const sub of subdirs) mkdirSync(join(dir, sub));
  const vars = { run_id: rid, ceiling, mode, depth };
  for (const f of files) {
    const body = readFileSync(join(TEMPLATES, f), "utf8").replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? `{{${k}}}`);
    writeFileSync(join(dir, f), body);
  }
  // run.json: what the gates read (theme lock). Theme is a slug such as "acid-rave" or "swiss".
  const slugTheme = theme ? String(theme).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") : null;
  writeFileSync(join(dir, "run.json"), JSON.stringify({ id: rid, mode, depth, ceiling, theme: slugTheme }, null, 2) + "\n");
  // budget.json: the usage meter the hook fills (references/lean.md, "Budget meter").
  const budget = initBudget(dir, depth);
  return { dir, id: rid, theme: slugTheme, budget: { cap: budget.cap }, files: [...files, ...readdirSync(dir).filter((x) => subdirs.includes(x))] };
}
