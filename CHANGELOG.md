# Changelog

## 1.1.1 (2026-12-25)

- **Fix:** "A hook of the design-research-check plugin didn't answer in time". The usage meter started a shell and then node before and after every tool call, and on Windows a slow start passed its 5 second limit. It now starts node directly, runs before a tool call only for the tools it can stop (subagents, web, browser tools and image files), and meters finished calls in the background. A budget notice can arrive one tool call later than before.
- **Fix:** tool calls that finished at the same moment could overwrite each other's cost in `budget.json`; updates now take turns.
- **Faster renders:** `screenshot.mjs`, `audit-ui.mjs`, `check-type.mjs`, `inspect-ref.mjs` and `compare-ref.mjs` start the system browser once and give each width its own isolated window, instead of starting and closing a browser per width. A leftover timer that kept a script open for up to 10 seconds after its work was done is gone. One sample page took 34 to 50 s to screenshot and audit before, 22 to 25 s now, with pixel-identical pictures.
- **Fix:** the audit waits for entrance animations to finish, so text that is still fading in is not reported as hidden.

## 1.1.0 (2026-12-22)

From a second review of the saved links. Sites and repositories were opened for their licence and cost; the reels
themselves were read from the saved notes, not watched.

- **Sources** (17 more, 129 in all): Liquid Glass UI, Scrolltide, Supahero, beUI, EvilCharts, Arc UI, Kobra, Libraries.dev, ShaderGradient, smooothy, Annnimate, Osmo, Details, CTA Gallery, Refero Styles, 3dicons and Pixelarticons, with platform ids.
- **component-sources.md:** licences for the new libraries, gradient, pattern and icon utilities, 10 more named effects (36 in all) and a table of 9 named layouts with what to watch for.
- **styles.md** (65 genres): Dither, ASCII and dot texture; Supergraphics; Naive design; Airbrush and soft focus; Hard tech and new industrial.
- **craft.md:** an interface-finish section (buttons, dangerous actions, baselines, number columns, shadows, text on colour), thirds, and limits on accent use with a blur check.
- **critique.md:** lenses for similarity, recognition over recall, cognitive load, Pareto, default effect, Parkinson, the active user and peak-end.
- **product-patterns.md:** first run and onboarding.
- **ui-skills.md:** what to read before installing any skill, plugin or MCP server, and three more companion skills.
- **Licences re-read:** React Bits is MIT with the Commons Clause (no resale of components); 21st.dev and MotionSites forbid automated collection; GetLayers licenses free and premium layers for client work.
- **Tinted greys:** which tint fits which accent, how strong, and blue-grey as the default when there is no brand hue.
- **Obscura:** when its standard build may give a first look, and why its stealth mode is never used.
- **Fix:** a source on a subdomain (`styles.refero.design`) was recorded as its parent site; the most specific host now wins.

## 1.0.0 (2026-12-10)

The first stable release. The skill, its scripts and its references are the same as in 0.1.0-beta.8; this release adds the editions and the site below.

### Editions
- `directory/`: a Markdown-only edition for the Claude plugin directory, with no hooks or scripts, built from the full skill by `tools/build-directory.mjs`. It states which outside services research reaches.
- `SECURITY.md`: supported versions, private vulnerability reporting, and what the plugin ships.

### Landing page
- Redesigned from run `20261210-1415-landing-3d-inspo`, which measured live sites with 3D and motion work (wabi.ai, a portfolio from Wall of Portfolios, Spline, Vizcom, Raycast, Modal, Resend and others).
- The hero headline carries a measuring box whose label is read from the page in your browser. The story drawing sits in a ruled frame with a large step numeral. The sample tabs stand as cards.
- Figures now match the skill: 60 named looks, 112 sources, 26 web effects, 12 tested 3D and motion recipes, and the depth table (quick runs without helper agents).
- Self-hosted fonts with their OFL licences, lazy hero images and cheaper scroll work on phones.
- Audit: 0 critical, 0 major at 1440, 768 and 390.

## 0.1.0-beta.8 (2026-12-08)

