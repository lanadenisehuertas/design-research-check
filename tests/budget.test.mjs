// The usage meter: budget.json per run, the hook that fills it, and the stop at the cap.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpDir } from "./helpers.mjs";
import { createRun } from "../skills/design-research-check/scripts/lib/run.mjs";
import { CAPS, costOf, setDone, sizeOf, spend } from "../skills/design-research-check/scripts/lib/budget.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPTS = join(ROOT, "skills", "design-research-check", "scripts");
const hook = (mode, ev, env = {}) => spawnSync(process.execPath, [join(SCRIPTS, "meter-hook.mjs"), mode], { input: JSON.stringify(ev), encoding: "utf8", env: { ...process.env, ...env } });
const out = (r) => (r.stdout.trim() ? JSON.parse(r.stdout).hookSpecificOutput : null);
const run = (depth = "quick") => { const root = tmpDir(); return { root, ...createRun({ out: root, slug: "t", depth }) }; };
const bud = (dir) => JSON.parse(readFileSync(join(dir, "budget.json"), "utf8"));

test("a new run gets a budget by depth", () => {
  const r = run("standard");
  assert.equal(bud(r.dir).cap, CAPS.standard);
  assert.ok(CAPS.quick < CAPS.standard && CAPS.standard < CAPS.deep);
});

test("costs: text by length, images flat, base64 ignored, writes weighted, subagents flat", () => {
  assert.deepEqual(sizeOf("x".repeat(400)), { text: 100, images: 0 });
  assert.equal(sizeOf("A".repeat(9000)).text, 0);
  assert.equal(sizeOf({ content: [{ type: "image", source: { data: "A".repeat(50000) } }] }).images, 1);
  const w = costOf({ tool_name: "Write", tool_input: { content: "x".repeat(400) }, tool_response: "ok" });
  assert.equal(w.write, 500);
  assert.equal(costOf({ tool_name: "Read", tool_input: { file_path: "a/b.png" }, tool_response: "x" }).look, 1600);
  assert.ok(costOf({ tool_name: "Agent", tool_input: { prompt: "p" }, tool_response: "" }).agent > 0);
});

test("the hook meters a call and speaks once per level: narrow, wrap, stop", () => {
  const r = run();
  writeFileSync(join(r.dir, "budget.json"), JSON.stringify({ ...bud(r.dir), cap: 10000 }));
  const call = (n) => hook("post", { cwd: r.root, tool_name: "Bash", tool_input: { command: "ls" }, tool_response: "abc ".repeat(n) });
  assert.equal(out(call(100)), null, "quiet under 70 %");
  assert.match(out(call(6900)).additionalContext, /narrow/);
  assert.equal(out(call(10)), null, "a level speaks once");
  assert.match(out(call(2100)).additionalContext, /wrap up/);
  assert.match(out(call(1000)).additionalContext, /STOP/);
  assert.ok(bud(r.dir).total >= 10000);
});

test("past the cap the hook denies subagents, web and image looks, and allows the rest", () => {
  const r = run();
  writeFileSync(join(r.dir, "budget.json"), JSON.stringify({ ...bud(r.dir), cap: 100, total: 150 }));
  for (const [tool, input] of [["Agent", { prompt: "x" }], ["WebFetch", { url: "https://a.b" }], ["Read", { file_path: "x/sheet-1.png" }], ["mcp__claude-in-chrome__navigate", {}]]) {
    assert.equal(out(hook("pre", { cwd: r.root, tool_name: tool, tool_input: input })).permissionDecision, "deny", tool);
  }
  assert.equal(out(hook("pre", { cwd: r.root, tool_name: "Read", tool_input: { file_path: "x/notes.md" } })), null);
  assert.equal(out(hook("pre", { cwd: r.root, tool_name: "Bash", tool_input: { command: "ls" } })), null);
});

test("at quick depth a subagent asks first; at standard it does not", () => {
  const q = run("quick");
  assert.equal(out(hook("pre", { cwd: q.root, tool_name: "Agent", tool_input: {} })).permissionDecision, "ask");
  assert.equal(out(hook("pre", { cwd: q.root, tool_name: "Agent", tool_input: { subagent_type: "design-research-check:drc-designer" } })), null, "the routed agents do not ask");
  const s = run("standard");
  assert.equal(out(hook("pre", { cwd: s.root, tool_name: "Agent", tool_input: {} })), null);
});

