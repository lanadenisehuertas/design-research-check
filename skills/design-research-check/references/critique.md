# Critique and presentation: how a creative director reviews and shows the work

An agent judges its own render generously. A design crit does not. Run this after the first render of every
proposal (it feeds the **Critique** line of the art-direction card) and again on the final page. Then present the
run as a case study, not as a log.

## 1. Five tests before the rubric

1. **Squint test.** `node "$SKILL_DIR/scripts/squint.mjs" "$RUN/proposals/<x>-1440.png"`. Open the ringed image. Is
   zone 1 the thing the art-direction card says matters most (the product, the headline, the main action)? If the
   strongest pull is a decorative shape or a before-screenshot, the hierarchy is wrong. "No clear focal point" means
   everything is the same weight: make one thing bigger, darker or more saturated, and quiet the rest.
2. **Thumbnail test.** Look at the render at 300px wide. A designed page still has a recognisable shape: one big
   mass, a clear figure and ground. A template becomes a grey stripe pattern.
3. **Grayscale test.** Imagine it without colour. If hierarchy disappears, colour was doing the job that size,
   weight and space should do.
4. **Swap test.** Swap the client's name for a competitor's. If every headline, image and device still fits, the page
   says nothing about this client (the rival-name test applied to the whole page).
5. **Five-second test.** Cover the page after five seconds and write what it is, who it is for and what to do. If
   any answer is wrong, fix the first screen before anything else.

## 2. The rubric (score 1 to 5, write the evidence)

Score each line from what you see in the render, not from intent. One sentence of evidence per score, pointing at
the place on the page. A 5 needs a reference that does it at least as well, by ID.

| Criterion | 1 | 3 | 5 |
|---|---|---|---|
| **Concept** | no idea beyond "clean" | an idea, applied in places | one idea visible in every section, built from a fact |
| **Hierarchy** | everything the same weight | clear first read, muddy after | first, second and third reads obvious at a squint |
| **Scale contrast** | sizes within 2x | display about 3x body | dramatic, purposeful jumps (5x and up where the genre allows) |
| **Tension** | static, centred, symmetrical by default | one break | a deliberate break that the rest of the grid makes visible |
| **Space** | evenly spread, no grouping | grouped, but margins timid | space as material: generous margins, tight groups |
| **Typographic colour** | uneven grey, widows, wrong figures | clean text, one family doing everything | even texture, pairing with roles, finished punctuation |
| **Image direction** | mood pictures, mixed light and ratios | relevant images, inconsistent | a shot list carried out: one light, one ratio system, intentional crops |
| **Unity and variety** | either monotone or a collage | one system, repetitive | one system with variation in rhythm and scale |
| **Craft** | misaligned edges, default states | aligned, states present | optical alignment, transitions, the production pass done |
| **Genre fluency** (when a style was asked for) | costume: props only | the look without the logic | the logic of the genre applied to this client's facts |

Write the scores in `verification.md` (final) or under the card's **Critique** (proposals). Any line at 1 or 2 is a
change to make before showing the user, not a note. Do not average the scores into one number: the lowest line is
the one that tells you what to fix.

## 3. Writing critique like a creative director

- Specific and located: "the price sits in the same grey as the caption, so it disappears at a squint", not "the
  hierarchy could be stronger".
- One cause per note, and the change: "headline at 48px is 2.4x body; set it at 88px and cut it to six words".
- Compare against the references by ID: "R04 sets the product at 60 percent of the first screen; ours is at 25".
- Say what works, once, so it is kept in the next round.
- Never "make it pop", "more premium", "modernise". Those are requests for a critique, not a critique.

## 4. Presenting the work: the case study

Designers do not hand over a folder; they present the thinking. After the final page passes, run
`node "$SKILL_DIR/scripts/build-case-study.mjs" "$RUN"`. It writes `RUN/case-study.html` from the run's own files:

1. **Cover:** the chosen direction's name and its concept sentence.
2. **Brief:** the fact sheet and the baseline problems (`P1`, `P2`...).
3. **Research:** the wall of inspected references with IDs, creators and what each gave; blocked sources counted.
4. **Directions:** every proposal render with its concept, signature and critique; the chosen one marked.
5. **System:** type specimens and colour swatches from `design-system.md`.
6. **Before and after:** the 1440 baseline and final renders, with the AI-tell score.
7. **Decisions:** the decision map, each change traced to a spec line and references.

A chapter with no source file is left out, never filled in. Give the user the path beside `compare.html`. When you
present in chat, follow the same order in three or four short lines: the concept, why it fits the brief, what it
replaced, and what to look at first.

Reference images on the case study belong to their creators; the page says so. If the user wants to publish it,
remind them to replace the research wall with their own work or get permission.
