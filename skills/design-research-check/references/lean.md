# Lean: usage budget rules

A run used to spend a whole usage window: deep research by default, six subagents each reloading context, one image
look per reference, full-page proposals written three times, long chat narration. These rules keep a run inside a
small budget without dropping a gate. They apply at every depth. Output style is adapted from Caveman (Julius
Brussee, Apache-2.0; terse output, payload verbatim); code minimalism from Ponytail (Dietrich Gebert, MIT; the
decision ladder, never cut safety or accessibility). Neither is required: if they are installed, they stack.

## Budget per depth
| Depth | Default for | Subagents | Image looks (target) | Proposals | Correction cycles |
|---|---|---|---|---|---|
| quick | every request without "deep", "thorough" or "standard" | 0 | 6 to 10 | 2, first screen plus 2 sections | 1 |
| standard | match, review, "standard" | 0 to 2 (cheapest model) | 10 to 16 | 2 or 3, first screen plus 2 sections | 1 |
| deep | "deep", "thorough", "in depth" | one per source (cheapest model) | 16 to 30 | 3; the pick built full | 2 |

## Looking (images are the biggest input cost)
- **Contact sheets, not single images.** After a capture batch, run `contact-sheet.mjs "$RUN/refs" --out "$RUN/refs/sheets"`
  and open each sheet once: nine works per look. Open a single image only to settle a detail you cannot see.
- Renders the same way: `contact-sheet.mjs "$RUN/proposals" --match "-1440|-390" --out "$RUN/proposals/sheets"`.
- Never open the same image twice. Write the note the first time (`annotate-refs.mjs`).
- Do not look at a render to find defects the audit already prints (contrast, overflow, labels): read the printed
  critical lines, not the JSON.
- The user looks at proposals in the live preview (`preview.mjs`), not through screenshots pasted into chat.

## Reading
- SKILL.md is the router. Open a `references/*.md` file only at the step that names it, once per run.
- Never read `styles.md`, `data/sources.json` or `library/index.json` whole: `style-match.mjs` and `find-sources.mjs`
  print only the matching entries.
- Library recipes: copy the file (`cp`), then edit only its CONFIG block and copy. Do not read the whole recipe.
- Web pages: put gallery page URLs straight into the capture list; `capture-refs.mjs` reads `og:image` itself. Use
  the host's web-fetch tool only when the capture reports no image, and ask it for the image URL only.
- Script output: read the summary line and the critical findings. Open a JSON file only to fix a named finding.

## Writing (output tokens)
- Proposals are the first screen plus two sections at `quick` and `standard`. Only the chosen direction is built
  in full (step 9). Share one reset and token block between proposals (`proposals/base.css`).
- Ponytail ladder before writing any code: does it need to exist; is it in the codebase already (reuse); does the
  platform do it (CSS over script, native `<dialog>`, scroll-driven animation); is a library recipe or an installed
  dependency enough; then the minimum that works. Never cut validation, error handling, accessibility or the still
  state of motion. No comments that restate the code.
- Edit with small replacements; never rewrite a whole file to change a value.
- Chat: one line per phase (what was done, the number that matters, the path). No narration between tool calls,
  no recap of files the user can open. Code, paths, commands and errors stay exact. Full sentences for questions,
  warnings and anything irreversible.

## Subagents
- Off at `quick`. A subagent starts cold and reloads context: one costs about as much as a quick run's research.
- When used, give the cheapest capable model (Claude Code: `model: "haiku"` or `"sonnet"`), the filled brief from
  `fanout.md` and nothing else. They return IDs and three lines, never image descriptions in bulk.

## Stop rules
- Gate passes: stop. Do not polish past the gate unless the user asks.
- A source blocked twice: record it and move on.
- The same finding after one fix: waive it with a reason or report it; do not loop.
