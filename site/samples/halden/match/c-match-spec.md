# Match spec: proposal C, The corner roastery

## References
- R03 Little Amps Coffee, https://littleampscoffee.com/ (measured at 1440 and 390)
- M02 Little Amps Coffee hero section on Mobbin

## Elements
| Reference element | Measured or seen | Build target | Status |
|---|---|---|---|
| Hero frame | roastery footage in a 22px rounded frame on an apricot ground | beans pouring from the drum, 22px frame, apricot ground | matched |
| Name over the photo | custom soft serif 500, 49.8px, -0.1em | Fraunces 550 SOFT 100, -0.04em | deviated |
| Hero card | a small product card on the photo | Ethiopia Guji card with price and Shop now | matched |
| Announcement strip | thin coloured strip, mono caps | pale blue strip, DM Mono caps | matched |
| Nav | hairline cells: wordmark, mono links, search, account, cart | same cells, Halden's links | matched |
| Intro sentence | serif 41px, brand name in red | serif 41px, Halden in lingonberry | matched |
| Product row | 4 columns, 13px specs, small boxed mono button | three bags on their colours plus a café-orders photo cell | adapted |
| Subscription band | coloured band with the pitch and a form | orange band, roast-list form, this week's list | matched |
| Split block | photo panel left, cream panel right, serif 44.8px headline in red and brown | roaster plate photo, "Tuesday we roast. Wednesday it ships." | matched |
| Footer | brown, wordmark large, photo strip | cream panel in a lingonberry frame, wordmark, photo strip | adapted |

## Motion
- Header takes a background colour after scrolling: 250ms ease.
- Footer block fades in when reached: 1500ms ease.
- Buttons and links: background-color 300ms ease; images: transform 500ms ease on hover.
- Reduced motion: no movement, content shown at once.

## Related sources
- M02, the hero section on Mobbin, for the frame on its coloured ground.

## Deviations
- h1 family, h2 family, h3 family, p family: the reference's serif is custom and licensed; Fraunces is the closest free face.
- h1 letter spacing, h2 letter spacing, h3 letter spacing, p letter spacing: -0.1em suits only the custom face; Fraunces reads best at -0.04em.
- button family: Necto Mono is licensed; DM Mono instead.
- container width at 390 and first-screen picture cover at 390: the phone hero keeps the frame and the cream card, so the photo covers less of the screen.
- scroll-triggered animation: the reference shows none at 390; the build's reveals run at every width.
- Colours: lingonberry #a3233a is Halden's accent in place of the reference's red.
- No mascot drawings: Halden has none.
