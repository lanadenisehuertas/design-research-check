// Scroll-scrubbed scenes. A container [data-reel="pin"] maps its scroll distance to progress 0..1 (its stage
// is sticky); [data-reel="exit"] maps the scroll from its top reaching the viewport top to its bottom leaving.
// [data-reel="view"] runs from its top entering the viewport to its top at 30% of the height (or to where it sits when
// the page cannot scroll further, so nothing near the end stops half way). [data-reel="through"] runs from its top
// entering to its bottom leaving, for parallax. [data-reel="page"] maps the whole document scroll.
// An element belongs to the nearest [data-reel] around it, so reels can nest.
// An element's data-k lists segments separated by ";": "p0 p1 [out|lin] prop:from>to ...". Props: x, y (any CSS unit),
// r (deg), s (scale), sx (horizontal scale, for progress lines: it also runs under reduced motion), o (opacity), clip (percent hidden from the right). data-km
// replaces data-k under 640px. data-ks="step | segments" gives each child element the segments, each one starting
// step later (data-ksm under 640px). data-count="p0 p1 from to" writes a number; data-tc writes a timecode.
// The resting state of every element is its CSS: segments only move it there and away again.
// Under reduced motion only opacity and numbers change; nothing moves.

const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const small = matchMedia("(max-width: 639px)");
const MOVES = new Set(["x", "y", "r", "s", "clip"]);
const SET = ["translate", "rotate", "scale", "opacity", "visibility", "clipPath"]; // every style paint writes, and nothing else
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
      if (tok === "lin") { ease = (t) => t; continue; }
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

function shift(str, by) {
  return str.split(";").map((seg) => {
    const parts = seg.trim().split(/\s+/);
    if (parts.length < 3) return "";
    return [(+parts[0] + by).toFixed(4), (+parts[1] + by).toFixed(4), ...parts.slice(2)].join(" ");
  }).join(";");
}

function build() {
  reels.length = 0;
  for (const el of document.querySelectorAll("[data-reel]")) {
    const own = (node) => node.closest("[data-reel]") === el;
    const items = Array.from(el.querySelectorAll("[data-k], [data-km]")).filter(own).map((node) => {
      const src = small.matches && node.dataset.km !== undefined ? node.dataset.km : node.dataset.k;
      return { node, props: parse(src) };
    });
    for (const group of Array.from(el.querySelectorAll("[data-ks]")).filter(own)) {
      const src = small.matches && group.dataset.ksm !== undefined ? group.dataset.ksm : group.dataset.ks;
      const [step, segs] = src.split("|");
      Array.from(group.children).forEach((node, i) => items.push({ node, props: parse(shift(segs, i * +step)) }));
    }
    const counts = Array.from(el.querySelectorAll("[data-count]")).map((node) => {
      const [p0, p1, a, b] = node.dataset.count.split(/\s+/).map(Number);
      return { node, p0, p1, a, b, last: null };
    });
    reels.push({ el, mode: el.dataset.reel, items, counts, tc: el.querySelectorAll("[data-tc]"), last: -1 });
  }
}

function progress(r) {
  const vh = innerHeight;
  const room = document.documentElement.scrollHeight - vh; // the furthest the page scrolls
  if (r.mode === "page") return clamp(scrollY / Math.max(1, room));
  const box = r.el.getBoundingClientRect();
  if (r.last !== -1 && (box.bottom < -vh || box.top > 2 * vh)) return null;
  if (r.mode === "pin") return clamp(-box.top / Math.max(1, box.height - vh));
  const atTop = box.top + scrollY, atEnd = box.top - (room - scrollY); // its top at scroll 0 and at the end
  if (r.mode === "view") {
    const from = Math.min(vh, atTop), to = Math.max(vh * 0.3, atEnd);
    return from <= to ? 1 : clamp((from - box.top) / (from - to));
  }
  if (r.mode === "through") {
    const from = Math.min(vh, atTop), to = Math.max(-box.height, atEnd);
    return from <= to ? 0.5 : clamp((from - box.top) / (from - to));
  }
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
reduce.addEventListener("change", () => { for (const r of reels) { r.last = -1; for (const { node } of r.items) for (const k of SET) node.style[k] = ""; } request(); });
document.documentElement.classList.add("reel-on");
