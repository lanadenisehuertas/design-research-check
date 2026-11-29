# Art direction: Halden

Halden is a test shop: a coffee roaster in Majorna, Gothenburg, with three coffees, roasting on Tuesday and
shipping on Wednesday. Each proposal is built to one anchor: a real roaster's live site, found on Mobbin, measured
with `inspect-ref.mjs` and scored against the build with `compare-ref.mjs`. The anchor gives the type scale,
spacing, grid, image placement and motion. Halden keeps its own words, photographs, colours and bag; no anchor's
logo, artwork, photographs or copy are used. Photographs are licensed stand-ins from Wikimedia Commons (see
credits.html). The match specs and scores are in `match/`.

References:
- R01 Assembly Coffee, https://assemblycoffee.co.uk/ (live site, measured at 1440 and 390)
- R02 Escape Cafe, https://escape.cafe/ (live site, measured; five popups closed before measuring)
- R03 Little Amps Coffee, https://littleampscoffee.com/ (live site, measured)
- M01 Assembly Coffee hero section, Mobbin: https://mobbin.com/sites/sections/747e1e51-77c1-4dd5-a556-a67199054387
- M02 Little Amps Coffee hero section, Mobbin: https://mobbin.com/sites/sections/2e1c0cce-69c8-4391-82ac-13ec8cfbeb8e
- M03 Escape Cafe subscription section, Mobbin: https://mobbin.com/sites/sections/46dccfc3-ac20-47f0-aef3-df77321fff3d
- M04 Assembly Coffee coffee grid, Mobbin: https://mobbin.com/sites/sections/a4f80396-d25b-470b-a707-f6a0e25283e5

## A: The packshot
- Concept: Three coffees, three bags: each one shot like a studio still on the colour of its taste.
- Anchor: R01 Assembly Coffee. Compare score 82 (1440: 83, 390: 80).
- Graphic device: Halden's bag, drawn as a matte studio packshot with its own typographic label, standing in a dark still life on the first screen and on one colour per coffee in the grid [refs: R01, M04]
- Type: Newsreader Light and Light Italic for display (46/42/34/30px at 1440, measured from R01's serif); Hanken Grotesk 300 for text at 14px. The anchor's faces are licensed.
- Colour: near-black and coffee brown, Gothenburg harbour slate, cream text; one ground per coffee in the grid.
- Images: beans in the drum, the trier, green beans by hand (stand-ins), darkened behind the bag.
- Composition: R01's 44px content edge, a stacked list of this week's coffees at left and the bag right of centre; a three-column grid with 24px gaps; a black footer closed by a full-width serif wordmark.
- Signature: the cream bag standing in the dark still life.
- Refs: R01, M01, M04
- Critique: beside R01 the first pass had no motion the tool could see and a phone hero where the bag covered the headline; reveals became CSS transitions (600ms ease) and the phone bag was made smaller and moved up.

## B: The roast day
- Concept: The schedule is the headline: roasted Tuesday, shipped Wednesday, set across the drum where it happens.
- Anchor: R02 Escape Cafe. Compare score 82 (1440: 82, 390: 82).
- Graphic device: an origin list in full-width rows with hairlines (coffee, region, country, roast, arrow), from R02's producer list [refs: R02, M03]
- Type: Antonio Light in capitals for display, letter-spacing 0.96px as measured; Host Grotesk 300 for text at 18px. The anchor's Molitor and TWK Lausanne are licensed.
- Colour: R02's off-white #f5f4f2 and ink #151515, with one brick red for the form button only.
- Images: beans leaving the drum full bleed on the first screen; the hand in green beans over a second photo; the roaster's front plate.
- Composition: a fixed rail on the right edge as in R02; the headline runs off the bottom of the first screen, the one break.
- Signature: ROASTED TUESDAY SHIPPED WEDNESDAY across the drum.
- Refs: R02, M03
- Critique: beside R02 the headline needed the anchor's light weight, not a bold condensed; words now rise one by one over 800ms cubic-bezier(0.37, 0.31, 0, 1), as measured. Lenis smooth scrolling is left out; native scrolling is kept.

## C: The corner roastery
- Concept: A roastery you can walk into in Majorna: the drum in a frame, the shop around it, this week's coffee on the counter.
- Anchor: R03 Little Amps Coffee. Compare score 80 (1440: 85, 390: 74).
- Graphic device: the roastery photograph in a 22px rounded frame on a coloured ground, with this week's coffee in a cream card on it [refs: R03, M02]
- Type: Fraunces at weight 550 with the soft axis for display, tracked -0.04em (R03 sets its custom face at -0.1em, too tight for a substitute); Inclusive Sans 13px for text, the anchor's own; DM Mono for labels and buttons.
- Colour: cream, roast brown ink, lingonberry for actions; apricot, clay and pale blue grounds, one per coffee.
- Images: beans pouring from the drum, the trier, hands in beans, the cooling tray (stand-ins).
- Composition: R03's slim nav with hairline cells under the hero, a four-column product row, a split of photo and panel; each section in its own coloured frame.
- Signature: Halden Coffee set over the framed drum.
- Refs: R03, M02
- Critique: beside R03 the first pass had a menu button showing at 1440 and buttons 22px tall; both fixed, and a second button colour was folded into one. The phone first screen covers less of the screen with its picture than R03 (the 390 miss).
