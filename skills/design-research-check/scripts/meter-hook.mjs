#!/usr/bin/env node
// Claude Code hook (hooks/hooks.json): meters the live run's usage and stops it at the cap.
// PreToolUse makes the tool call wait, so hooks.json runs it only before the tools it can stop. PostToolUse runs in
// the background. Both start node directly: on Windows a shell first took seconds and passed the time limit.
//   meter-hook.mjs post   after every tool call: add its estimated cost to RUN/budget.json; at 70, 90 and 100 % tell
//                         the model to narrow, wrap up and stop (one message per level).
//   meter-hook.mjs pre    before a tool call: past 100 % deny subagents, web and image looks; at quick depth ask
//                         before a subagent (the lean rule: off at quick).
// Does nothing when no run is live in the project (no budget.json touched in the last 3 hours, or the run is marked
// done) or when DRC_BUDGET=off. Never fails the tool call: any error exits 0 silently.
import { readFileSync } from "node:fs";
import { costOf, findLiveRun, percent, spend, summary } from "./lib/budget.mjs";

const mode = process.argv[2];
const EXPENSIVE = /^(Agent|Task|WebFetch|WebSearch)$|^mcp__.*(chrome|browser|playwright|puppeteer|fetch|firecrawl)/i;
const IMAGE_FILE = /\.(png|jpe?g|webp|gif|avif)$/i;
const emit = (o) => process.stdout.write(JSON.stringify(o) + "\n");

try {
  if (process.env.DRC_BUDGET === "off") process.exit(0);
  const ev = JSON.parse(readFileSync(0, "utf8") || "{}");
  const roots = [ev.cwd, process.env.CLAUDE_PROJECT_DIR, process.cwd()].filter(Boolean);
  let live = null;
  for (const r of roots) if ((live = findLiveRun(r))) break;
  if (!live) process.exit(0);

  if (mode === "pre") {
    const tool = ev.tool_name ?? "";
    const isImageLook = tool === "Read" && IMAGE_FILE.test(String(ev.tool_input?.file_path ?? ""));
    if (percent(live.budget) >= 1 && (EXPENSIVE.test(tool) || isImageLook)) {
      emit({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: `Run budget spent (${summary(live.budget)}). Stop researching: present what exists and tell the user the budget ended the run. To spend more, the user can ask for depth standard or deep, or set DRC_BUDGET_TOKENS.` } });
    } else if (/^(Agent|Task)$/.test(tool) && live.budget.depth === "quick" && !/\bdrc-(scout|checker|designer)$/.test(String(ev.tool_input?.subagent_type ?? ""))) {
      // The plugin's own routed agents (agents/drc-*.md) are the sanctioned way to put a visual job on Opus 5.5 high.
      emit({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: "Subagents are off at quick depth (a subagent restarts with a cold context and costs about as much as a quick run). Approve only if the user asked for it." } });
    }
    process.exit(0);
  }

  if (mode === "post") {
    const r = spend(live.dir, costOf(ev));
    if (r && r.crossed.length) {
      const top = r.crossed.at(-1);
      emit({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: `Run ${summary(r.budget)}. Next: ${top.say}.` } });
    }
  }
} catch {
  // A broken meter must never break a tool call.
}
process.exit(0);
