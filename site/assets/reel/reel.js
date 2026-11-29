// Scroll-scrubbed scenes. A container [data-reel="pin"] maps its scroll distance to progress 0..1 (its stage
// is sticky); [data-reel="exit"] maps the scroll from its top reaching the viewport top to its bottom leaving.
// [data-reel="view"] runs from its top entering the viewport to its top at 30% of the height.
// An element's data-k lists segments separated by ";": "p0 p1 prop:from>to ...". Props: x, y (any CSS unit),
// r (deg), s (scale), sx (horizontal scale, for progress lines: it also runs under reduced motion), o (opacity), clip (percent hidden from the right). data-km
// replaces data-k under 640px. data-count="p0 p1 from to" writes a number; data-tc writes a timecode.
// The resting state of every element is its CSS: segments only move it there and away again.
// Under reduced motion only opacity and numbers change; nothing moves.

const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const small = matchMedia("(max-width: 639px)");
const MOVES = new Set(["x", "y", "r", "s", "clip"]);
const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const out = (t) => 1 - Math.pow(1 - t, 4);
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function parse(str) {
  const props = {};
  for (const seg of (str || "").split(";")) {
    const parts = seg.trim().split(/\s+/);
    if (parts.length < 3) continue;
    const p0 = +parts[0], p1 = +parts[1];
    let ease = inOut;
    for (const tok of parts.slice(2)) {
      if (tok === "out") { ease = out; continue; }
      const m = tok.match(/^(\w+):(-?[\d.]+)([a-z%]*)>(-?[\d.]+)([a-z%]*)$/);
      if (!m) continue;
      (props[m[1]] ||= []).push({ p0, p1, a: +m[2], b: +m[4], u: m[5] || m[3], ease });
    }
  }
  return props;
}

function valueAt(segs, p) {
  let v = segs[0].a;
  for (const s of segs) {
    if (p >= s.p1) v = s.b;
    else { if (p > s.p0) v = s.a + (s.b - s.a) * s.ease((p - s.p0) / (s.p1 - s.p0)); break; }
  }
  return v;
}

const reels = [];

function build() {
  reels.length = 0;
  for (const el of document.querySelectorAll("[data-reel]")) {
    const items = Array.from(el.querySelectorAll("[data-k], [data-km]")).map((node) => {
      const src = small.matches && node.dataset.km !== undefined ? node.dataset.km : node.dataset.k;
      return { node, props: parse(src) };
    });
    const counts = Array.from(el.querySelectorAll("[data-count]")).map((node) => {
      const [p0, p1, a, b] = node.dataset.count.split(/\s+/).map(Number);
      return { node, p0, p1, a, b, last: null };
    });
    reels.push({ el, mode: el.dataset.reel, items, counts, tc: el.querySelectorAll("[data-tc]"), last: -1 });
  }
}

function progress(r) {
  const box = r.el.getBoundingClientRect();
  const vh = innerHeight;
  if (r.last !== -1 && (box.bottom < -vh || box.top > 2 * vh)) return null;
  if (r.mode === "pin") return clamp(-box.top / Math.max(1, box.height - vh));
  if (r.mode === "view") return clamp((vh - box.top) / (vh * 0.7));
  return clamp(-box.top / Math.max(1, box.height));
}

function paint(r, p) {
  const still = reduce.matches;
  for (const { node, props } of r.items) {
    const v = {};
    for (const k in props) if (!(still && MOVES.has(k))) v[k] = { n: valueAt(props[k], p), u: props[k][0].u };
    const st = node.style;
    if (v.x || v.y) st.translate = `${v.x ? v.x.n + (v.x.u || "px") : "0px"} ${v.y ? v.y.n + (v.y.u || "px") : "0px"}`;
    if (v.r) st.rotate = `${v.r.n}deg`;
    if (v.s || v.sx) st.scale = v.sx ? `${v.sx.n} 1` : `${v.s.n}`;
    if (v.o) { st.opacity = v.o.n.toFixed(3); st.visibility = v.o.n < 0.005 ? "hidden" : ""; }
    if (v.clip) st.clipPath = `inset(-0.2em ${v.clip.n}% -0.2em 0)`;
  }
  for (const c of r.counts) {
    const n = Math.round(c.a + (c.b - c.a) * clamp((p - c.p0) / (c.p1 - c.p0)));
    if (n !== c.last) { c.node.textContent = String(n); c.last = n; }
  }
  if (r.tc.length) {
    const t = p * 60, s = Math.floor(t), f = Math.floor((t - s) * 24);
    const txt = `00:00:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
    for (const n of r.tc) n.textContent = txt;
  }
}

let queued = false;
function frame() {
  queued = false;
  for (const r of reels) {
    const p = progress(r);
    if (p === null || p === r.last) continue;
    r.last = p;
    paint(r, p);
  }
}
const request = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
const rebuild = () => { build(); request(); };

build();
frame();
addEventListener("scroll", request, { passive: true });
addEventListener("resize", request);
small.addEventListener("change", rebuild);
reduce.addEventListener("change", () => { for (const r of reels) { r.last = -1; for (const { node } of r.items) node.removeAttribute("style"); } request(); });
document.documentElement.classList.add("reel-on");