### Added from the saved reels, watched in the browser (2026-12-08)
- Sources (12 more, 112 in all): shaders.com, GetLayers, Animos, Anime.js, Motion, Bklit UI, UI Live, Liquid Glass Design, getdesign.md, Shapes Gallery, ls.graphics and ContentCore, with platform ids.
- component-sources.md: a table for the new libraries, picking rules for a shader moment, animated charts and showcase walls, mockup and navigation utilities, and a table of 26 named web effects (image trail, split-flap, dock magnification, reveal footer, curved wipe, cursor repel, image sequence and more), each with what the visitor sees and how it is usually built.
- styles.md (60 genres): Botanical macro, Cross-stitch and folk pattern, Mosaic and noise type, Desert monoline, and Scrapbook and diary portfolio.

## 0.1.0-beta.7 (2026-12-08)

### Added from the saved-links review (2026-12-08)
- Component sources: React Bits, 21st.dev, Skiper UI, Vengeance UI, Animate UI, Astryx (Meta) and Motionsites, as niche sources with platform ids; a rule for reusing GitHub repos (licence, maintenance, stack fit, smallest piece on a throwaway branch); attribution kept as a licence term; utilities (Realtime Colors, SVG shape dividers, licensed sound).
- Critique: blind scoring by a fresh subagent, an awards-jury balance lens, and a table of usability lenses (Krug, Norman, Hick, Fitts, Jakob, proximity, Von Restorff, serial position, Zeigarnik, Tesler, progressive disclosure, Pragnanz, aesthetic-usability, microinteractions) plus short rules from Refactoring UI, Butterick, Apple HIG and Lean UX.
- Match mode: `compare-ref` scores entrance duration and the entrance stagger step; match.md asks for the stagger step and a frame-by-frame compare of the build's filmstrip.
- Styles: a Liquid glass genre; scrapbook portfolio seed.
- Copy: a machine-cadence rule (frames, adjective triples, inflated verbs, restating closers).
- ui-skills.md: interface details (concentric radius, optical alignment, hit areas, URL state, forms, keyboard) and a companion-skills table.

- **Four new samples, each built to a measured live site** (run `20261207-0132-samples-regen`). The X-ray samples
  are now Casa Graça (a hotel, built to The Hoxton, 88/100), Brine (a magazine issue page, built to Apartamento,
  82/100), Hinge (a product page, built to Ember, 82/100) and Brightside (a solar co-op dashboard in three
  states, built to Plausible, 70/100). For each, `inspect-ref` measured the anchor and `compare-ref` scored the
  build, with licensed fonts replaced by declared stand-ins. Each has a working part made for its business: a live
  booking total, a 3D cover that turns under the pointer, an arm diagram that recalculates the light, a chart that
  redraws per measure. 0 critical and 0 major audit findings at 1440, 768 and 390. The X-ray read-out shows the anchor
  and its score; the landing hero and README use the new pages. Photographs are Unsplash images credited on each page.
- **Plugin fixes found by running every script.** Phone renders on the system-browser path no longer zoom out an
  overflowing page, so overflow is reported. Audit summaries list each failing element, not one row per check. Text
  over a photograph is no longer reported as white on white. Full-page screenshots scroll through first, so lazy and
  scroll-revealed content is not blank. Dribbble's bot check is recorded as blocked. `inspect-ref` no longer hides a
  fixed video hero as a popup, hides consent banners without clicking them, waits for the first screen to settle,
  and stops with a message after `--timeout` (default 180 s). Colours such as `oklch()` are parsed into `#rrggbb`.
  `compare-ref` adds `--font "<reference>=<build>"` for declared stand-in fonts and prints units on radii and gaps.

- **Samples you can check, not only look at** (run `20261206-2308-samples-trust`). Designers do not trust AI output
  on looks alone: in a published study, a quarter of the design reasons generative UI tools give are not in what they
  built. So the landing's style atlas, a 3D deck of screenshots, is now a live X-ray. Four sample pages load in a
  frame at 1440 or 390; turning on Grid, Type or Decisions makes the page measure itself, and the read-out lists each
  decision with the value measured from the element it names (for example "on-grid column 7", "size vs body 16.1x",
  "font-variant-numeric tabular-nums"), the type styles found, every colour pair with its contrast, and the
  references each decision came from. Only the decisions' wording and the reference list are written by hand.
  The same X-ray (`site/assets/xray/xray.js`) works on each sample opened on its own.
