# Match spec: proposal B, The roast day

## References
- R02 Escape Cafe, https://escape.cafe/ (measured at 1440 and 390; five popups closed before measuring)
- M03 Escape Cafe subscription section on Mobbin

## Elements
| Reference element | Measured or seen | Build target | Status |
|---|---|---|---|
| Right rail | fixed, menu at top, vertical shipping note, cart, account, language at bottom | `--rail: 90px`, same order, Halden's shipping note | matched |
| Wordmark | small condensed wordmark top left | HALDEN in Antonio 400 | adapted |
| Hero headline | Molitor 300 capitals, 0.96px tracking, line-height 1.0 or tighter, runs off the screen | Antonio 300 capitals, 0.96px, line-height 0.9 | matched |
| Hero photo | full bleed landscape | beans leaving the drum, full bleed | adapted |
| Hero action | one boxed label, Molitor 700 26px | one boxed SHOP COFFEE label | matched |
| Intro | TWK Lausanne 300 28px/1.05 beside a photo | Host Grotesk 300 28px/1.05 beside the drum photo | matched |
| Origin list | full-width rows, 1px hairlines, name 24-28px, region and country in columns, arrow | same, with roast level | matched |
| Product grid | 3 columns, price 18px | 3 columns of bags on grey tiles, 18px price | matched |
| Mission block | 38.4px/1.0 light paragraph with a two-line caps label at its start | same at 38px | matched |
| Photo over photo | a centred photo over a full-bleed second photo, caps captions in corners | hand in green beans over the drum | matched |
| Subscription | centred caps 75px headline, short line, form | WHAT'S ON THE DRUM, roast-list form | matched |
| Footer | dark #151515, big caps line | dark, ROASTED IN MAJORNA | matched |

## Motion
- Words rise and fade one by one when scrolled into view: 800ms cubic-bezier(0.37, 0.31, 0, 1), staggered (measured span.word animations).
- Colour, background and border transitions: 600ms cubic-bezier(0.215, 0.61, 0.355, 1).
- Opacity transitions: 600ms cubic-bezier(0.37, 0.31, 0, 1).
- Reduced motion: no movement, content shown at once.

## Related sources
- M03, the subscription block on Mobbin, for the centred caps headline over a large photo.

## Deviations
- h2 family, h3 family, p family, button family, body family: Molitor, TWK Lausanne and Garaje are licensed; Antonio and Host Grotesk are the closest free faces.
- container width at 390: the reference's column is the full 390px; the build keeps 20px edges for its text.
- smooth (inertia) scrolling: R02 uses Lenis; the build keeps native scrolling.
- Colours: Halden's own brick red for the form button.
