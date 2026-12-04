# Design system: the landing page (site/)

Source of truth for the look of `site/index.html`. Earlier versions were a Swiss-German specimen (rejected as too minimal) and loud cobalt and yellow colour fields (rejected as basic). This version comes from runs `20261203-1813-landing-loud` (direction) and `20261204-1115-landing-improve` (type, grid, radii and motion measured on reference L01 and matched at 98/100).

When a section needs something this file does not cover, extend this file in the same change.

To check for drift, run:
`check-system.mjs design-system.md index.html assets/site`
It lists any colour or font family in the code that is not declared below.

## Direction
**Dark product cinema.** One near-black field for the whole page. The product is shown working inside framed windows: the first screen is the Halden run, before and after, with a drag line. Headlines are one sentence in two tones. Structure comes from hairline rules, not boxes or colour fields. One flare accent marks what is wrong or what to do.

## Tokens
Use only these, through the CSS custom properties in `assets/site/site.css`.

```json
{
  "colors": {
    "field": "#08090a",
    "raised": "#131315",
    "line": "#26262a",
    "line-2": "#34343a",
    "text": "#f2f1ed",
    "mute": "#8d8f96",
    "flare": "#ff5b1f"
  },
  "fonts": {
    "display": "Inter Variable",
    "sans": "Inter",
    "mono": "Fragment Mono"
  }
}
```

### Roles
- **field**: the page; text on flare.
- **raised**: window bodies.
- **line**: hairline rules, cell borders, table rows.
- **line-2**: window borders, link underlines, code line numbers.
- **text**: headlines, lead sentences, values.
- **mute**: the second tone of every headline, body copy, labels, terms in spec lists, the grey "54".
- **flare**: failure counts, the drag line and knob, stamp edges, the install button, the active tab, new genres in the index. Nothing else.

## Contrast pairs
| Pair | Ratio |
|---|---|
| text on field | 17.9:1 |
| mute on field | 6.1:1 |
| flare on field | 6.3:1 |
| field on flare | 6.3:1 |
| text on raised | 16.8:1 |
| mute on raised | 5.7:1 |

## Type
- **Inter** (declared as "Inter Variable", then "Inter") for display and body: h1 64px weight 510, h2 48px 510, h3 20px 590, body and lead 15px at 1.6. Tracking -0.022em on h1 and h2, -0.012em on h3, -0.011em on body. Ledger figures up to 64px; the atlas count up to 280px.
- **Fragment Mono** for labels, paths, file names, spec lists and code, 11–14px.
- Headlines are sentences in two tones: the lead in `text`, the continuation in `mute`, same size.
- Each heading level is at least 1.25x the next: 64, 48, 20, 15.

## Spacing and layout
- Container 1344px with 56px padding, so text starts 104px from the edge at 1440 (20px padding on phones). 12-column grid, 24px gutter.
- 8px is the gap inside stacks and cells.
- Sections are 160px apart (112px on phones). Each opens with a label row: a hairline, the section name left in `text`, a fact right in `mute`.
- Columns of figures and steps are split by 1px vertical rules in `line`, never boxed.

## Components
- **Window**: `raised` body, 1px `line-2` border, 10px radius, a soft drop shadow, 38px title bar with three outline dots and a mono path. Every render on the page sits in one.
- **Compare**: one `input[type=range]` over two stacked renders in the hero window; a 2px flare line and a 44px flare knob. Five stamps (field ground, flare edge and square) land on the before page when it scrolls into view.
- **Button**: flare fill, field text, pill (9999px), 36px high, 13px text. One per page (install). Other actions are text links.
- **Ledger**: four columns, figures in Archivo 600, captions in `mute`.
- **FIG drawing**: isometric line drawing, 1.25px strokes in `text`, `mute` for the ground, `flare` for the one thing the step decides. Mono "FIG 0.n" above.
- **Spec list**: two-column mono `dl`, terms in `mute`, values in `text`.
- **Cell grid**: genres in cells sharing 1px `line` borders, 6 columns (3 at tablet, 2 at phone), number and group in mono above the name.
- **Code window**: window with a tablist (Claude Code, Codex, Cursor), line numbers in `line-2`, copy button top right. Without script all three panels show, each with a heading.

## States
- Links: underline in `line-2`; on hover the underline takes the text colour. Colour transitions are 120ms on cubic-bezier(.25,.46,.45,.94). No smooth scrolling.
- Focus: 2px flare outline offset 3px.
- Motion: one 600ms rise on the H1 and lead; the stamps landing; the drag line. Transform and opacity only. Under `prefers-reduced-motion` there is no rise and the stamps are shown.

## Do
- Show the plugin's real output large, in windows.
- Keep every headline to one sentence with a figure or a file name in it.
- Use rules for structure.

## Do not
- No second field colour, no colour-block sections.
- No glow, blur, gradients or glass.
- No fade-in on every block on scroll.
- No new colours or fonts outside the tokens above.
- No numbered eyebrows on sections.
