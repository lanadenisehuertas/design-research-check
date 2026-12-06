# 3D and premium motion

`library/` holds ten self-contained recipes (MIT), each tested in headless Chrome. They give a page one premium
moment that looks rendered, not templated. `find-sources.mjs "<theme>"` prints the best one or two for the theme;
every run considers one, and proposal A or B uses it as its signature unless the art direction says why not.

| Recipe | Weight | Use for |
|---|---|---|
| `3d-product-turntable` | three.js | a single product: bottle, ceramic, watch, gadget (ceramic, metal or glass material) |
| `3d-scroll-camera` | three.js | a place or machine walked through: architecture, venue, factory, exploded view |
| `image-sequence-scrub` | canvas | a Blender or film render played by scroll: launches, assembly, automotive |
| `model-viewer-hotspots` | component | a product to turn and place in a room, with the spec as hotspots |
| `css-3d-package` | CSS | the box or bag, every face carrying information |
| `css-scroll-reveal` | CSS | quiet premium: editorial, luxury, Japanese minimal, architecture (the default) |
| `webgl-shader-surface` | WebGL | one material band: brushed metal, liquid chrome, grain light (tech, gaming, music) |
| `3d-extruded-type` | three.js | a short name or number as a lit solid: gaming, esports, events, launches |
| `css-3d-card-wall` | CSS | a portfolio, studio or launch: real work pinned at depth, easing toward the pointer |
| `svg-illustrated-scene` | SVG | an illustrated brand: a hand-drawn scene in depth layers, the line drawn on by scroll |
| `scroll-story-diagram` | CSS 3D + JS | a process, product or service explained step by step: a pinned isometric diagram that assembles as you scroll, with step buttons, arrow keys and drag-to-turn |

## Scroll story (when the user asks for scroll animation, 3D or an interactive page)
The professional version of "animate everything" is one story told in steps, not motion sprinkled on every block.
Pattern measured on Stripe, an Apple product page, Tailwind CSS, Cosmos and Inngest (run `20261206-2019-landing-scroll-story`):
- **Pin, then step.** One section is taller than the screen (about 100vh per step) and its stage sticks. Scroll
  progress picks the step; the stage changes in place. 4 to 6 steps; more and the reader loses the thread.
- **Two columns that agree.** The step text on one side (number, a one-line heading, two sentences), the diagram on
  the other. The active step is full colour, the others dim. A progress rail shows where you are.
- **The diagram builds, it does not swap.** Each step adds to the same scene: step 3 still shows what steps 1 and 2
  placed. Layers rise from an isometric plane (CSS `perspective` with `rotateX(55deg) rotateZ(-45deg)`, or three.js
  for real models). The thing the step decides is the only accent-coloured part.
- **Every moving part is a fact.** A card that flies in is a real reference; a tick is a real check; a number is the
  real count. If a part means nothing, cut it.
- **Interactive without scrolling.** Step buttons (`aria-pressed`), arrow keys, and drag to turn the scene. Clicking
  a step scrolls to its position, so scroll and click never disagree.
- **Illustration in the same line.** Line drawings with one stroke weight, drawn on with `stroke-dashoffset` as
  their step arrives; never clip-art icons.
- **Still state.** Under `prefers-reduced-motion`, no script or a phone, the steps stack, each with its finished
  diagram frame. Nothing is hidden waiting for a scroll position.
- **Scrub, do not trigger.** Tie transforms to scroll progress with easing (smoothstep), so scrolling back plays the
  story backwards. One-shot fade-ins on enter are the template version.

## How to use one
1. `cp "$SKILL_DIR/library/<recipe>.html" "$RUN/proposals/<x>.html"` (or into the app). Edit only CONFIG, the copy and
   the colour tokens; replace the placeholder poster with a real image of the thing.
2. Restyle to the direction's tokens. The recipe's palette is a placeholder, not a direction.
3. Render and audit like any proposal. Record the recipe in `decision-map.md` with "library recipe, MIT".

## What makes it look like Blender, not like a template
- Light from an environment (RoomEnvironment or a CC0 HDRI from Poly Haven), ACES tone mapping, sRGB output.
- Physically based materials: roughness, clearcoat, metalness, transmission with IOR for glass.
- One soft contact shadow under the object. No glow, no bloom halo, no gradient blob behind it.
- Slow, eased camera moves (smoothstep), never linear and never bouncy. A turntable turn takes 20 to 30 s.
- Depth from fog or mist, not from blur on everything.

## From Blender to the page
- Models: File > Export > glTF 2.0 (.glb), +Y up, apply transforms, compress (Draco or meshopt). Under 2 to 3 MB.
  Bake lighting into textures for scenes; keep 1K to 2K textures (KTX2 if the stack supports it).
- Frame sequences: PNG at 1600 px, 24 or 30 fps, 90 to 150 frames, then WebP at quality about 72 (40 to 90 KB each).
- Poster: render one frame of the same angle. It is the still state and the first paint.

Material, retina, texture and scroll-world numbers: `references/ui-skills.md` (3D and scroll worlds).

## Rules (the gate and the slop scan hold them)
- One signature moment per page. A recipe is the signature, never a background on every section.
- It must carry information: the product, the place, the spec, the date. A spinning shape with no meaning is slop.
- Still state always: the poster or the plain content shows with no WebGL, no script and `prefers-reduced-motion`;
  nothing waits for a script to be readable.
- Performance: pixel ratio capped (1.5 to 2), render only while on screen, no loop when nothing moves.
- Accessibility: canvases are `aria-hidden` or labelled; turnable objects take arrow keys; text stays real HTML.
- Not for quiet genres (Japanese minimal, quiet luxury, editorial, wellness): use `css-scroll-reveal` there.
- Licences: three.js MIT, model-viewer Apache-2.0, Poly Haven and ambientCG CC0. Shadertoy code is CC BY-NC-SA by
  default: study it, do not paste it into a commercial site. Sketchfab models: licence per model, credit as stated.
