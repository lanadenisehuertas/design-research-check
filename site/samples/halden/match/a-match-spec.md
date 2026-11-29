# Match spec: Halden A (site/samples/halden/a.html)

## References
- R01 https://assemblycoffee.co.uk/ (R01.inspect.json, R01-1440/390 frames)
- Mobbin: Assembly Coffee hero; Assembly Coffee "All Coffee" grid (mobbin.com/sites/sections/a4f80396-d25b-470b-a707-f6a0e25283e5)

## Elements
| Reference element | Measured or seen | Build target | Status |
|---|---|---|---|
| Utility bar | 40px, sans 13-15 light, pulse dot 1500ms | 40px, p 13/1.25 w300 (12 at 390), pulse dot 1500ms linear | matched |
| Nav | monogram, centred 14px links, cart, 1px hairline, over hero | serif wordmark, 14px/1.25 w300 links, Bag button 16/1.5, hairline | matched |
| Hero ground | dark photo, 3 stacked slides, 9000ms progress | 3 stacked roastery photos, 62% scrim, 600ms fade, 9000ms line | matched |
| Hero product | still life right of centre | CSS Halden bag + contact shadow at 57% | adapted |
| Hero copy | serif 46 w300 lh1.05 -0.01em, dimmed list | h1 46/1.05 (26 at 390), h2 sans 20/1.2, h3 serif 19 (16), 62% dim | matched |
| All coffee grid | 3 col, 24 gap, colour tiles, 9999 tags, serif 26-30, notes 14, 4px button | same; rust/oxblood/slate tiles, h3 28px, "From — EUR 16" | matched |
| Statement | centred serif 34/1.16 near-black | 34/1.16 italic on #16120f (20 at 390) | matched |
| Photo pair | 2 halves, serif 30/1.2, 4px button, 48 inset | same, trier + pour-over photos | matched |
| Brick block | brown ground, copy + photo | Roast list form on #3b2318, input 2px | adapted |
| Reviews | widget | Brew notes on slate, 3 col | adapted |
| Blog row | 4 col cards | Inside the roastery, 4 col | matched |
| Footer | black, link columns, huge serif wordmark | same, "Halden" 31vw, credits line | matched |
| Edge/container | 44px, 1440 | 44px (24 below 860), 1440 | matched |

## Motion
pulse 1500ms linear inf; progress 9000ms linear; slide fade 600ms ease + bag rise 600ms ease; list dim opacity 200ms ease; links color 150ms cubic-bezier(.59,0,.68,.69); buttons all 250ms ease-in-out; input border 300ms ease; reveals opacity 400ms ease + translateY 600ms ease (IntersectionObserver, html.js only); hover lifts 600ms ease; scroll-behavior smooth; all off under reduced motion.

## Related sources
Mobbin Assembly Coffee sections; six Wikimedia Commons photos (credits.html).

## Deviations
- Fonts: Newsreader for ID00/AS ID Serif, Hanken Grotesk for GT America (licensed): 5 family misses per width.
- Colours: Halden brown #3b2318, ink #16120f, slate #27333a, cream #efe7da; tiles #8b4a2b/#6a2525/#2f3d45.
- Scroll-triggered miss: R01 uses GSAP inline tweens, invisible to getAnimations; build uses CSS transitions per brief.
- Container 390 miss: R01's 228px is a carousel/popup, not the column.
- Reviews and stockists replaced, nothing invented.
- Audit: 0 critical and 0 major findings at 1440, 768 and 390.
Score: 1440 83, 390 80, overall 82.
- radius 9999px: the pill tags are squared to 4px, the anchor's button radius, so the page holds one shape.
