# Design system: the landing page (site/)

Source of truth for the look of `site/index.html`. Earlier versions were a Swiss-German specimen (rejected as too minimal), loud colour fields (rejected as basic) and a dark product-cinema page (rejected as AI slop). This version comes from run `20261206-2019-landing-scroll-story`: eight live sites measured for scroll storytelling, built to the numbers of S08.

When a section needs something this file does not cover, extend this file in the same change.

To check for drift, run:
`check-system.mjs design-system.md index.html assets/site`
It lists any colour or font family in the code that is not declared below.

## Direction
**The run, drawn.** Warm paper, large confident type, the plugin's real output shown big. The page tells one story: a run, in five steps, drawn as an isometric plane that builds as you scroll and that you can turn. Motion follows the story and the reader's input; it never decorates.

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
- **Instrument Sans** for everything but code: h1 72px weight 700, line height 1, tracking -0.04em; h2 48px 500; h3 26px 500; running text 18 to 20px at 1.45 to 1.5.
- **Fragment Mono** only for the install commands. Monospace stays under 15% of the page's text (`check-type.mjs` flags more).
- Headlines are one sentence in two tones: the lead in `ink`, the continuation in `mute`.
- Each heading level is at least 1.25x the next.

## Spacing and layout
- Container 1200px (`width: min(100% - 80px, 1200px)`), 24px gutters on phones. Sections 160px apart, 112px on phones.
- The story is a two-column pin: text on the left, stage on the right; on phones the stage sits above the text. The samples section is not pinned.
- Seven sections, each one job: hero, story, before and after, samples, depth, install, footer.

## Components
- **Button**: pill, 48px high, 15px/500. Primary `ink` with `paper` text; secondary outline. One primary per screen.
- **Tag**: small pill on the drawing: white, flare (tells, the pick) or ink (checks).
- **Radii**: 12px images and small cards, 16px large media, 28px the plane and the install band, pills for buttons and tags, 50% for circles.
- **Story drawing**: a 560px plane in CSS 3D (`rotateX(56deg) rotateZ(-40deg)`); each piece has `data-s` (its step), `data-d` (delay) and `data-o` (when it leaves); the script sets `--t` from scroll.
- **Compare**: a scrolling frame holding the before page and three proposals at full length; scrolling inside it moves every page by the same fraction of its own length, a flare meter on the right shows where you are, and a "Scroll inside" chip and the tell stamps leave at the first scroll. One range input sets the line; a 2px flare line and a 48px flare knob; five stamps land once. Above it, a tab row (thumbnail, letter, name, fonts and score) picks the proposal; the new one wipes in from the right in 800ms. In view, the line sweeps from 88% to 50% once, then the tabs play A, B, C with a 5s flare bar, paused under the pointer and stopped for good by any click, key or drag.
- **Samples X-ray**: a tab row of four samples (name, kind of work, typefaces, the way a foundry captions work in use), a live sample page in a scaled frame (Desktop 1440 or Phone 390), and three toggles: Grid, Type, Decisions. The frame's own script (`assets/xray/xray.js`) measures the page and posts the numbers back; the card on the right only draws them: each decision with its measured values and a check or a cross, the type styles found, colour pairs with contrast, and the references. A State menu appears for samples that declare states. The X-ray draws in `flare` and `ink` only. Nothing in the read-out is typed by hand except the decisions' wording and the reference list.
- **Story hover**: with a fine pointer the plane leans up to 6 degrees toward the pointer, the piece under it lifts 28px and its tag turns ink. Drag still turns it further.
- **Scroll stops**: one snap point per step in the story section (`scroll-snap-type: y proximity`), so a slow scroll settles on a step; never under reduced motion.
- **Depth chooser**: on a `paper-2` band. A radiogroup with an ink thumb that slides to the pick; four ruled read-outs that roll in on change; a card with a time bar on a 0 to 30 minute scale, 50 reference dots that fill in a wave (solid: always opened; ring: when found), and the proposal pages it would render (dashed when it may be two or three).

## States and motion
- Links: underline in `line`, `ink` on hover. State changes 150ms; movement 400 to 600ms; one curve `cubic-bezier(0, 0, .2, 1)`.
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
