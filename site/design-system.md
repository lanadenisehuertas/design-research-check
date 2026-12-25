# Design system: the landing page (site/)

Source of truth for the look of `site/index.html`. Earlier versions were a Swiss-German specimen (rejected as too minimal), loud colour fields (rejected as basic) and a dark product-cinema page (rejected as AI slop). This version comes from run `20261206-2019-landing-scroll-story`: eight live sites measured for scroll storytelling, built to the numbers of S08. Run `20261210-1415-landing-3d-inspo` measured eight more live sites with 3D and motion work and added the measuring box, the step numeral, the framed stage, the standing sample cards and a lighter two-tone headline (built to R08).

When a section needs something this file does not cover, extend this file in the same change.

To check for drift, run:
`check-system.mjs design-system.md index.html assets/site`
It lists any colour or font family in the code that is not declared below.

## Direction
**The run, drawn and measured.** Warm paper, large confident type, the plugin's real output shown big. The first screen measures its own headline and prints the numbers, because measuring is what the plugin does. The page tells one story: a run, in five steps, drawn as an isometric plane that builds as you scroll and that you can turn. Motion follows the story and the reader's input; it never decorates.

## Tokens
Use only these, through the CSS custom properties in `assets/site/site.css`.

```json
{
  "colors": {
    "paper": "#f3f2ef",
    "paper-2": "#e8e6e1",
    "card": "#ffffff",
    "ink": "#121212",
    "ink-2": "#57544f",
    "mute": "#8b8882",
    "line": "#d9d6cf",
    "flare": "#ff5b1f",
    "flare-ink": "#b43a0e",
    "band": "#1d1d1c",
    "band-line": "#2e2d2b",
    "band-text": "#c9c6bf",
    "band-mute": "#8e8b84",
    "band-head": "#9a978f",
    "band-link": "#5a5852"
  },
  "fonts": {
    "display": "Instrument Sans",
    "sans": "Instrument Sans",
    "mono": "Fragment Mono"
  }
}
```

### Roles
- **paper**: the page. **paper-2**: segmented controls, empty dots. **card**: the plane, cards, tags.
- **ink**: text, primary buttons, the install band. **ink-2**: second-tone text and body copy. **mute**: large inactive list items only (24px and up).
- **line**: hairlines and card outlines.
- **flare**: what is wrong (tells), what is picked (proposal A, the active step), the drag line. Never body text. **flare-ink**: flare as text on paper.
- **band** colours: only inside the install band.

## Contrast pairs
| Pair | Ratio |
|---|---|
| ink on paper | 16.7:1 |
| ink-2 on paper | 6.7:1 |
| mute on paper (24px and up only) | 3.2:1 |
| flare-ink on paper | 5.3:1 |
| ink on flare | 6.0:1 |
| paper on ink | 16.7:1 |
| band-text on ink | 11.0:1 |

## Type
- **Instrument Sans** for everything but code: h1 72px weight 500, line height 1.08, tracking -0.055em; h2 48px 500; h3 26px 500; running text 18 to 20px at 1.45 to 1.5; the story's step numeral 168px 500 in `mute` (96px under 1000px wide, 72px on phones).
- **Fragment Mono** only for the install commands. Monospace stays under 15% of the page's text (`check-type.mjs` flags more).
- Headlines are one sentence in two tones: the lead in `ink`, the continuation in `mute` (the hero too: "done before the code." in `mute`).
- Each heading level is at least 1.25x the next.

## Spacing and layout
- Container 1200px (`width: min(100% - 80px, 1200px)`), 24px gutters on phones. Sections 160px apart, 112px on phones.
- The story is a two-column pin: text on the left, stage on the right; on phones the stage sits above the text. The samples section is not pinned.
- Seven sections, each one job: hero, story, before and after, samples, depth, install, footer.

