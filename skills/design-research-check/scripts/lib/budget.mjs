// Usage meter for one run. A run has a cap in estimated tokens (budget.json in the run folder). The hook
// (scripts/meter-hook.mjs) adds the cost of every tool call; at 70 / 90 / 100 % it tells the model to narrow,
// wrap up and stop, and at 100 % it denies the expensive tools (subagents, web, images). Estimates, not billing:
// bytes / 4 for text, a flat cost per image, output weighted 5x, a flat cost per subagent.
import { closeSync, existsSync, openSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Cap per depth, in estimated tokens. Override with DRC_BUDGET_TOKENS or `budget.mjs <RUN> cap <n>`. */
export const CAPS = { quick: 150_000, standard: 350_000, deep: 900_000 };
export const COST = { image: 1600, agent: 20_000, outputWeight: 5, textDivisor: 4 };
export const LEVELS = [
  { at: 0.7, id: "narrow", say: "narrow: finish research now, go to proposals; no new sources, no more single-image looks" },
  { at: 0.9, id: "wrap", say: "wrap up: build the pick, run the gate once, write the final response; no new research, no new proposals" },
  { at: 1.0, id: "stop", say: "STOP: budget spent. No more research, looks, web fetches or subagents. Present what exists, say the budget ended the run, and say that `--depth standard` or `deep` buys more" },
];
/** A run counts as live for this long after its last metered call. */
export const LIVE_HOURS = 3;

const file = (dir) => join(dir, "budget.json");

export function initBudget(dir, depth = "quick") {
  const env = Number(process.env.DRC_BUDGET_TOKENS);
  const cap = env > 0 ? env : CAPS[depth] ?? CAPS.deep;
  const b = { depth, cap, total: 0, spent: { read: 0, write: 0, look: 0, agent: 0 }, calls: 0, warned: [], done: false, startedAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  writeFileSync(file(dir), JSON.stringify(b, null, 2) + "\n");
  return b;
}

export function readBudget(dir) {
  try { return JSON.parse(readFileSync(file(dir), "utf8")); } catch { return null; }
}

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** Write beside budget.json, then rename over it, so a reader never sees half a file. */
function saveBudget(dir, b) {
  b.updatedAt = new Date().toISOString();
  const text = JSON.stringify(b, null, 2) + "\n";
  const tmp = `${file(dir)}.${process.pid}.tmp`;
  writeFileSync(tmp, text);
  for (let i = 0; ; i++) {
    try { return renameSync(tmp, file(dir)); } catch (e) {
      // Windows refuses the rename while another process has the file open.
      if (i < 40) { sleep(10); continue; }
      try { unlinkSync(tmp); } catch { /* already gone */ }
      throw e;
    }
  }
}

/**
 * Change budget.json under a lock. The meter runs in the background, so several can finish at once; without the
 * lock one overwrites another's cost, or a run's done mark. A lock older than 5 s was left by a killed process.
 */
export function updateBudget(dir, change) {
  const lock = file(dir) + ".lock";
  const until = Date.now() + 10_000;
  for (;;) {
    try { closeSync(openSync(lock, "wx")); break; } catch (e) {
      if (!["EEXIST", "EPERM", "EACCES", "EBUSY"].includes(e.code) || Date.now() > until) throw e;
      try { if (Date.now() - statSync(lock).mtimeMs > 5000) unlinkSync(lock); } catch { /* released meanwhile */ }
      sleep(10);
    }
  }
  try {
    const b = readBudget(dir);
    if (!b) return null;
    change(b);
    saveBudget(dir, b);
    return b;
  } finally {
    try { unlinkSync(lock); } catch { /* already gone */ }
  }
}

export const setDone = (dir, done = true) => updateBudget(dir, (b) => { b.done = done; });
export const setCap = (dir, cap) => updateBudget(dir, (b) => { b.cap = cap; b.warned = []; });

export const percent = (b) => (b.cap > 0 ? b.total / b.cap : 0);

/** The run folder this session is working in: newest unfinished budget.json under <root>/design-research-check/. */
export function findLiveRun(root) {
  const base = join(root, "design-research-check");
  let best = null;
  try {
    for (const e of readdirSync(base)) {
      const dir = join(base, e);
      const f = file(dir);
      if (!existsSync(f)) continue;
      const m = statSync(f).mtimeMs;
      if (!best || m > best.m) best = { dir, m };
    }
  } catch { return null; }
  if (!best || Date.now() - best.m > LIVE_HOURS * 3600_000) return null;
  const b = readBudget(best.dir);
  return b && !b.done ? { dir: best.dir, budget: b } : null;
}

const textTokens = (s) => Math.ceil(String(s ?? "").length / COST.textDivisor);

/** Tokens a value costs when it enters the context: text by length, images flat, long base64 ignored. */
export function sizeOf(v, depth = 0) {
  if (v == null || depth > 6) return { text: 0, images: 0 };
  if (typeof v === "string") return /^[A-Za-z0-9+/=]{4000,}$/.test(v) ? { text: 0, images: 0 } : { text: textTokens(v), images: 0 };
  if (Array.isArray(v)) return v.reduce((a, x) => { const s = sizeOf(x, depth + 1); return { text: a.text + s.text, images: a.images + s.images }; }, { text: 0, images: 0 });
  if (typeof v === "object") {
    if (v.type === "image" || (v.file && v.file.type === "image")) return { text: 0, images: 1 };
    return Object.values(v).reduce((a, x) => { const s = sizeOf(x, depth + 1); return { text: a.text + s.text, images: a.images + s.images }; }, { text: 0, images: 0 });
  }
  return { text: 0, images: 0 };
}

const IMAGE_FILE = /\.(png|jpe?g|webp|gif|avif)$/i;

/** Cost of one finished tool call, split by kind. */
export function costOf({ tool_name: tool = "", tool_input: input = {}, tool_response: resp }) {
  const out = sizeOf(input);
  let read = 0, look = 0, agent = 0;
  const r = sizeOf(resp);
  read += r.text;
  look += r.images * COST.image;
  if (tool === "Read" && IMAGE_FILE.test(String(input.file_path ?? "")) && !r.images) look += COST.image;
  if (tool === "Agent" || tool === "Task") agent += COST.agent;
  const write = out.text * COST.outputWeight;
  return { read, write, look, agent };
}

/** Add a cost to the run and return the warning levels newly crossed. */
export function spend(dir, cost) {
  let crossed = [];
  const budget = updateBudget(dir, (b) => {
    for (const k of ["read", "write", "look", "agent"]) b.spent[k] += Math.round(cost[k] ?? 0);
    b.total = b.spent.read + b.spent.write + b.spent.look + b.spent.agent;
    b.calls += 1;
    const p = percent(b);
    crossed = LEVELS.filter((l) => p >= l.at && !b.warned.includes(l.id));
    for (const l of crossed) b.warned.push(l.id);
  });
  return budget && { budget, crossed };
}

export const summary = (b) => `budget ${Math.round(percent(b) * 100)}% (${Math.round(b.total / 1000)}k of ${Math.round(b.cap / 1000)}k est. tokens: reads ${Math.round(b.spent.read / 1000)}k, writes ${Math.round(b.spent.write / 1000)}k, looks ${Math.round(b.spent.look / 1000)}k, subagents ${Math.round(b.spent.agent / 1000)}k)`;