- **A product-screen sample.** Quire's billing settings, built to seven shipped billing screens found on Mobbin
  (Typeform, Grain, Mural, Attio, Teachable, Zapier, and Krea as a counter-example), in four states: a normal month,
  one member over the seats, a declined card and a trial with no invoices. 0 critical and 0 major findings at 1440,
  768 and 390.
- **The audit no longer calls an in-app screen a flat first screen.** A page with a persistent side navigation, or
  `<meta name="design-research-check:kind" content="app-screen">`, is judged as a tool, not as a hero.
- The depth selector's thumb and time bar animate with `clip-path` instead of width and left.

- **Landing page: the run, drawn** (run `20261206-2019-landing-scroll-story`). Warm paper, Instrument Sans, and one
  story: a pinned two-column section where an isometric plane builds the five steps of a run as you scroll (the page,
  the references, the measurement, three proposals, the checked build). Step buttons, arrow keys and a drag on the
  drawing do the same without scrolling; reduced motion and no-script show the finished drawing. Hero of the plugin's
  real renders at depth, drag-line before and after, a scroll-lit style atlas, a depth chooser and an install band.
  The before and after now has a tab row for all three proposals (the old page could only show A), a one-time
  line sweep, and an A, B, C autoplay that stops at the first touch. The before and after frame scrolls: scrolling
  inside it moves the before page and the chosen proposal through their whole length together, with a position meter.
  The story drawing leans toward the pointer and lifts the piece under it. The story settles on a step (proximity
  scroll snap) and shows a step counter. The depth section sits on its own band: a sliding selector, a time bar on a
  0 to 30 minute scale, reference dots that fill in a wave, and the proposal pages each depth renders. Hero cards stay
  inside the first screen.
  Measured against the old page: monospace share 36 % to 0 %, text under 13px 18 % to 0 %, body 15 to 18px, 0 critical
  and 0 major findings at 1440, 768 and 390. Built to S08 (compare score 72); a dark alternative scored 84 against its
  anchor and lost the blind critique.
- **Fidelity now scores composition, not only tokens.** `compare-ref` adds page length, words per screen, monospace
  share and small-text share, treats any radius of 500px or more as a pill, and says in its output that a fidelity
  score is not a quality score (an earlier landing scored 98/100 against its reference and still read as a template).
- **New page-texture checks in `check-type`:** `page-mono-heavy`, `page-small-text`, `page-too-many-sections`,
  `page-stat-strip`, `page-edge-flush` (text touching the viewport edge) and `page-window-chrome` (fake traffic-light
  window bars): the developer-tool template tells the old checks missed.
- **`inspect-ref --ledger`** writes the ledger entry for a measured live site (or a blocked one), so live sites need
  no hand-written ledger script.
- **`check-system`** no longer reports a token used at lower opacity (`#12121229` in a shadow) as colour drift.
- **New library recipe `scroll-story-diagram`** (CSS only): the pinned step-by-step isometric story, with CONFIG,
  drag and keys, and a still state. `SKILL.md` step 7 requires a scroll story to build, not swap, with a `### Beats`
  table in the spec; step 8 asks for a blind critique by a subagent. `references/3d-motion.md` gains a Scroll story
  section.

- **Landing page redesigned again** (dark product cinema, run `20261203-1813-landing-loud`): one near-black field, the
  Halden before and after in a framed window with the drag line as the first screen, two-tone sentence headlines,
  ruled ledger columns, FIG line drawings for the method, a genre cell grid, and an install window with Claude Code,
  Codex and Cursor tabs. Built from Pinterest portfolio pins and live product sites. A second, deep run
  (`20261204-1115-landing-improve`) measured the reference sites and rebuilt the page to one of them: Inter at
  64/48/20/15, a 1344px container, pill button, 120ms colour transitions. It now scores 98/100 against that reference
  (48 before).
- **Fix:** `check-run` counted only R, P, B, D, C, W and U reference IDs in `synthesis.md`, so live-site (`L01`) and
  other prefixes never counted toward a direction's three inspected works. It now reads any one- or two-letter prefix.

- **High-end, experimental and illustrative genres** (`references/styles.md`, now 54 genres). Seven new entries: 3D portfolio and
  WebGL showcase, immersive scroll world, avant-garde and experimental typography, illustrative editorial and hand-drawn,
  soft 3D and clay illustration, photomontage and cut-paper collage, generative and creative-coding art. Each has type,
  grid, colour, image, motion, who to study, search seeds and the costume to avoid. Two new library recipes
  (`css-3d-card-wall`, `svg-illustrated-scene`), routed by `find-sources`. A range rule in `proposals.md`: an open brief gets
  at least one expressive proposal, not three versions of minimal, and `art-direction.md` now says to match the anchor's
  energy instead of defaulting to quiet.
