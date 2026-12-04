# Craft rules from the ui-skills.com catalogue

Read at step 8 (proposals) when a proposal has motion, type or a 3D moment, and at the review step. Short on purpose:
each line is a rule with its number. Rules marked **[scan]** are in `detect-slop.mjs`.

Source: the public UI Skills catalogue (ui-skills.com, 871 skills at 2026-12-02, each a GitHub repo with its own
licence) and its Playbook. Read: MengTo (anti-slop gate, audit, Three.js and scroll worlds), Emil Kowalski (design
engineering, animation performance), Jakub Krehel (typography), ibelick (baseline-ui), Paul Bakaus (polish, critique),
leonxlnx (taste-skill), cloudai-x (Three.js), insane0777 (Awwwards study). Distilled in our own words; nothing is
copied. The catalogue has no public submit form: a skill appears when its GitHub repo is indexed after sign-in.

## The gate: judge by evidence, remove first
- Slop is a choice made by reflex, not a colour, font, card or gradient. Suspect a choice when it could be pasted into
  an unrelated product unchanged, repeats a familiar generated pattern, conflicts with the local system, tells the user
  nothing, or competes with content. Do not guess whether AI made it; judge the render.
- Removal test for each suspect element: name it, say what job it does, remove it in your head. If meaning, state,
  action and hierarchy survive and it reads clearer, delete it. Else make the smallest fix inside the existing
  system. Add a replacement only when deleting loses something; never answer a defect with a new effect.
- One visual thesis per page, one focal point per viewport, one primary action per flow. One authored moment beats many
  effects. Related things sit closer than unrelated things (proximity before boxes); size and weight before labels.
- Every finding cites a place: a component, a line of copy, a viewport. Group repeats into one root cause. Classes:
  quality defect (usability, contrast, overflow, broken control) or slop pattern (decorative default with no job).
  Priority: P0 blocks the task or fakes proof, P1 harms comprehension or trust, P2 repeated slop, P3 polish.
- Fake proof is P0: invented metrics, logos, awards, ratings, activity, portraits, dashboards shown as evidence.
- Keep the chosen direction. Do not replace an odd, expressive choice with a neutral template.

## Type (measured numbers)
- Line height: display 1.1, headings 1.2 to 1.3, body 1.5 to 1.6, unitless. Three or more wrapped lines: 1.4 minimum.
- Letter spacing: headings 24px and up -0.01em to -0.02em; caps labels 14px and under +0.05em; body 0. In `em`.
- Measure 60 to 75 characters. Body 16px (rem); UI text 14px; captions 13px; nothing under 12px.
- Weights 100 to 300 only at 28px and up; below 18px use 400 or heavier. **[scan]**
- Three faces at most; hierarchy comes from size and weight, so each extra weight dilutes it.
- `text-wrap: balance` on headings and short blurbs, `pretty` on paragraphs; `tabular-nums` on changing figures;
  inputs 16px on mobile (smaller zooms iOS); sentence case for UI labels; digits for numbers.

## Colour and surface
- One accent per view, kept for links and actions; headings stay neutral. Never colour alone for status: add text or an icon.
- Muted text still passes 4.5:1. Neutral thin outline around images, not a tinted ring.
- Depth from shadow, structure from borders; do not use both on every box. No glow on primary buttons.
- Modal backdrop solid, not blur (full-screen blur costs frames and reads as glass slop). **[scan]**
- Nested radius: inner = outer minus padding. Touch targets 44px. Gap between nearby bordered controls about 12px.
- Icons: outline by default, filled for the active state; stroke 2px beside semibold, 1.5px beside regular; nudge by eye.

## Motion (tokens)
- Ask first: should this move at all? Reasons that earn motion: feedback, state change, spatial continuity, guiding
  reading order. Repeated routine actions (tab switch, toggle) stay instant; first-load entrances may animate.
- Easing: entrances ease-out, on-screen movement ease-in-out, hover and colour `ease`, constant motion linear. Never
  ease-in on UI. **[scan]** Use a stronger curve than the CSS keyword: `cubic-bezier(0.23, 1, 0.32, 1)` out,
  `cubic-bezier(0.77, 0, 0.175, 1)` in-out, `cubic-bezier(0.32, 0.72, 0, 1)` drawers.
- Duration: press 100 to 160 ms, tooltip 125 to 200, dropdown 150 to 250, modal or drawer 200 to 500. UI under 300 ms.
  Marketing and explanatory moves may run longer.
- Never from `scale(0)`: start at 0.95 with opacity. **[scan]** Origin-aware popovers (grow from the trigger).
  Press feedback `scale(.96)`. Exits shorter and subtler than entrances. Stagger hero items about 100 ms, once.
- Animate `transform` and `opacity` only. **[scan]** Never `transition: all`. **[scan]** `will-change` only while the
  animation runs. **[scan]** Blur under 20px if animated. Prefer CSS transitions over keyframes for interruptible UI.
- Cinematic scroll (GSAP and Lenis): eases `power3.out` to `expo.out`; scrub 0.8 to 1.4; reveals 0.75 to 1.1 s; hover
  0.35 to 0.6 s; word stagger 0.035 to 0.07 s; reveal start `top 82%`; no bounce, no elastic.
- Looping animation pauses off-screen. `prefers-reduced-motion` shows the complete still state.

## Layout robustness
- `100dvh`, not `100vh`. **[scan]** Reserve space with `aspect-ratio` so images cause no layout shift. Fixed `z-index`
  scale. Respect `safe-area-inset` on fixed bars. Fade scroll-list edges with `mask-image`; show 16 to 32px of the next item.
- Empty states carry one clear action. Errors sit beside their field. Every field has a visible label.
- Break test: run the page with worst-case data (very long names, empty lists, 10,000 rows, no image) before sign-off.

## 3D and scroll worlds (adds to `3d-motion.md`)
- Metal is a conductor: `metalness 1`, colour is the metal's reflectance, nothing else. It looks like metal only when a
  dark environment holds a few bright hard-edged things to reflect: build the environment from bright planes on a
  near-black ground, aim one at the object, bevel the edges 1 to 3 mm so they catch light, and vary roughness (scratch,
  smear, grain) instead of one constant. Reflectance (linear): steel .56 .57 .58, brass .89 .72 .36, gold 1 .71 .29,
  copper .95 .64 .54. Roughness: polished .09, brushed .26 with anisotropy, aged .36.
- Retina: size the canvas with CSS, set `setPixelRatio(min(devicePixelRatio, 2))` once, pass logical sizes to composers
  (never multiply twice). Pause hidden canvases; keep the sharp still under reduced motion.
- Textures: colour maps sRGB, data maps (normal, roughness, AO) no colour conversion. Anisotropy on floors and grazing
  surfaces, mipmaps on. Budget GPU memory: a 4096 px RGBA texture with mips is about 85 MB. Load the first view first.
- Scroll worlds: one persistent scene and one normalised scroll value (`progress = (top - sectionTop) / (height -
  viewport)`), never wheel delta or time. 4 to 8 chapters in a data ledger. Sticky stage, copy in a separate real-HTML
  layer. A frame sequence: poster first, nearby frames next, never block first paint on all of them.
- Do not disguise a video as WebGL. Say which you used.
