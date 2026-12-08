# Match mode: rebuild what the reference shows

Agents given a reference picture or link usually come back with something "inspired by" it: the same mood, a
different page. The user wanted the reference. Match mode rebuilds what the reference shows, measured rather than
guessed: the layout, proportions, type scale, spacing, components and motion, element by element, and checks the
build against the reference with numbers.

## When

The user gives references (links, screenshots, a Mobbin or Behance shot, a live site) and asks to match, copy,
clone, recreate or make something "exactly like" or "look like this". `resolveMode` routes these to `match`. In an
ordinary redesign, the user's own references are match targets for the parts they point at ("this hero", "that
menu animation"): run steps 2 to 6 below for those parts.

## What is reproduced, and what stays the user's

Reproduced: structure and grid, proportions, the type scale and roles (sizes, weights, line height, letter spacing,
case), spacing, radii, shadows, component shapes and states, image placement and crop, and motion (what moves, the
property, duration, delay, easing, trigger, smooth scrolling).

The user's own: the words, the photographs and illustrations, the logo and brand colours (unless they ask for the
reference's palette), and the business facts. A reference's logo, artwork, photography and copy are never copied.
Fonts: use the reference's family when it is free or the user has a licence; otherwise the closest free match, listed
under Deviations. Code: take a component's code only from a library whose licence allows it
(`component-sources.md`), never lifted from another site's bundle; rebuild everything else from the measurements.

## Steps

1. **Collect.** Record every reference in the ledger. The user's own are `origin: user_provided` and lead. Save
   images to `refs/`. For a link, measure it:
   `node "$SKILL_DIR/scripts/inspect-ref.mjs" --url <url> --out "$RUN/refs" --name R01`
   It writes the first screen at 1440 and 390, an entrance filmstrip (`-load-0..2`), a scroll filmstrip
   (`-scroll-1..5`), and `R01.inspect.json`: every text style and the style of each role (h1, h2, h3, paragraph,
   button, nav, body), colours, radii, shadows, sections with their padding, gaps, container width, content edges,
   grids, the animations running after load and those that start while scrolling (target, property, duration, delay,
   easing), declared transitions, and the libraries driving motion (GSAP, ScrollTrigger, Lenis, Locomotive, Framer,
   Lottie, Three.js). Newsletter popups, discount modals and cookie banners are closed (or hidden) before the
   measurement and every scroll frame; `overlaysDismissed` counts them. A login wall or bot check exits 3: record it `blocked`, never retry it, ask the user for a
   screenshot or a screen recording.
2. **Look.** Open the first-screen PNGs and every filmstrip frame. Motion reads from the frames: what enters, from
   where, in what order. Pair what you see with the measured timings.
3. **Find relatives.** A reference shows one state at one width. Search for what it leaves out: the same creator's
   other shots or case study, the live product behind a Dribbble or Mobbin shot, the same pattern on other sites
   (Mobbin, Behance, Dribbble, Cosmos), and the component in a library (`component-sources.md`) when the element is a
   known pattern (a marquee, a bento grid, a dock, a text reveal). Measure live relatives with `inspect-ref.mjs` too.
   List them under `## Related sources`.
4. **Spec element by element** in `match-spec.md`: one row per element of the reference, from the top of the page to
   the bottom, with the measured values and the build target (a token or a CSS rule), marked `matched`, `adapted` or
   `deviated`. Fill `## Motion` with every movement and its numbers. Nothing is "similar": a 96px headline is 96px.
5. **Build** to the spec in the project's stack, with the user's content. Use the measured numbers as tokens. Rebuild
   motion with the same durations and curves; reach for the library the reference uses only when it is free to use,
   otherwise CSS, the Web Animations API or a small scroll script with the same feel. Keep a reduced-motion still
   state and keep content visible without the script.
   For each movement write four numbers in `## Motion`: duration, delay, easing and the **stagger step** (the gap
   between one item's start and the next, read from the delays `inspect-ref.mjs` lists or from the filmstrip). Then
   film the build the same way (`inspect-ref.mjs --url <build>`) and put its frames beside the reference's, frame
   index by frame index: the copy is not done while an item arrives a frame early or late. A login-walled or
   video-only motion (YouTube, a social post): ask the user for a screen recording or a GIF, read it frame by frame,
   and mark the numbers `inferred`.
6. **Compare.** Render the build (`screenshot.mjs --widths 1440,768,390 --out "$RUN/final"`), then for each measured
   reference:
   `node "$SKILL_DIR/scripts/compare-ref.mjs" --ref "$RUN/refs/R01.inspect.json" --build <page> --out "$RUN/match" --name R01`
   It measures the build the same way and scores the match (0 to 100; threshold 80) on the type roles, headline to
   body scale, radii, shadows, sections and padding, gaps, container, content edge, grid, picture cover, transition
   durations and easings, entrance and scroll-triggered animation, entrance duration and stagger step, and smooth scrolling (`--colors` adds the
   palette). `match/R01.compare.html` shows the two first screens side by side with every check. Fix the misses and
   compare again; at most two cycles. A licensed face the build cannot use: set a free stand-in and declare it with
   `--font "<reference family>=<build family>"` (repeatable, e.g. `--font "futura-pt=Jost"`); that family check
   passes as "stand-in declared" and the pair is listed under `substitutions` in the JSON. Name it under Deviations too.
   Any other miss that is right (the user's colour, an accessibility fix) goes under `## Deviations` with its reason. For image-only references, put the build render beside the reference
   and fill `## Visual comparison` element by element.
7. **Gate.** `check-run.mjs "$RUN" --mode match`. It needs the brief, a filled `match-spec.md` (at least five element
   rows, each marked; motion with numbers; related sources; deviations), the ledger, a compare for every measured
   reference at or above 80 or with every miss explained, and final renders with no unwaived critical audit finding.

## Final response

Say what was matched and the score per reference and width, the deviations and why, the related sources used, and
where `match/<id>.compare.html` is. If a reference was blocked, say so and what you used instead.