- **Model and effort by job** (`references/models.md`, `scripts/route.mjs`, `scripts/lib/models.mjs`, `agents/`). Visual and
  design work (opening images, notes, synthesis, spec, art direction, proposals, copy, critique, building the look) is
  Opus 5.5 at high effort or higher, never lower; the hero or 3D moment and match rebuilds get xhigh. Scouts
  (`drc-scout`, Haiku low) only list URLs and stop after capture; mechanical fixes go to `drc-checker` (Sonnet medium);
  `drc-designer` (Opus high) takes the visual pass when the session is not Opus 5.5 high. A test fails if a visual job is
  routed below the floor. A plugin cannot set the session model, so the skill tells the user once.
- **Usage meter and hard stop** (`budget.json`, `hooks/hooks.json`, `scripts/meter-hook.mjs`, `scripts/budget.mjs`). Every
  run gets a cap in estimated tokens (quick 150k, standard 350k, deep 900k). A Claude Code hook meters each tool call,
  tells the model to narrow at 70 %, wrap up at 90 % and stop at 100 %, and at 100 % denies subagents, web fetches,
  browser tools and image looks. A subagent at `quick` asks first. The gate passing ends the metering. Hosts without
  hooks use `budget.mjs`. Estimates, not measured against a plan.
- **UI Skills catalogue folded in** (`references/ui-skills.md`). Read ui-skills.com (871 skills, 17 topics) and distilled
  the craft rules with numbers: the removal test, evidence and P0 to P3 priority, type metrics, easing and duration
  tokens, Three.js metal, retina, texture and scroll-world rules. Listed as a source (`uiskills`). Credits in the file.
- **Seven new scan tells** in `detect-slop.mjs`: `transition: all`, ease-in on UI, layout-property transitions,
  `scale(0)` entrances, standing `will-change`, `100vh` or `h-screen`, thin weights. All low severity.
- ui-skills.com has no public submit form (sign-in, then a GitHub repo is indexed); nothing was uploaded.
- **Smoke-test fixes.** The system-browser render at 390px used mobile emulation, which zoomed an overflowing page out to fit, so phone overflow was never reported and the shot came back wider than 390px; it now renders like Playwright (`mobile: false`, light colour scheme).
- The audit summary listed one row per check, so three low-contrast texts printed as one (the first); it now lists one row per element.
- Text placed over a sibling photo is no longer reported as white on white: the audit looks at what is painted under it and notes `text-over-picture` (minor) instead.
- `screenshot.mjs` scrolls through the page once before a full-page capture, so lazy pictures and scroll-revealed blocks are painted, not blank (`scroll_through` in the JSON).
- `capture-refs.mjs` records an AWS WAF or Cloudflare challenge sent only in headers (Dribbble answers 202 with an empty body) as blocked, not as "no og:image".
- `inspect-ref.mjs`: cookie and consent banners are hidden with CSS and never clicked (`consentHidden`); a fixed hero layer is no longer hidden as a popup (the Vipp hero came out blank); the first screen is given time to settle; oklch() and other colours become plain `#rrggbb` (was `#000011e`); picture cover can no longer exceed 1; `--timeout` (default 180 s) stops a hung page with the step it was on; a new `--ledger` shard gets the run's id and ceiling, and cites the widest shot.
- `compare-ref.mjs --font "<reference family>=<build family>"` (repeatable) declares a free stand-in for a licensed face; the check passes as "stand-in declared" and the pair is listed under `substitutions`. Radii and gaps print with units, and pills are checked once.
- `validate-ledger.mjs` checks a shard in `RUN/refs/` against the run folder, so its images are found.

## 0.1.0-beta.6 (2026-12-01)

