# Design system: the landing page (site/)

Source of truth for the look of site/index.html. Written from run `20261130-1451-style-atlas` (kept locally in
`site/design-research-check/`, not committed). When a section needs something this file does not cover, extend this file
in the same change. `check-system.mjs design-system.md index.html assets/site assets/copy assets/run assets/reel` lists
any colour or font family in the code that is not declared below.

## Direction
The page is a design canvas: a grey sheet with frames, rulers, mono frame labels and one redline orange for selection
and the agent. Archivo for display and text, IBM Plex Mono for labels and figures.
The style atlas section is a specimen catalogue (Commercial Type's catalogue grid, Fonts In Use credits, Letterform
Archive's tiled specimens): one sentence set in twelve genres. Type is the only picture there.

## Tokens
Groups, so nobody reaches for the wrong one:
- `bg`, `surface`, `surface-2`, `ink`, `muted`, `faint`, `line`, `line-strong`, `accent`, `sel`, `you`, `dark-2`, `paper`: the interface. Use only these in new UI, through the CSS custom properties in `assets/site/site.css`.
- `ui-*`: one-off values already in the page chrome (trailer frames, terminals, overlays). Do not reuse them for new UI; add a named token instead.
- `inline-*`: colours inside the sample pages drawn in the trailer, including the purple of the deliberately AI-made sample. Never use them outside those samples.
- `specimen-*` and the `specimen-*` fonts: inks, papers and faces of the genre plates in #styles. Only inside `.sp` fields, never in UI.

```json
{
  "colors": {
    "inline-1": "#efeee8",
    "inline-2": "#fdf7ee",
    "inline-3": "#4a2a21",
    "inline-4": "#a3233a",
    "inline-5": "#f4c07c",
    "inline-6": "#f5f4f2",
    "inline-7": "#151515",
    "inline-8": "#b4442a",
    "inline-9": "#16120f",
    "inline-10": "#3b2318",
    "inline-11": "#27333a",
    "inline-12": "#efe7da",
    "inline-13": "#6366f1",
    "inline-14": "#a855f7",
    "inline-15": "#1f2937",
    "bg": "#ebeae5",
    "surface": "#fbfbf9",
    "surface-2": "#e2e1db",
    "ink": "#121211",
    "muted": "#55544f",
    "faint": "#66655f",
    "accent": "#c4380d",
    "sel": "#f2541f",
    "you": "#2f5bd8",
    "dark-2": "#1b1b1a",
    "paper": "#f4f3ef",
    "p-accent": "#ff6a3d",
    "ui-1": "#2c2c2a",
    "muted-1": "#b3b2aa",
    "surface-2-1": "#242422",
    "faint-1": "#908f88",
    "ui-2": "#141413",
    "ui-3": "#f3f2ed",
    "ui-4": "#e9e7e0",
    "ui-5": "#a6a69e",
    "ui-6": "#3a3a37",
    "ui-7": "#8d8c85",
    "ui-8": "#ff7a52",
    "ui-9": "#e5b867",
    "ui-10": "#95cc8f",
    "ui-11": "#a9c0dc",
    "ui-12": "#e6c895",
    "ui-13": "#0b0b0a",
    "specimen-1": "#141412",
    "specimen-2": "#f2f0ea",
    "specimen-3": "#e3221b",
    "specimen-4": "#f5f1e8",
    "specimen-5": "#9a2b17",
    "specimen-6": "#4a4640",
    "specimen-7": "#0b0b0b",
    "specimen-8": "#c6ff00",
    "specimen-9": "#f3eee3",
    "specimen-10": "#eeeae0",
    "specimen-11": "#6d685f",
    "specimen-12": "#888",
    "specimen-13": "#0000ee",
    "specimen-14": "#ebe3d1",
    "specimen-15": "#b3241a",
    "specimen-16": "#fbfaf6",
    "specimen-17": "#f4efe3",
    "specimen-18": "#0078bf",
    "specimen-19": "#e3007a",
    "specimen-20": "#e8e1cf",
    "specimen-21": "#ad2a1a",
    "specimen-22": "#ede3cb",
    "specimen-23": "#1d1b17",
    "specimen-24": "#a8321f",
    "specimen-25": "#d9d7d1",
    "ui-14": "#a62f0a",
    "line": "rgba(18, 18, 17, 0.12)",
    "line-strong": "rgba(18, 18, 17, 0.24)",
    "ui-15": "rgba(242, 84, 31, 0.22)",
    "line-1": "rgba(244, 243, 239, 0.12)",
    "ui-16": "rgba(244, 243, 239, 0.08)",
    "ui-17": "rgba(18, 18, 17, 0.06)",
    "line-strong-1": "rgba(244, 243, 239, 0.24)",
    "ui-18": "rgba(18, 18, 17, 0.16)",
    "ui-19": "rgba(18, 18, 17, 0.28)",
    "ui-20": "rgba(18, 18, 17, 0.35)",
    "ui-21": "rgba(20, 20, 19, 0.12)",
    "ui-22": "rgba(20, 20, 19, 0.06)",
    "ui-23": "rgba(20, 20, 19, 0.24)",
    "ui-24": "rgba(17, 17, 16, 0.78)",
    "ui-25": "rgba(20, 20, 19, 0.3)",
    "ui-26": "rgba(20, 20, 19, 0.04)",
    "ui-27": "rgba(255, 255, 255, 0.04)",
    "ui-28": "rgba(243, 242, 237, 0.08)",
    "ui-29": "rgba(255, 106, 61, 0.12)",
    "specimen-26": "rgba(0, 0, 0, 0.18)",
    "black": "#000000",
    "white": "#ffffff"
  },
  "fonts": {
    "display": "Archivo",
    "text": "Archivo",
    "mono": "IBM Plex Mono",
    "mark": "Inter",
    "mark2": "Fraunces",
    "mark3": "Antonio",
    "specimen-news": "Newsreader",
    "specimen-deco": "Limelight",
    "specimen-mincho": "Shippori Mincho",
    "specimen-default": "Times New Roman",
    "specimen-didone": "Bodoni Moda",
    "specimen-geometric": "Jost",
    "specimen-wood": "Alfa Slab One",
    "specimen-typewriter": "Special Elite"
  },
  "type_scale_px": [
    11,
    12,
    13,
    14,
    15,
    16,
    17,
    18,
    22
  ],
  "spacing_px": [
    4,
    8,
    12,
    16,
    20,
    24,
    32,
    40,
    48,
    64,
    88,
    112,
    136
  ],
  "radius_px": [
    2,
    3,
    4
  ],
  "breakpoints_px": [
    390,
    639,
    900,
    1100,
    1440
  ]
}
```

Contrast pairs checked (4.5:1 for text, 3:1 for large text):
- `ink` #121211 on `bg` #ebeae5: 15.6:1. `muted` #55544f on `bg`: 6.3:1. `faint` #66655f on `bg`: 4.9:1.
- Dark sections: #f4f3ef on #121211: 16.9:1; muted #b3b2aa: 8.8:1; faint #908f88: 5.8:1.
- Specimen inks on their papers are 4:1 or more (the lowest: the riso pink #e3007a on its paper, 4.0:1; it was #ff48b0, 2.7:1).

Type: Archivo 400 to 700 with width 62 to 125; mono labels 11 to 13px; body 14 to 18px at 1.45 to 1.55; measure under 80ch.
Layout: one ruled sheet, gutter clamp(20px, 4vw, 40px), sections numbered like frames, hairline edges full height.
Motion: cubic-bezier(0.23, 1, 0.32, 1) for entrances; user-started motion under 300ms; reduced motion removes movement.

## Components
- Buttons: `.btn` (primary, ink fill) and `.btn--line` (secondary). Radius 3px.
- Frame labels and meta rows: IBM Plex Mono 12px, `faint`.
- Specimen plate (`.pl`): mono meta row, a 4:3 `.sp` field set in the genre, the genre name, a "Set in" line naming the stand-in face set in itself, one reason line. Cells divided by shared 1px rules, no gutters, no radius. [refs: W09, W05, W01, W08]

## Do
- Show a genre through its type: settings cropped by their frame, real inks and papers.
- Name the stand-in face and the face it stands in for.

## Do not
- Draw a genre's props (sunbursts, primary-shape clip art, chrome pills, squiggles). That was the rejected version.
- Emoji as icons, gradient text, glass panels, glows.
- Colours or fonts outside the tokens block.