test("the hook is silent with no live run, a finished run, or DRC_BUDGET=off", () => {
  const none = tmpDir();
  assert.equal(hook("post", { cwd: none, tool_name: "Bash", tool_input: {}, tool_response: "x" }).stdout, "");
  const r = run();
  writeFileSync(join(r.dir, "budget.json"), JSON.stringify({ ...bud(r.dir), cap: 100, total: 150, done: true }));
  assert.equal(hook("pre", { cwd: r.root, tool_name: "Agent", tool_input: {} }).stdout, "");
  writeFileSync(join(r.dir, "budget.json"), JSON.stringify({ ...bud(r.dir), done: false }));
  assert.equal(hook("pre", { cwd: r.root, tool_name: "Agent", tool_input: {} }, { DRC_BUDGET: "off" }).stdout, "");
  assert.equal(hook("post", { cwd: r.root }, {}).status, 0);
  rmSync(none, { recursive: true, force: true });
});

test("budget.mjs reports status with exit codes 0, 3 and 4, and spend, cap, done work", () => {
  const r = run();
  const b = (...a) => spawnSync(process.execPath, [join(SCRIPTS, "budget.mjs"), r.dir, ...a], { encoding: "utf8" });
  assert.equal(b("status").status, 0);
  assert.equal(b("cap", "1000").status, 0);
  assert.equal(b("spend", "look", "950").status, 3);
  assert.equal(b("spend", "read", "100").status, 4);
  assert.equal(b("spend", "nope", "1").status, 2);
  assert.match(b("done").stdout, /\[done\]/);
});

// The hook used to start a shell and node before and after every tool call, and a slow start passed its time limit.
test("hooks.json starts node without a shell, runs before costly tools only, and meters in the background", () => {
  const h = JSON.parse(readFileSync(join(ROOT, "hooks", "hooks.json"), "utf8")).hooks;
  const all = (ev) => h[ev].flatMap((g) => g.hooks.map((k) => ({ ...k, matcher: g.matcher })));
  for (const [ev, mode] of [["PreToolUse", "pre"], ["PostToolUse", "post"]]) for (const k of all(ev)) {
    assert.equal(k.command, "node");
    assert.match(k.args[0], /^\$\{CLAUDE_PLUGIN_ROOT\}\/skills\/design-research-check\/scripts\/meter-hook\.mjs$/);
    assert.equal(k.args[1], mode);
  }
  assert.ok(all("PostToolUse").every((k) => k.async === true));
  assert.ok(all("PreToolUse").every((k) => !k.async && k.timeout >= 20), "the gate must answer, so it waits for a slow start");
  // Claude Code reads a matcher as a list of exact names unless it holds a character outside this set.
  const hits = (tool) => all("PreToolUse").filter((k) => (/^[\w\-, |]+$/.test(k.matcher) ? k.matcher.split("|").includes(tool) : new RegExp(k.matcher).test(tool)));
  for (const t of ["Agent", "Task", "WebFetch", "WebSearch", "mcp__claude-in-chrome__navigate", "mcp__browser-use__browser_exec", "mcp__plugin_x_Playwright__click"]) assert.equal(hits(t).length, 1, t);
  for (const t of ["Bash", "Edit", "Write", "Grep", "Glob", "TaskStop", "mcp__claude_ai_Notion__notion-search"]) assert.equal(hits(t).length, 0, t);
  assert.ok(hits("Read").length > 0 && hits("Read").every((k) => /^Read\(.*\*\.\w+\)$/.test(k.if)), "Read is gated for image files only");
});

test("tool calls that finish together are all metered, and a run marked done stays done", async () => {
  const r = run();
  const post = () => new Promise((res) => {
    const p = spawn(process.execPath, [join(SCRIPTS, "meter-hook.mjs"), "post"], { stdio: ["pipe", "ignore", "ignore"] });
    p.on("close", res);
    p.stdin.end(JSON.stringify({ cwd: r.root, tool_name: "Bash", tool_input: {}, tool_response: "abcd".repeat(100) }));
  });
  await Promise.all(Array.from({ length: 10 }, post));
  assert.equal(bud(r.dir).calls, 10);
  assert.equal(bud(r.dir).spent.read, 1000);
  setDone(r.dir);
  await post();
  assert.equal(bud(r.dir).done, true);
  assert.equal(bud(r.dir).calls, 10);
  spend(r.dir, { read: 5 });
  assert.equal(bud(r.dir).done, true);
});
