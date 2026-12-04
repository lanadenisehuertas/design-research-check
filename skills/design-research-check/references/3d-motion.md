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