## Components
- **Mark**: a solid `ink` square behind an outlined `ink` square with a `flare` dot in it. Beside the name in the header; on a `paper` tile for `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` and the plugin's `assets/icon.png` (drawn in `assets/icon.svg`).
- **Button**: pill, 48px high, 15px/500. Primary `ink` with `paper` text; secondary outline. One primary per screen.
- **Tag**: small pill on the drawing: white, flare (tells, the pick) or ink (checks).
- **Radii**: 4px labels, tags, stamps and the measuring label; 12px images, small cards and sample tabs; 16px large media; 28px the plane, the story stage, the depth band and the install band; pills only for buttons and segmented controls; 50% for circles.
- **Measuring box**: a 1.5px `flare` outline, four 9px `card` square handles with a 1.5px `flare` edge, and a label in `ink` on `flare` (4px radius, 13px 600, 11px on phones). On the headline it wraps one word and the script writes the headline's computed size, line height, weight and family into the label; on the top page of the hero stack it marks that page's measured grid. Draws once: outline 600ms, then handles and label 300ms. Under reduced motion it is drawn from the start.
- **Hero stack** (mix of the run's proposals, from wabi.ai, R01): the four sample pages, 300px wide at most (a quarter of the viewport less 140px), land as a pile tilted back 24 degrees at 1.3x, then fan into a row 24px apart as the stack scrolls from 85% to 35% of the viewport; captions (sample, site it was built to, score) appear over the last fifth of the fan and the scores count up once. Phones keep the pile; reduced motion, no script and Pause motion show the finished row.
- **Step strip** (from proposal C): five line drawings of the steps in `ink` with `flare` accents, in a ruled row under the stack (a list on phones); each one jumps to its step of the story.
- **Story stage**: a 1px `line` frame with a 28px radius (none on phones) and the step numeral at top left, which changes with the step (400ms roll).
- **Sample tabs**: standing cards in `card` with a `line` outline, tilted back 16 degrees at rest; the picked one stands up with a 2px `ink` outline; flat on phones and under reduced motion.
- **Story drawing**: a 560px plane in CSS 3D (`rotateX(56deg) rotateZ(-40deg)`); each piece has `data-s` (its step), `data-d` (delay) and `data-o` (when it leaves); the script sets `--t` from scroll.
- **Compare**: a scrolling frame holding the before page and three proposals at full length; scrolling inside it moves every page by the same fraction of its own length, a flare meter on the right shows where you are, and a "Scroll inside" chip and the tell stamps leave at the first scroll. One range input sets the line; a 2px flare line and a 48px flare knob; five stamps land once. Above it, a tab row (thumbnail, letter, name, fonts and score) picks the proposal; the new one wipes in from the right in 800ms. In view, the line sweeps from 88% to 50% once, then the tabs play A, B, C with a 5s flare bar, paused under the pointer and stopped for good by any click, key or drag.
- **Samples X-ray**: a tab row of four samples (name, kind of work, typefaces, the way a foundry captions work in use), a live sample page in a scaled frame (Desktop 1440 or Phone 390), and three toggles: Grid, Type, Decisions. The frame's own script (`assets/xray/xray.js`) measures the page and posts the numbers back; the card on the right only draws them: each decision with its measured values and a check or a cross, the type styles found, colour pairs with contrast, and the references. A State menu appears for samples that declare states. The X-ray draws in `flare` and `ink` only. Nothing in the read-out is typed by hand except the decisions' wording and the reference list.
- **Story hover**: with a fine pointer the plane leans up to 6 degrees toward the pointer, the piece under it lifts 28px and its tag turns ink. Drag still turns it further.
- **Scroll stops**: one snap point per step in the story section (`scroll-snap-type: y proximity`), so a slow scroll settles on a step; never under reduced motion.
- **Depth chooser**: on a `paper-2` band. A radiogroup with an ink thumb that slides to the pick; four ruled read-outs that roll in on change; a card with a time bar on a 0 to 30 minute scale, 50 reference dots that fill in a wave (solid: always opened; ring: when found), and the proposal pages it would render (dashed when it may be two or three).

## States and motion
- Links: underline in `line`, `ink` on hover. State changes 150ms; movement 400 to 600ms; one curve `cubic-bezier(0, 0, .2, 1)`.
- Hero entrance: headline words rise and unblur in 500ms, 60ms apart; lead and buttons follow from 240ms; the stack's pages rise 900ms from 360ms, 120ms apart; the measuring box draws at 800ms. Targets are at least 44px high for buttons and caption links, 24px for links inside the X-ray read-out.
- Focus: 2px flare outline, offset 3px.
- Motion is scrubbed by scroll (reversible) or driven by input. No one-shot fade on every block, no endless loop.
- Under `prefers-reduced-motion` and without script, the story steps stack open, the drawing shows its finished state and every plate is shown.

## Do
- Show the plugin's real output, big.
- Tie every moving part to a fact in the story.
- Give every scroll moment a click, key or drag that does the same thing.

## Do not
- No monospace labels outside code. No fake window chrome. No stat strips.
- No new colours or fonts outside the tokens above.
- No glow, gradients, glass or background grids.