Lean by default, niche sources, theme lock, a live preview, anti-slop rules and a 3D and motion library.
- **Usage budget** (`references/lean.md`). One run could spend a whole usage window. Now:
  - The default depth is `quick` for every mode except review and match (`standard`). "standard", "deep" or
    "thorough" in the request raise it.
  - No subagents at quick. At most two at standard. One per source only at deep, all on the cheapest capable model.
    Subagent replies are capped at 120 words.
  - References and renders are looked at as contact sheets (`contact-sheet.mjs`, nine images per look) instead of one
    image at a time.
  - Page URLs go straight to `capture-refs.mjs`; the web-fetch tool is used only when a capture finds no image.
  - Proposals are the first screen plus two sections at quick and standard; only the pick is built in full.
  - SKILL.md is rewritten in terse form (27 KB to 20 KB, 150 to 127 lines).
  - Output style is adapted from Caveman (Julius Brussee, Apache-2.0) and the code ladder from Ponytail (Dietrich
    Gebert, MIT). Neither is required. The savings are not measured yet.
- **Anti-slop rules** (`references/anti-slop.md`), drawn from five articles on AI defaults in UI. They apply at
  every depth. `detect-slop.mjs` has 12 new tells: side stripes, generic headlines, fake badges, initials avatars,
  mono labels, spelled numbers, decorative loops, gradient tokens, background grids, italic accent words, eyebrow
  labels on every section, and Tailwind default blues.
- **Niche sources** (`data/sources.json`): about 90 galleries, print and record archives, regional galleries
  (Japan, Korea, China), type, motion, 3D and asset sources, each tagged by theme. `find-sources.mjs "<theme>"`
  ranks them for a theme and prints ready `site:` queries. Their ids are ledger platforms, and `capture-refs`
  detects them from the URL.
- **Theme lock**: `new-run.mjs --theme <slug>` writes `run.json`. The gate then needs three inspected
  references tagged with the theme, an anchor of that theme for every proposal, and an anchor score of 80 (the match
  bar) instead of 70. Elements are copied from works of the searched theme, not averaged.
- **Live preview** (`preview.mjs`): a local server with a keyed URL. It shows every proposal live at desktop and
  phone size side by side, reloads when files change, and writes the user's pick and note to `RUN/choice.json`.
- **3D and premium motion library** (`library/`, `references/3d-motion.md`): eight self-contained MIT recipes.
  - Product turntable with PBR glass, metal or ceramic. Scroll-driven camera path. Image-sequence scrub for Blender
    renders. model-viewer with hotspots and AR. CSS 3D package. CSS scroll reveal. WebGL material shader. Extruded
    3D type.
  - Each has a CONFIG block, a still state for no WebGL, no script and reduced motion, and pauses off screen.
  - `find-sources.mjs` names the recipe for the theme, and one proposal uses it as its signature.
  - The reference covers the Blender to glTF and frame-sequence pipeline.

- Landing: redesigned with the plugin's own research run, set in one genre from the atlas (Swiss-German technical).
  - It replaces the dev-tool template look: numbered eyebrows, terminal windows, tab widgets, the canvas hero, and
    cream with orange.
  - The page went from 11 sections to 6 and from about 15,300px to about 7,300px at 1440.
  - The run's figures are reconciled: 14 AI tells and 2 critical issues before; 41 references opened, 3 blocked;
    proposals scored 80, 82 and 82.
- `check-run.mjs`: the `<name>.compare.html` reports that `compare-ref.mjs` writes into `proposals/` no longer count as
  proposals, so a run with measured anchors passes the gate.

## 0.1.0-beta.5 (2026-11-30)

The skill now carries a designer's working knowledge, and checks it on the render.
- `references/styles.md`: a style atlas of 47 genres (movements and print history, editorial and luxury, regional
  traditions, digital eras, the contemporary web). Each entry gives the words people use for it, what it reads as, its
  type with free Google Fonts stand-ins, grid, colour, image treatment, motion, who to study, query seeds, and the
  costume to avoid. `style-match.mjs "<words>"` finds the entries for a request such as "a 90s rave flyer".
- `references/craft.md`: typesetting values with the CSS for each (measure, leading, tracking, scale, `text-wrap`,
  figures, optical sizes, punctuation), grid systems, colour by role and proportion in OKLCH, image art direction (shot
  list, one ratio system, crops, one light), motion choreography, and the production pass.
- `references/critique.md`: five tests (squint, thumbnail, grayscale, swap, five seconds), a scored crit rubric with
  evidence per line, how to write critique like a creative director, and how to present the run.
