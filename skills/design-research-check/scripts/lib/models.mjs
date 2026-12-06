// Which model and effort each job gets. One table, read by `route.mjs`, the subagent files in agents/, and the tests.
// Rule: anything that looks at an image or decides how something looks is "visual": Opus 5.5 at high effort or higher
// (Fable 5.2 counts as higher). Only mechanical, text or script-checked work goes to a cheaper model.
export const MODELS = ["haiku", "sonnet", "opus", "fable"]; // cheapest first
export const EFFORTS = ["low", "medium", "high", "xhigh", "max"];

export const ROUTES = {
  // Script jobs: no model at all (the script prints the answer).
  scripts: { model: null, effort: null, visual: false, what: "capture, ledger, contact sheets, audits, scans, gate, build: run the script, read the summary line" },
  scout: { model: "haiku", effort: "low", visual: false, what: "read a gallery or archive listing and return candidate page URLs; never judges how anything looks", agent: "drc-scout" },
  queries: { model: "sonnet", effort: "low", visual: false, what: "word the search queries and pick sources from find-sources output" },
  facts: { model: "sonnet", effort: "medium", visual: false, what: "fact sheet, brief wording, claim checks, copy lists, final response" },
  mechanical: { model: "sonnet", effort: "medium", visual: false, what: "wire tokens, rename, add labels, alt, aria, focus order, fix overflow structure, tests: nothing that changes the look", agent: "drc-checker" },
  // Visual jobs: Opus 5.5 high or higher, never lower.
  look: { model: "opus", effort: "high", visual: true, what: "open any image: reference, contact sheet, render, compare; write notes and extract elements" },
  design: { model: "opus", effort: "high", visual: true, what: "synthesis, design spec, art direction, proposals, copy and headlines, critique, picking and verifying the look", agent: "drc-designer" },
  signature: { model: "opus", effort: "xhigh", visual: true, what: "the one hero or 3D or motion moment, and match mode measured rebuilds", agent: "drc-designer" },
  implement: { model: "opus", effort: "high", visual: true, what: "build the chosen direction into the app, and any fix that changes colour, type, spacing or imagery", agent: "drc-designer" },
};

export const rank = (list, v) => list.indexOf(v);

/** True when the route meets the visual floor: Opus (or Fable) at high effort or above. */
export function meetsVisualFloor(r) {
  return rank(MODELS, r.model) >= rank(MODELS, "opus") && rank(EFFORTS, r.effort) >= rank(EFFORTS, "high");
}

/** One printable line: `look: opus, effort high (visual)`. */
export function describe(job) {
  const r = ROUTES[job];
  if (!r) return null;
  return r.model ? `${job}: model ${r.model}, effort ${r.effort}${r.visual ? " (visual: Opus 5.5 high or higher)" : ""}${r.agent ? `, agent ${r.agent}` : ""}` : `${job}: no model, run the script`;
}
