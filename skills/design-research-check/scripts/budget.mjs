#!/usr/bin/env node
// Usage: node budget.mjs <RUN> [status|spend <read|write|look|agent> <tokens>|cap <tokens>|done|reopen]
// The run's usage meter (budget.json). The hook meters every tool call by itself; use this where there are no
// hooks (Codex, Cursor): `spend look 1600` after opening an image, `spend read <KB*250>` after a big read, and
// `status` at each phase change. Exit 0 = under 90 %, 3 = 90 % or more (wrap up), 4 = spent (stop).
import { resolve } from "node:path";
import { existsSync } from "node:fs";
import { initBudget, percent, readBudget, saveBudget, spend, summary } from "./lib/budget.mjs";

const [runArg, cmd = "status", a, b] = process.argv.slice(2);
if (!runArg) {
  console.error("usage: budget.mjs <RUN> [status|spend <read|write|look|agent> <tokens>|cap <tokens>|done|reopen]");
  process.exit(2);
}
const dir = resolve(runArg);
if (!existsSync(dir)) { console.error(`no such run: ${dir}`); process.exit(2); }
let bud = readBudget(dir);
if (!bud) bud = initBudget(dir, "quick");

if (cmd === "spend") {
  if (!["read", "write", "look", "agent"].includes(a) || !(Number(b) >= 0)) { console.error("spend <read|write|look|agent> <tokens>"); process.exit(2); }
  bud = spend(dir, { [a]: Number(b) }).budget;
} else if (cmd === "cap") {
  if (!(Number(a) > 0)) { console.error("cap <tokens>"); process.exit(2); }
  bud.cap = Number(a); bud.warned = []; saveBudget(dir, bud);
} else if (cmd === "done" || cmd === "reopen") {
  bud.done = cmd === "done"; saveBudget(dir, bud);
} else if (cmd !== "status") {
  console.error(`unknown command: ${cmd}`);
  process.exit(2);
}
console.log(summary(bud) + (bud.done ? " [done]" : ""));
const p = percent(bud);
process.exit(p >= 1 ? 4 : p >= 0.9 ? 3 : 0);