- `check-type.mjs`: reads the rendered line boxes and flags one-word last lines on headings, runts, measure,
  leading, rag, capitals tracking, a flat or uneven type scale, small body text, too many families, and typewriter
  punctuation. Exit 1 on a major finding.
- `squint.mjs`: blurs a render, rings the three strongest focal zones, and warns when nothing dominates.
- `build-case-study.mjs`: writes `case-study.html`, the run as a portfolio case study (brief, research wall,
  directions, system specimens, before and after, decisions), with chapters only from files that exist.
- SKILL.md, `verify.md` and `final-response.md` route to all of the above. Tests for each tool.

Landing: the style atlas section shows six full genre pages the skill built (Swiss, acid rave, Art Deco, editorial
magazine, Japanese minimal, luxury fashion), each for an invented client with credited public-domain or Creative
Commons photographs, in `site/samples/atlas/`. Each shot links to its page.

## 0.1.0-beta.4 (2026-11-30)

Landing page rebuilt from scratch, same content. Warm paper with one rust accent and two dark bands (the trailer and
install). The hero frame steps through the page before the run and the three proposals. The proposals have a compare
slider with pins tied to their notes. How it works is a step line and a sources-to-ledger diagram. The modes and the
run folder are tabs. Install blocks for Claude Code, Codex, Cursor and any other agent each have a Copy button.
Smooth scrolling with Lenis. Nothing moves under reduced motion. Checked at 1440 and 390: no critical audit findings.

Hardening: a fallback for every external dependency, and safer inputs and outputs.
- Engine ladder for `inspect-ref`, `compare-ref`, `screenshot` and `audit-ui`: Playwright, then the system browser
  over DevTools, then its headless command line (Node 20 and 21), then a static read of the HTML and CSS with no
  browser. Each run names its engine, every fallback and its reason, and what it could not measure. `compare-ref`
  skips and lists the checks a lower rung cannot run. `DRC_ENGINE` forces a rung; `DRC_BROWSER` picks the browser.
- `inspect-ref` now sees scroll-driven motion that scripts write every frame (GSAP ScrollTrigger, Lenis, Framer):
  elements whose transform or opacity change while scrolling are recorded as `ScrollDriven`.
- Timeouts on every request and navigation, one retry for transient failures, never for 401/403/429 or bot checks.
- Browsers are killed and temporary profiles removed on exit, Ctrl+C and errors; tests clean up their own folders
  (runs used to leave hundreds of `drc-*` folders in the system temp folder). Live measurements no longer sit 45
  seconds on a leftover timer before exiting.
- Only http, https and file URLs are opened; `--name` and reference ids cannot hold paths; nothing is written outside
  `--out`. Full disks and other write errors are reported in one plain line, without a stack trace.

Match mode, the plugin's edge. Agents given a reference usually return something "inspired by" it. Match mode
rebuilds what the reference shows, measured rather than guessed:
- `inspect-ref.mjs` measures a live reference at 1440 and 390: an entrance and a scroll filmstrip, every text style
  and the style of each role, colours, radii, shadows, sections and their padding, gaps, container, content edges,
  grids, running and scroll-started animations with their durations and curves, declared transitions, and the motion
  libraries in use. Newsletter popups, discount modals and cookie banners are closed or hidden first. A login wall or
  bot check is recorded as blocked and never retried.
- `compare-ref.mjs` measures the build the same way, scores the match from 0 to 100 (threshold 80) and writes a
  side-by-side page with every check.
- A `match` mode (`references/match.md`, `templates/match-spec.md`): collect, look, find relatives (the creator's
  other work, the live product behind a Mobbin or Dribbble shot, the component in a licensed library), spec element by
  element, build, compare. Its gate needs a filled match spec and a passing or explained compare.
- The reference's structure, type scale, spacing and motion are rebuilt; its logo, artwork, photographs and words
  are never taken. Code comes only from libraries whose licence allows it.

Anchored proposals. Proposals imagined from a list of "designed" devices read as AI-made. Every art-direction card
now names an **anchor**, one real shipped reference the proposal is built to. When the anchor is measured, the gate
needs `proposals/<x>.compare.json` at 70 or more. The craft list of stamps, perforated tickets, circle crops and
giant numerals is gone; `art-direction.md` now lists them as tells that need a reason.

Full-page renders without Playwright: the system-browser session captures beyond the viewport, keeping 100vh at one
screen.

