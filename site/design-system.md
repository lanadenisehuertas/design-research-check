# Design system: the landing page (site/)

Source of truth for the look of `site/index.html`. It was written from run `20261130-2010-landing-genre`, proposal A, "Specimen". The run is kept locally in `site/design-research-check/` and is not committed.

When a section needs something this file does not cover, extend this file in the same change.

To check for drift, run:
`check-system.mjs design-system.md index.html assets/site`
It lists any colour or font family in the code that is not declared below.

## Direction
Genre: **Swiss-German technical / type specimen** (atlas 20).

The page is set like a specimen sheet. Its measurements are the headline type ("41 references opened, 3 blocked, 0 forced"). It has a white field and an ink grotesk, and a hairline 12-column grid drawn behind the hero.

Red marks only measured values and failures. Rules separate items; there are no boxes.

Built to a Swiss foundry site (W01). Other references: an A0 grid poster (P02), a 1965 Swiss technical ad (C02) and a data studio page (D07).

## Tokens
Use only these, through the CSS custom properties in `assets/site/site.css`.

```json
{
  "colors": {
    "paper": "#ffffff",
    "ink": "#111111",
    "ink-2": "#333333",
    "grey": "#666666",
    "rule": "#9a9a9a",
    "hair": "#e2e2e2",
    "red": "#d4200f"
  },
  "fonts": {
    "sans": "Geist",
    "mono": "Geist Mono"
  }
}
```

### Roles
- **paper**: the page field.
- **ink**: text, rules, the primary button.
- **ink-2**: primary button hover only.
- **grey**: secondary text, nav links that are not current, captions.
- **rule**: link underlines.
- **hair**: the drawn grid and light rules.
- **red**: measured values and failures only. Examples: the AI-tell count, critical issues, the struck-through "3 blocked", measured time bars. Never use it for decoration, links or buttons.

## Contrast pairs
| Pair | Ratio |
|---|---|
| ink on paper | 18.9:1 |
| grey on paper | 5.7:1 |
| red on paper | 5.3:1; use it as text only at 16px or larger |
| paper on ink (button) | 18.9:1 |

## Type
- **Geist** for everything.
  - Hero figure: 400px desktop, 30vw tablet, smaller on phone.
  - Heading lines: 44–72px.
  - Body: 20–22px.
  - The hero figure is at least 6x the body.
- **Geist Mono** for tabular figures, data lists and captions.
- Weights are 400 and 500 only.
- Headings that are not full sentences take no period.

## Spacing and layout
- Spacing is on a 4px base: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.
- The page uses a 24-track subgrid: 12 columns, each split in two. The gutter `--g` is 24px, or 16px on phones. Page margin `--m` is 16px.
- One deliberate break: the proposal A render bleeds past the right margin in #run.
- Six sections: hero, run, atlas, method, time, install. Each section opens with a rule and a label row (name left, a fact right). There are no numbered eyebrows.

## Components
- **Button**: one primary style, ink fill with paper text and radius 0. Secondary actions are underlined text links.
- **Data list**: mono `dl` rows. The label is grey, the value is ink, and failures are red.
- **Plate**: an image with no border or shadow, captioned below with an h3 and an "Open live" link.
- **Install**: one plain `pre` code block with a copy button. No terminal window.
- **Time bars**: hairline track, solid red for measured, hatched for estimated.

## States
- Links: underline in `rule`; on hover the underline turns ink.
- Focus: 2px ink outline, offset 2px, on every interactive element.
- Motion: one 240ms rise on the hero. It is removed under `prefers-reduced-motion`.

## Do
- Set real numbers large.
- Use rules, not boxes.
- Keep red for measured values.
- Caption every image with its data.

## Do not
- No numbered mono eyebrows.
- No terminal windows with dots.
- No tab widgets, rounded cards or shadows.
- No crosshair rails, cursors or comment bubbles.
- No cream or orange.
- No fade-in on scroll.
- No new colours or fonts outside the tokens above.
