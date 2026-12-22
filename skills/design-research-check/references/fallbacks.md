# Fallbacks

Each missing capability has a stated fallback. Say which one you used and what it limits.

| Missing | Effect | Fallback |
|---|---|---|
| browser | cannot open JS-heavy galleries or live products | search for original creator sites and indexed pages; ask for screenshots or links; ceiling drops to B or C |
| vision | cannot inspect images | provisional text-only analysis, labeled provisional. Ask for the smallest useful set of screenshots (3 to 6). Do not present the redesign as evidence-led or verified |
| render | cannot capture previews or final screenshots | write the HTML previews and implementation anyway; say they were not rendered; verification marks visual criteria `not tested` |
| image generation | no concept imagery | HTML/CSS proposals, rendered with available preview tools |
| web search | cannot discover | work from user-provided links and supplied screenshots; report coverage honestly |
| a source blocked | one platform unusable | record it as `blocked` in the ledger; continue with the other sources and original creator sites |
| app cannot run | no live baseline | use existing screenshots or static reading; mark baseline `not captured`; verify what can be verified |
| no subagents | no parallel fan-out | run query families one after another; keep ledger shards per source anyway |

Never convert a gap into a claim. "Not tested" and "not available" are valid results.

## The engine ladder (scripts)

`inspect-ref.mjs`, `compare-ref.mjs`, `screenshot.mjs` and `audit-ui.mjs` try four engines in order. Each one that fails is
recorded with its reason; the script prints `engine: <name> (fell back past ...)` and writes `engine`, `fallbacks` and,
for the lower rungs, `limits` into its JSON.

| Rung | Needs | What it gives |
|---|---|---|
| `playwright` | Playwright and its Chromium | full live session: filmstrips, computed styles, every animation, full-page shots |
| `cdp` | system Chrome, Edge or Chromium, Node 22+ | the same live session over DevTools |
| `cli` | the same browser, any Node 20+ | first-screen screenshots (`--screenshot`) and the rendered DOM (`--dump-dom`), read with the static cascade; no filmstrips |
| `static` | nothing | HTML and CSS read as text: families, sizes, weights, line height, colours, radii, shadows, gaps, grids, transitions, `@keyframes`, libraries in script src. No picture; sections, edges, picture cover and scroll motion are not measured |

- `compare-ref.mjs` skips the checks a lower rung cannot run and lists them under `skipped`; the score counts only the
  checks that ran. `audit-ui.mjs` on the static rung writes `complete: false` and the gate warns that contrast,
  overflow and touch targets were not checked. `screenshot.mjs` cannot draw without a browser: it exits 2 and says so.
- `inspect-ref.mjs` exits 2 only when even the static read fails (3 = blocked, 1 = bad usage or a write error).
- `DRC_ENGINE=playwright|cdp|cli|static` forces one rung; `DRC_BROWSER=<path>` picks the browser, `DRC_BROWSER=none`
  hides it. `DRC_DEBUG=1` adds stack traces to errors, which are otherwise one plain line.
- **Obscura** (Apache-2.0, a headless browser in Rust) is not a rung: the scripts do not start it. If the user already
  runs its standard build and there is no Chrome, its `--screenshot` can show a first look at their own local page
  (`--allow-private-network`). It is its own engine: fonts, media and long-tail CSS may differ from Chromium, and
  standard builds have no WebGL, so write "first look in Obscura" and leave the visual checks `not tested`. Never use
  its stealth build, `--stealth` or a proxy: a site that blocks automation is logged `blocked`.
- Network: every request and navigation has a timeout; a dropped connection, a timeout or a 5xx is retried once after
  a short backoff. 401, 403, 429 and bot checks are recorded `blocked`, never retried and never worked around.
- Every browser started is killed, and every temporary profile removed, on exit, Ctrl+C, SIGTERM and uncaught errors.
- Only http, https and file URLs or local paths are opened; `--name` and reference ids may hold letters, digits, dot,
  dash and underscore only, and nothing is written outside `--out`.
