# Notes: Halle 9, "Concrete Living" (Swiss / International Typographic Style)

Concept: the page grid continues the grid of the facade. A 12-column modular grid is drawn faintly behind the hero, and
the photograph of a 1968 Bijlmermeer slab (balconies as a grid of concrete modules) is cropped hard and hung from the
cap line of "Living".

## What I took from references

- **S AM Swiss Architecture Museum** (https://www.sam-basel.org, screenshot 1440): nav set as a row of ruled cells,
  opening hours set as plain tabular lines in the footer, one signal red. Took: nav items sitting on the page columns,
  hours and prices as two-column tables with tabular figures.
- **Museum für Gestaltung Zürich** (https://museum-gestaltung.ch, screenshot 1440): small stacked wordmark top left, a
  single hairline under the header, exhibition entries as title + "Until 21.2.2027" date line, location status lines.
  Took: one rule under the header, dates and venue as small grotesk lines rather than badges, short numeric dates
  ("Thu 18.3.") in the programme.
- **Mobbin, "museum exhibition website hero section"** (e.g. IKEA Museum, https://mobbin.com/sites/sections/9106b15a-0086-4cfc-a085-66d514b20408):
  most current museum heroes centre a title over a full-bleed photo. Took the opposite as the point of difference:
  flush-left title on the white field, photo as a separate cropped block, no overlay.
- **styles.md, Swiss entry** (Müller-Brockmann, Ruder): one neo-grotesk in two or three weights, flush left, tight
  display leading, black and white plus one red used for one thing (the ticket action), black-and-white photography
  cropped hard. Avoided the Costume: nothing centred, red not used as decoration.

## Decisions

- Type: Inter Tight 400/500/700 (stand-in for Neue Haas Grotesk). Title 274px, body 17px (16x). Display leading 0.8
  with `text-box: trim-both cap alphabetic` so the photo top lands exactly on the cap line of "Living", and the
  subtitle "Housing estates 1950–1975" shares the baseline of "Concrete".
- Grid: 12 columns, 40px margin, 20px gutter. Nav, meta row, subtitle and section heads all start on column lines
  1, 4, 7, 10 or 11.
- Grid break: the photograph leaves the grid on the right and bleeds to the page edge; everything else stays inside
  the margins.
- Colour: white, near-black, mid grey for secondary text, one red (#d8261c) only on "Book a timed ticket".
- Photos: three CC0 Anefo / Nationaal Archief photographs of the Bijlmermeer (1968, 1971), converted to greyscale so
  the two colour slides match the black-and-white negative. Credits in credits.md.
- The 1440×1080 first screen ends exactly at the "Programme" rule.
