# design-research-check

**A skill for coding agents (Claude Code, Codex, Cursor) that makes them research real design work before they redesign your site, and then checks the result in a browser.**

Free and MIT-licensed. Public beta. [See the landing page](https://lanadenisehuertas.github.io/design-research-check/) for a real run and its output.

| Before: what the agent made on its own | After: one of three art-directed proposals |
|---|---|
| ![A generic coffee shop page: purple gradient hero, emoji icons, three equal cards](site/img/run/fold-before-720.webp) | ![The same shop after a run: Roast Tuesday, Ship Wednesday in condensed capitals beside the roaster, with a red rubber stamp](site/img/run/fold-a-720.webp) |

All three proposals are live: [the packshot](https://lanadenisehuertas.github.io/design-research-check/samples/halden/a.html), [the roast day](https://lanadenisehuertas.github.io/design-research-check/samples/halden/b.html) and [the corner roastery](https://lanadenisehuertas.github.io/design-research-check/samples/halden/c.html). Each is built to one real roaster site found on Mobbin and measured, and scores 82, 82 and 80 against it. Their [art-direction cards](site/samples/halden/art-direction.md) and [match specs](site/samples/halden/match) show how.

## The problem

Asked to "make it look better", coding agents guess, and they guess the same things: purple gradients, emoji icons, three equal cards, "Elevate your experience". Give them a reference picture or a link and they come back with something loosely "inspired by" it: the same mood, a different page. Nothing checks the result, and the next session forgets what was decided.

## Its edge: it rebuilds what the reference shows

Give it a link or a screenshot and say "make it like this". It opens the reference in a real browser and measures it: every text style and role, spacing, radii, grid, sections, and the motion (an entrance filmstrip, a scroll filmstrip, and each animation's duration, delay and easing, plus the scroll library behind it). It looks for what the reference leaves out (the creator's other work, the live product, the same pattern on Mobbin, Behance, Dribbble or Cosmos, the same component in a component library), plans the build element by element, builds it with your content, then measures the build the same way and scores the match out of 100. Each miss is fixed or explained.

```
/design-research-check:design-research-check make our hero exactly like https://example.com, including the scroll animation
```

Your words, photographs, logo and brand colours stay yours. It never copies a reference's logo, artwork, photography or copy, and takes component code only from libraries whose licence allows it.

## It works like a designer, not a template

Most agents know one look. This skill carries the knowledge a senior designer brings to a brief, and checks it on the render:

- **60 genres, by name.** Swiss, Bauhaus, Constructivism, Art Deco, Memphis, risograph, 3D portfolio and WebGL showcase, avant-garde type, illustrative editorial, soft 3D clay, photomontage, generative art, editorial magazine, quiet luxury, Japanese minimal, Y2K, Frutiger Aero, vaporwave, brutalist, neo-brutalist, acid rave, dark academia, data-dense terminal, liquid glass, scrapbook portfolio and more. Say "like a 90s rave flyer" and `style-match` finds the entry: what the genre is really about, the grid, the type (with free stand-ins), the colour logic, the image treatment, the motion, who to study and what to search. Each entry also names the costume, the props that make a page look like a parody of the style.

Four sample pages the skill built, each to the measurements of a real site it opened in a browser, live with an **X-ray**. For each one, `inspect-ref` measured the anchor site (type scale, spacing, radii, layout, motion), the page was built to those numbers with its own content, and `compare-ref` scored the result against them. Open a page and press X-ray (bottom right): it draws the column grid, labels every text block with its font, size and line height, shows contrast on hover, and checks each design decision against the element it names. The numbers are read from the page in your browser, not written up afterwards. The clients are invented; the photographs are credited Unsplash images.

| | | | |
|---|---|---|---|
| [![Casa Graça, a hotel home page: a Lisbon street photograph with a booking bar over its lower edge](site/assets/samples/casa-graca-720.webp)](https://lanadenisehuertas.github.io/design-research-check/samples/casa-graca/)<br>**Casa Graça** · hotel, built to The Hoxton, 88/100 | [![Brine, a magazine issue page: a vermilion field with a 3D cover of issue 9](site/assets/samples/brine-720.webp)](https://lanadenisehuertas.github.io/design-research-check/samples/brine/)<br>**Brine** · magazine issue, built to Apartamento, 82/100 | [![Hinge, a product page: an orange desk lamp on grey with a serif headline](site/assets/samples/hinge-720.webp)](https://lanadenisehuertas.github.io/design-research-check/samples/hinge/)<br>**Hinge** · product page, built to Ember, 82/100 | [![Brightside, a dark dashboard for a community solar co-op](site/assets/samples/brightside-720.webp)](https://lanadenisehuertas.github.io/design-research-check/samples/brightside/)<br>**Brightside** · dashboard, three states, built to Plausible, 70/100 |

Scores are out of 100 against the anchor's measured numbers, with free stand-ins for its licensed fonts; the threshold is 70. Each sample also has a working part made for its business: a live booking total, a cover that turns under the pointer, an arm diagram that recalculates the light, a chart that redraws per measure.

- **Typesetting, measured.** `check-type` reads the rendered lines: one-word last lines on headings, measure over 75 characters, cramped leading, a flat type scale, straight quotes, double hyphens, untracked capitals, proportional figures in tables.
- **The squint test.** `squint` blurs the render and rings the three places the eye goes first. If the strongest pull is a decoration instead of the product or the headline, the hierarchy is wrong, and the run says so.
- **A crit, not a pat on the back.** Every proposal is scored on concept, hierarchy, scale contrast, tension, space, typographic colour, image direction and craft, with evidence for each score.
- **A case study at the end.** `build-case-study` turns the run into a portfolio page: the brief, the research wall, the directions, the type and colour system, before and after, and every decision traced to its sources.

## What this skill does instead

1. **Brief.** Reads your project and writes down the facts, the voice and what must stay. Specific copy comes from facts, so every headline has to use one.
2. **Research.** Looks at real work on Pinterest, Behance, Dribbble and Cosmos (and your own boards), plus six component libraries for how parts are built. Every reference it opened is logged with what it saw and its link.
3. **Art direction, then proposals.** Decides what each direction is about before writing any code, the way a graphic designer would: one idea built from a fact, something made for your business (a label, a stamp, a schedule, a spec table), type with real scale, colour with a reason. Then renders two or three proposals with your own content at desktop and phone widths, and compares each with the best references before you see it.
4. **Match a reference exactly** when you give one: measured, rebuilt element by element, scored against the build (above).
5. **Build and check.** Builds the one you pick, audits every render for contrast, overflow, labels and layout, scores the AI-default tells before and after, and saves the design system so later sessions keep it.

A short prompt is enough: "make this look premium". It works out the brief from your project and lists its assumptions so you can correct them.

## Quick start

**Claude Code**

```
claude plugin marketplace add lanadenisehuertas/design-research-check
claude plugin install design-research-check@design-research-check-marketplace
```

Then, in your project:

```
/design-research-check:design-research-check make this look premium
```

Other hosts (Codex, Cursor, any agent) are covered in [Install](#install).

## Pick how much you want

| You say | What happens | Time | Changes your code |
|---|---|---|---|
| "check this page for accessibility and UI problems" | **Audit.** Renders the page, scans it, writes a ranked list of problems with file and line. No web research. | about 2 min | no |
| "make this look premium" | **Redesign (quick, the default).** 5 to 8 references studied, two proposals in a live preview, then builds your pick. No subagents. | about 10 min (estimate) | yes |
| "make this look premium, go deep" | **Deep redesign.** 15 to 20 references studied, three proposals, then builds your pick. | 15 to 30 min | yes |
| "show me inspiration, don't change anything" | **Research only.** References, a board and proposals. | about 10 min (quick) | no |

Add "let me pick first" to any redesign and it stops after the proposals and waits for you. Name a theme ("copy from 90s rave flyers") and theme lock builds each proposal to a reference of that theme.

The agent says the expected time before it starts. Runs are lean by default ([`references/lean.md`](skills/design-research-check/references/lean.md)): contact sheets instead of one image at a time, short proposals, no subagents at quick. A deep run uses roughly $4 to $8 of usage.

## What you get

Everything lands in `design-research-check/<run-id>/` in your project:

- **`board.html`**: the references it studied, with notes on what each one contributes.
- **`art-direction.md`**: one card per proposal: the concept, the graphic device, type, colour, images, the signature moment and a critique against the references.
- **`proposals/`**: two or three directions, rendered at desktop and mobile widths.
- **`compare.html`**: your page before and after, side by side.
- **`case-study.html`**: the whole run presented as a portfolio case study, built only from the run's own files.
- **`references.json`**: every source, and whether it was actually looked at or only found.
- The brief, the design spec (each decision cites the references behind it) and a verification report.

After a redesign it also leaves two things in your project root:

- **`design-system.md`**: colors, fonts, spacing and component rules, with a machine-readable tokens block.
- **A short note in `CLAUDE.md` and `AGENTS.md`** telling future agent sessions to read `design-system.md` before touching the UI. That is what keeps the next page you add from drifting.

## How it checks its own work

- **Every render is audited automatically.** When the agent screenshots your page or a proposal, the same step checks contrast, horizontal scrolling, missing labels and alt text, zoom, focus styles and tap-target size at 1440, 768 and 390 px. A proposal with a critical problem cannot pass the final check. This exists because eyeballing failed: two earlier proposals shipped with 1.07:1 text and 463 px of sideways scroll that the agent had looked at and missed.
- **Drift is measured.** `check-system` lists every color or font in your code that `design-system.md` does not declare, with file and line.
- **AI-default tells are counted.** Purple gradients, gradient text, emoji icons, stock copy, three equal cards, decorative effect components, placeholders and similar defaults are scored before and after.
- **Taste rules are checked on the render.** One button style pair, a small radius family, a clear heading scale, the main action in the first screen, and no content hidden until a script reveals it. A first screen with no picture and no large type is flagged as a template.
- **Every proposal has an art-direction card.** The gate fails a card whose concept is only adjectives ("clean, modern, premium"), that leaves a field empty, or that cites fewer than three inspected references.
- **A completion gate** refuses to call a run done until every deliverable exists and the evidence rules hold. A critical finding is fixed, or waived in `waivers.json` with a written reason (five at most).

## Where references come from

- **For the look:** Pinterest, Behance, Dribbble, Cosmos, live sites and your own boards.
- **Models by job:** visual and design work runs on Opus 5.5 at high effort or higher; scouts on Haiku, mechanical fixes on Sonnet, scripts on no model. Table in [`references/models.md`](skills/design-research-check/references/models.md); `route.mjs <job>` prints it.
- **Usage cap:** every run is metered against a token cap by depth (quick 150k, standard 350k, deep 900k, estimated) and stops itself at 100 %. See [`references/lean.md`](skills/design-research-check/references/lean.md#budget-meter-hard-cap).
- **For craft rules:** [`references/ui-skills.md`](skills/design-research-check/references/ui-skills.md) distils the UI Skills catalogue ([ui-skills.com](https://www.ui-skills.com/)): removal test, type metrics, motion tokens, 3D material and scroll-world numbers.
- **For the theme:** about 90 niche sources in [`data/sources.json`](skills/design-research-check/data/sources.json): curated galleries, print and record-sleeve archives, regional galleries from Japan, Korea and China, type-in-use sites, motion and 3D showcases, and CC0 asset libraries. `find-sources.mjs "<theme>"` picks the ones for your theme.
- **For 3D and premium motion:** ten ready recipes in [`library/`](skills/design-research-check/library/) (product turntable, scroll camera path, Blender frame-sequence scrub, model-viewer with hotspots, CSS 3D package, scroll reveal, material shader, extruded type). Each has a still state for phones and reduced motion. See [`references/3d-motion.md`](skills/design-research-check/references/3d-motion.md).
- **For how parts are built and move:** [Aceternity UI](https://ui.aceternity.com/), [ObsidianUI](https://www.obsidianui.dev/), [BoardUI](https://www.boardui.com/), [transitions.dev](https://transitions.dev/), [HorizonX](https://horizonx.so/) and [Bencho](https://bencho.dev/). Components are restyled to your design system. Paid assets are used only with a licence you own. Details in [`references/component-sources.md`](skills/design-research-check/references/component-sources.md).

## What the agent can see

It tells you this up front:

- **A**: it can save images, look at them and render pages. Full run.
- **B**: it can look at images but cannot render. Proposals are not rendered.
- **C**: no image vision. Results are marked provisional.

Reading a page as text does not count as looking at it.

## Your own taste

Give it a Pinterest board, a Cosmos collection, Behance or Dribbble links, or a folder of screenshots. It uses those before searching. A private board needs your signed-in browser (for example Claude in Chrome) or a screenshot export.

## Install

| Host | Install | Invoke |
|---|---|---|
| Claude Code | the two commands in [Quick start](#quick-start) | `/design-research-check:design-research-check <request>` |
| Codex | `codex plugin marketplace add lanadenisehuertas/design-research-check`, then `codex plugin add design-research-check@design-research-check-marketplace`. Or copy `skills/design-research-check/` into `.agents/skills/`. | `$design-research-check` |
| Cursor | Customize, then "From GitHub Repository". Or copy `skills/design-research-check/` into `.cursor/skills/`. | `/design-research-check` |
| Any other agent | give it `adapters/standalone/operating-prompt.md` | ask in plain words |

If you have other design skills installed, a plain "the site looks generic" may go to one of them. Invoke this one by name to be sure.

Which hosts have actually been tested is in [docs/STATUS.md](docs/STATUS.md).

## Helper scripts

Node 20 or later, no dependencies, in `skills/design-research-check/scripts/`. The agent runs them; you can too.

| Script | Does |
|---|---|
| `audit-ui` | Render a page and check contrast, overflow, labels, alt text, zoom, focus and tap targets |
| `screenshot` | Capture a page at several widths, and audit it if it is local |
| `detect-slop` | List AI-default tells with file and line, with a before/after score |
| `check-system` | List colors and fonts in your code that `design-system.md` does not declare |
| `remember` | Write the `design-system.md` pointer into `CLAUDE.md` and `AGENTS.md` |
| `capture-refs` | Download a batch of reference images and write the ledger entries |
| `annotate-refs` | Record what the agent saw in each image |
| `check-run` | The completion gate |
| `style-match` | Find the genre entries in the style atlas that match the user's words |
| `check-type` | Check the rendered typesetting: widows, measure, leading, scale, tracking, punctuation, figures |
| `squint` | Blur a render and ring the three strongest focal zones |
| `build-case-study` | Turn a finished run into a portfolio case study page |
| `find-sources` | Rank the niche sources and motion recipes for a theme, with ready `site:` queries |
| `contact-sheet` | Put many references or renders on one image, so the agent looks once instead of nine times |
| `preview` | Live local preview of the proposals at desktop and phone size; your pick goes to `choice.json` |

Also: `new-run`, `save-image`, `merge-shards`, `validate-ledger`, `check-claims`, `scan-outbound`, `build-board`, `build-compare`, `detect-capabilities`, `build-standalone`.

Try two of them on any project:

```
node skills/design-research-check/scripts/detect-slop.mjs src/
node skills/design-research-check/scripts/audit-ui.mjs --url index.html
```

`audit-ui` only audits local pages unless you pass `--allow-remote`.

## Limits

This is a beta.

- Gallery sites often refuse automated access. How many gallery works get studied varies from run to run. The skill records refusals and never works around logins or bot checks.
- Tested live in Claude Code. Codex: install tested only. Cursor: not tested.
- The quick redesign time is an estimate, not yet measured in a live run.
- There is no measured comparison yet against the same agent without the skill.

## Develop

```
npm test
```

After changing anything in `skills/design-research-check/`, regenerate the standalone prompt (a test fails if it drifts):

```
node skills/design-research-check/scripts/build-standalone.mjs
```

`examples/skincare-fixture/` is a complete example run built from fixture data, not real research.

`site/` is the landing page: static HTML, no build step. `site/samples/halden/` holds the three live proposals; their photographs are Wikimedia Commons stand-ins credited in `credits.html`. `site/samples/casa-graca/`, `brine/`, `hinge/` and `brightside/` are the four X-ray samples; each credits its photographs on the page. `site/samples/atlas/` and `site/samples/product/quire/` hold the earlier samples, no longer linked from the landing page. `site/assets/xray/xray.js` is the X-ray the sample pages load; it is this repository's own code, under its MIT licence. The files in `site/assets/` come from a separate design kit and are not covered by this repository's MIT licence (see `site/assets/NOTICE.md`).

## License

MIT
