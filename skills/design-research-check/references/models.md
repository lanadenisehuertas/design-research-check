# Models and effort by job

Read at step 0. `route.mjs [job]` prints the same table from `scripts/lib/models.mjs`; a test keeps them equal.

**The rule:** anything that opens an image or decides how something looks is visual, and runs on **Opus 5.5 at high
effort or higher** (Opus xhigh or max, or Fable 5.2). Never Sonnet, never Haiku, at any depth. Everything else runs
on the cheapest model that can do it, or on no model at all (a script).

## Why, job by job
| Job | Model, effort | Reason |
|---|---|---|
| Capture, ledger, contact sheets, audit, slop scan, gate, build | none: script | Deterministic. The model reads one summary line. |
| Scout: list candidate URLs from a gallery or search page | Haiku, low | Copying URLs. The ledger validator and capture reject invented or dead ones, so a miss costs a retry, not a wrong design. Never judges looks. |
| Wording queries, picking sources from `find-sources` output | Sonnet, low | Text only; the output is checked by the search results. |
| Fact sheet, brief wording, claim checks, final response | Sonnet, medium | Text accuracy matters (claims), no taste. Headlines and copy voice are design: they go to the designer. |
| Mechanical fixes: labels, alt, aria, focus order, overflow structure, token wiring, renames, tests | Sonnet, medium | Correctness is checked by the audit and tests. Any fix that moves colour, type, spacing or imagery is visual. |
| Opening references, sheets, renders; notes; element extraction | Opus 5.5, high | This is perception. A weaker model misreads type, grid and colour and the whole run inherits it. |
| Synthesis, spec, art direction, proposals, copy, critique, picking and verifying the look | Opus 5.5, high | Taste and evidence discipline. |
| The one signature moment (3D, motion), match-mode measured rebuilds | Opus 5.5, xhigh | The place where a small error is most visible. |
| Building the chosen direction into the app | Opus 5.5, high | Fidelity to the look. |

## How to apply
1. **Check the session first.** Your own model and effort are known to you. If this session is Opus 5.5 at high or
   above, do the visual work yourself. If not, say once: "Visual steps need Opus 5.5 high or higher (`/model opus`,
   `/effort high`). I will use the `drc-designer` agent for them." Then hand each visual job to `drc-designer`
   (one agent for the whole visual pass, not one per step), and do the non-visual jobs yourself or with a cheaper agent.
2. **Cheaper jobs go to cheaper agents only at standard and deep.** At quick, do them yourself: a subagent restarts
   with a cold context and costs about as much as a quick run. The plugin's own `drc-*` agents are exempt from the
   quick-depth approval prompt; any other subagent still asks.
3. **Start agents with the table's values.** `drc-scout` (Haiku, low), `drc-checker` (Sonnet, medium), `drc-designer`
   (Opus, high). For the signature moment pass `effort: "xhigh"` on the call. Never lower a visual job to save budget:
   narrow the work instead (fewer sheets, one proposal less) and let the meter stop the run (`references/lean.md`).
4. **Scouts do not look.** They return page URLs and stop after `capture-refs.mjs`. One designer pass opens the contact
   sheets and writes the notes for every shard.
5. **No hand-off of judgement.** If a mechanical agent reports `visual fix needed`, the designer takes the finding.
6. **A plugin cannot set the session model.** It can route its own agents and say what the session needs; the user picks
   the session model with `/model`.

Cost order, cheapest first: Haiku, Sonnet, Opus, Fable. Prices and your plan's limits change; check your plan before
choosing Fable for the whole visual pass.
