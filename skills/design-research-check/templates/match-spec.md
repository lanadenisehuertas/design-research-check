# Match spec: {{run_id}}

A match run rebuilds what the reference shows. Each element of the reference gets a row: what it is, what was
measured (`inspect-ref.mjs`) or seen (an image reference), and how the build reproduces it. Content, images and
brand marks are the user's own; structure, proportions, type scale, spacing, components and motion follow the
reference.

## References

- R01: <url or file> (user_provided | related), measured at 1440 and 390 | image only

## Elements

| Reference element | Measured or seen | Build target | Status |
|---|---|---|---|
| <reference element> | <for example: h1 Inter Display 96px/600, line height 0.92, -0.04em> | <the token or CSS that reproduces it> | matched / adapted / deviated |

## Motion

<Every movement the reference makes, from the filmstrips and the measured animations: what moves, the property,
duration in ms, delay, easing (cubic-bezier), what triggers it (load, scroll position, hover), and the library if
one drives it (for example Lenis smooth scroll, GSAP ScrollTrigger). Write `none` if the reference does not move.>

## Related sources

<States and parts the reference does not show (mobile, hover, empty, the rest of the page): the related works found
for them (same creator, same pattern, the live product), and any component code taken from a library, with its
licence.>

## Deviations

<Every element not matched and every compare-ref miss, with the reason (the user's brand colour, a licensed font
replaced by its closest free match, an accessibility fix). Write `none` if there are none.>