Samples: the three Halden proposals were rebuilt, each to one measured live roaster site found on Mobbin.

Landing page:
- A new hero: the default page and the three proposals dealt onto a stage, with one line on what the plugin does.
  Copy that explained the obvious is gone.
- Motion on every section, tuned to feel smooth rather than mechanical. Scroll-linked motion (the hero drifting
  apart, the trailer, the panels' parallax, the page progress line) glides after the scroll with a short damped
  follow, so wheel steps never show as jumps. Content enters once, quickly, when it reaches the viewport: headings
  rise word by word out of their own masks, text and lists follow in short staggers, panels settle from a slight
  scale, the AI-tell sticker stamps on, the time-per-depth bars draw in order, and the install commands wipe on, each
  within about 0.7 seconds on an expo ease. The trailer is a quarter shorter, and its final score stays on screen as
  it hands over to the proposals. Under reduced motion nothing moves and nothing waits; without the script nothing is
  hidden.
- The share image is now a frame from the trailer, with absolute share tags and a canonical link.

## 0.1.0-beta.3 (2026-11-29)

Art direction, the step that was missing. A page can pass every check and still read as a clean template. This
release adds the graphic designer's pass between the spec and the proposals:
- `references/art-direction.md` and `templates/art-direction.md`: one card per proposal with a concept built from a
  fact (not adjectives), a graphic device made for the business that carries information, type with real scale
  contrast, colour assigned to meaning, what the images show and where they come from, the one deliberate break in
  the grid, the signature moment, at least three inspected references, and a critique written after the first
  render beside the strongest references.
- Gate: research and redesign runs need `art-direction.md` with a filled card per proposal. It fails a concept that
  is only adjectives, an empty field, a critique under 20 characters, or fewer than three inspected references.
- New render check `flat-first-screen`: the first screen has no picture of real size and no type at least three
  times the body size.
- The button-look count no longer counts toggles, tabs and disclosure buttons (`aria-pressed`, `role=tab`,
  `aria-expanded`) as action buttons.
- The three proposals must differ in concept first: one built on the product, one on a fact, one on how people choose.

Landing page:
- A scroll-driven trailer between the hero and the run: six scenes on a pinned, letterboxed stage with a
  timecode (the default page, its AI tells stamped on with the score counting to 14, 41 references flying into a
  ledger, the art-direction card writing itself and stamped, the three proposals dealt out, the score falling to 0).
  Under reduced motion only opacity changes. The hero drifts apart as it scrolls away, and section headings rise in.
- The run section is now interactive: switch between the three proposals, drag to compare with the original, numbered
  pins tied to notes that cite the references, a whole-page view that scrolls both pages together, a phone view, and
  a measured comparison of type, colour, graphic device, AI-tell score and audit findings.
- The three Halden proposals were rebuilt with the art-direction step (the roast docket, the label, pick by taste)
  and are published as live pages under `site/samples/halden/` with their cards. Each scores 0 on the AI-tell scan
  (the original scores 14) and has 0 critical audit findings at 1440, 768 and 390.

## 0.1.0-beta.2 (2026-11-29)

Taste rules, from a study of a design-taste skill:
- The brief now has a **Fact sheet** (what it is, who buys it, the alternative, the real difference, sourced numbers, odd true details, one honest limit, the main action) and a **Voice card** (register, person, house words, never-words). Generic copy comes from missing facts, so headlines must use one. The **rival-name test**: a line that still reads true with a competitor's name in it says nothing. The gate fails research and redesign runs whose brief leaves these empty.
- **Waivers replace free-text excuses.** A critical audit finding is fixed, or waived in `RUN/waivers.json` with the check, the target and a reason of 12 characters or more. At most five per run.
- New render checks: content hidden until a script reveals it, no main action in the first screen, more than three button looks, more than four corner radii, heading levels closer than 1.25x, and text starting on more than three left edges in one section.
- New AI-tell checks: decorative effect components (spotlights, beams, meteors, shimmer buttons), stock sentence frames ("where X meets Y"), placeholders (lorem ipsum, `href="#"`, bracketed copy), unsourced proof figures, stock names, fade-in on scroll, and overused fonts. "Explore", "Discover", "Read more" and "Click here" count as generic calls to action.
- Spec rules: one button pair, one radius family, one card recipe; motion in three layers only (entrance, feedback, at most two signature moments), each with a reason and a still state; the main action visible in the first screen. The gate warns when every proposal uses the same primary font.

Component sources:
- `references/component-sources.md`: Aceternity UI, ObsidianUI, BoardUI, transitions.dev, HorizonX and Bencho, with what each is for, how code is offered and its licence. Used as references for components and motion, and checked before building a missing component. Paid assets only with a licence the user owns. The decision map has a "Code source and licence" column.

Fixes found by running the plugin on its own landing page:
- The audit no longer counts a visually hidden skip link as a 1x1 tap target.
- The AI-tell scan resolves `var(--font-…)` before deciding a page uses only default fonts.

Landing page:
- `site/`: a static page with a real before and after run, real tool output and install steps. Deployed to GitHub Pages and Vercel.

Faster:
- Depth tiers. "quick", "fast" or "cheaper" in the request runs a smaller round: 5 to 8 references studied, two proposals, one correction cycle. A minimal prompt still gets the deep run. The agent states the expected time and cost before it starts.
- `capture-refs.mjs` captures a list of image or page URLs in parallel. It reads `og:image` from pages, records refused fetches as blocked, and writes the ledger entries. `annotate-refs.mjs` records what the agent saw, and marks an entry inspected only when it has a saved image and a note. Every earlier live run had written its own fetcher and ledger builder.
- `references/fanout.md`: a ready brief for one research subagent per source. Each subagent writes its own shard, so parallel subagents never overwrite each other.

Checked by the tools, not by eye:
- `screenshot.mjs` audits every local render automatically and prints the critical findings. The audit logic moved to `lib/audit.mjs`, shared with `audit-ui.mjs`.
- Gate: every proposal needs its audit file. A critical finding fails the run unless it is fixed or waived. The bundled example's proposal B had label text at 4.21:1; it is fixed.

Remembered across sessions:
- `design-system.md` now carries a `json` tokens block (colors, fonts, scale).
- `check-system.mjs` lists every color and primary font family in the code that the tokens do not declare, with file and line.
- `remember.mjs` writes a short block into `CLAUDE.md` and `AGENTS.md`. It tells later sessions to read `design-system.md` before any UI change. It replaces its own block in place and leaves the rest of the file alone.
- Gate: a redesign needs filled tokens, the pointer, and `final/system.json` with no drift. Audit mode reports drift when a design system exists.

Other:
- README rewritten for first-time readers.

Earlier in this release:
- New `audit` mode: a two-minute path with no web research and no edits. It renders the page, runs the scans and writes a ranked `report.md`.
- New `audit-ui.mjs`: renders a page at 1440, 768 and 390 and checks WCAG 2.2 AA basics and layout. It reports contrast, horizontal overflow, missing alt text and labels, unnamed controls, zoom blocking, lang, heading order, touch targets, removed focus outlines and missing reduced-motion. Run on earlier live-run proposals it found 1.07:1 text and 463px of mobile overflow that eyeballing had missed.
- Gate: a redesign needs `final/audit.json` with every critical finding fixed or waived, and a `design-system.md` in the project root.
- Proposals are audited before the user sees them.
- New `templates/design-system.md` and `references/product-patterns.md` (what each kind of page must do, with query seeds).

## 0.1.0-beta.1 (2026-11-24)

First public beta.

- Skill `design-research-check`. It infers the brief and records a baseline, then:
  - researches Pinterest, Behance, Dribbble, Cosmos and your own boards;
  - inspects the saved images and extracts concrete elements;
  - synthesizes directions and renders two or three proposals;
  - implements the chosen direction and verifies it;
  - ends with a completion gate.
- Modes: `research` and `review` (never edit the app), `redesign`, `preview-first` and `auto`.
- Evidence ceilings A, B and C, so the agent never claims more than it actually saw.
- Zero-dependency Node helpers:
  - `detect-capabilities`, `new-run`, `save-image`, `screenshot`;
  - `merge-shards`, `validate-ledger`, `check-claims`, `scan-outbound`;
  - `build-board`, `detect-slop`, `build-compare`, `check-run`, `build-standalone`.
- Packaging for Claude Code, Codex (Agent Plugins) and Cursor, plus a standalone prompt for other agents.
- 110 tests, including CLI, adversarial and prompt-injection cases. Live results are in `docs/STATUS.md`.
