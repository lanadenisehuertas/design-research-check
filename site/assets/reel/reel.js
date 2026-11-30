// Scroll motion for the landing page, in two kinds.
//
// Scrubbed: the scroll position sets the progress, and the shown progress glides after it (a damped follow, about
// 120ms), so a mouse wheel's steps never show as jumps.
//   [data-reel="pin"]     its scroll distance (height minus the viewport) maps to 0..1; its stage is sticky.
//   [data-reel="exit"]    from its top reaching the viewport top to its bottom leaving.
//   [data-reel="view"]    from its top entering to its top at 30% of the viewport (or where it sits at the end).
//   [data-reel="through"] from its top entering to its bottom leaving, for parallax.
//   [data-reel="track"]   the share of it a line at 80% of the viewport has passed, for a rail that keeps pace with
//                         the rows beside it.
//   [data-reel="page"]    the whole document scroll.
// Timed: [data-reel="enter"] plays once, over data-dur milliseconds (default 1000), when its top passes 90% of the
// viewport. Its progress runs past 1 when staggered segments end later, so every segment finishes.
//
// An element's data-k lists segments separated by ";": "p0 p1 [out|xo|lin] prop:from>to ...". Props: x, y (any CSS
// unit; % is of the element's own size), r (deg), s (scale), sx (horizontal scale, for progress lines: it also runs
// under reduced motion), o (opacity), clip (percent hidden from the right), ix (a band's side inset, with rounded
// corners while it is inset, for dark sections that open out to the full width). Eases: in-out cubic by default, out
// (quart), xo (expo out, for entrances), lin. data-km replaces data-k under 640px. data-ks="step | segments" gives
// each child element the segments, each one starting step later (data-ksm under 640px). data-split="step | segments"
// splits a heading's words into masks and gives each word the segments. data-count="p0 p1 from to" writes a number;
// data-tc writes a timecode. An element belongs to the nearest [data-reel] around it (itself included), so reels nest.
// The resting state of every element is its CSS: segments only move it there and away again. Without the script
// nothing is hidden. Under reduced motion nothing moves: timed reels only fade in, quicker, and scrubbed ones only
// change opacity and progress lines.

const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const small = matchMedia("(max-width: 639px)");
const MOVES = new Set(["x", "y", "r", "s", "clip", "ix"]);
const REDUCED_DUR = 0.6; // under reduced motion, timed reels still fade in (opacity only), over this share of their time
const SET = ["translate", "rotate", "scale", "opacity", "visibility", "clipPath"]; // every style paint writes, and nothing else
const EASE = {
  io: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 4),
  xo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  lin: (t) => t,
};
const clamp = (v, hi = 1) => (v < 0 ? 0 : v > hi ? hi : v);
const FOLLOW = 0.12; // seconds for the shown progress to close most of the gap to the scroll
const root = document.documentElement;

function parse(str) {
  const props = {};
  for (const seg of (str || "").split(";")) {
    const parts = seg.trim().split(/\s+/);
    if (parts.length < 3) continue;
    const p0 = +parts[0], p1 = +parts[1];
    let ease = EASE.io;
    for (const tok of parts.slice(2)) {
      if (EASE[tok]) { ease = EASE[tok]; continue; }
      const m = tok.match(/^(\w+):(-?[\d.]+)([a-z%]*)>(-?[\d.]+)([a-z%]*)$/);
      if (!m) continue;
      (props[m[1]] ||= []).push({ p0, p1, a: +m[2], b: +m[4], u: m[5] || m[3], ease });
    }
  }
  return props;
}

function shift(str, by) {
  return str.split(";").map((seg) => {
    const parts = seg.trim().split(/\s+/);
    if (parts.length < 3) return "";
    return [(+parts[0] + by).toFixed(4), (+parts[1] + by).toFixed(4), ...parts.slice(2)].join(" ");
  }).join(";");
}

function valueAt(segs, p) {
  let v = segs[0].a;
  for (const s of segs) {
    if (p >= s.p1) v = s.b;
    else { if (p > s.p0) v = s.a + (s.b - s.a) * s.ease((p - s.p0) / (s.p1 - s.p0)); break; }
  }
  return v;
}

// Each word of a heading in its own mask: <span class="rw"><span class="rw__in">word</span></span>. Spaces stay
// plain text between the masks, and nested elements (a muted span) keep their own words split inside them.
function split(el) {
  if (el._words) return el._words;
  const words = [];
  const walk = (node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 1) { walk(child); continue; }
      if (child.nodeType !== 3 || !child.textContent.trim()) continue;
      const frag = document.createDocumentFragment();
      for (const part of child.textContent.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) { frag.append(part); continue; }
        const mask = document.createElement("span"), inner = document.createElement("span");
        mask.className = "rw"; inner.className = "rw__in"; inner.textContent = part;
        mask.append(inner); frag.append(mask); words.push(inner);
      }
      child.replaceWith(frag);
    }
  };
  walk(el);
  el._words = words;
  return words;
}

const reels = [];
const own = (el) => (node) => node.closest("[data-reel]") === el;
const pick = (el, sel) => { const list = Array.from(el.querySelectorAll(sel)).filter(own(el)); if (el.matches(sel)) list.unshift(el); return list; };

function build() {
  reels.length = 0;
  for (const el of document.querySelectorAll("[data-reel]")) {
    const items = pick(el, "[data-k], [data-km]").map((node) => {
      const src = small.matches && node.dataset.km !== undefined ? node.dataset.km : node.dataset.k;
      return { node, props: parse(src) };
    });
    for (const group of pick(el, "[data-ks]")) {
      const src = small.matches && group.dataset.ksm !== undefined ? group.dataset.ksm : group.dataset.ks;
      const [step, segs] = src.split("|");
      Array.from(group.children).forEach((node, i) => items.push({ node, props: parse(shift(segs, i * +step)) }));
    }
    for (const head of pick(el, "[data-split]")) {
      if (reduce.matches && !head._words) continue; // nothing moves: keep the heading's own nodes
      const [step, segs] = head.dataset.split.split("|");
      split(head).forEach((node, i) => items.push({ node, props: parse(shift(segs, i * +step)) }));
    }
    let end = 1;
    for (const { props } of items) for (const k in props) for (const s of props[k]) end = Math.max(end, s.p1);
    const counts = pick(el, "[data-count]").map((node) => {
      const [p0, p1, a, b] = node.dataset.count.split(/\s+/).map(Number);
      return { node, p0, p1, a, b, last: null };
    });
    reels.push({
      el, mode: el.dataset.reel, items, counts, end, dur: +(el.dataset.dur || 1000),
      tc: el.querySelectorAll("[data-tc]"), shown: -1, painted: -1, t0: 0,
    });
  }
}

function target(r, now) {
  const vh = innerHeight;
  const room = document.documentElement.scrollHeight - vh; // the furthest the page scrolls
  if (r.mode === "page") return clamp(scrollY / Math.max(1, room));
  const box = r.el.getBoundingClientRect();
  if (r.mode === "enter") {
    if (!r.t0 && r.el._t0) r.t0 = r.el._t0; // kept on the element, so a rebuild never replays an entrance
    if (!r.t0) {
      if (box.top < vh * 0.9 && box.bottom > 0) r.t0 = r.el._t0 = now;
      else if (box.bottom <= 0) return r.end; // already scrolled past (a reload mid-page): show it settled
      else return 0;
    }
    return clamp((now - r.t0) / (r.dur * (reduce.matches ? REDUCED_DUR : 1)), r.end);
  }
  if (r.painted !== -1 && (box.bottom < -vh || box.top > 2 * vh)) return null;
  if (r.mode === "pin") return clamp(-box.top / Math.max(1, box.height - vh));
  const atTop = box.top + scrollY, atEnd = box.top - (room - scrollY); // its top at scroll 0 and at the end
  if (r.mode === "view") {
    const from = Math.min(vh, atTop), to = Math.max(vh * 0.3, atEnd);
    return from <= to ? 1 : clamp((from - box.top) / (from - to));
  }
  if (r.mode === "track") return clamp((vh * 0.8 - box.top) / Math.max(1, box.height));
  if (r.mode === "through") {
    const from = Math.min(vh, atTop), to = Math.max(-box.height, atEnd);
    return from <= to ? 0.5 : clamp((from - box.top) / (from - to));
  }
  return clamp(-box.top / Math.max(1, box.height)); // exit
}

function paint(r, p) {
  const still = reduce.matches;
  for (const { node, props } of r.items) {
    const v = {};
    for (const k in props) if (!(still && MOVES.has(k))) v[k] = { n: valueAt(props[k], p), u: props[k][0].u };
    const st = node.style;
    if (v.x || v.y) st.translate = `${v.x ? v.x.n.toFixed(2) + (v.x.u || "px") : "0px"} ${v.y ? v.y.n.toFixed(2) + (v.y.u || "px") : "0px"}`;
    if (v.r) st.rotate = `${v.r.n.toFixed(3)}deg`;
    if (v.s || v.sx || v.sy) st.scale = v.sx ? `${v.sx.n.toFixed(4)} 1` : v.sy ? `1 ${v.sy.n.toFixed(4)}` : `${v.s.n.toFixed(4)}`;
    if (v.o) { st.opacity = v.o.n.toFixed(3); st.visibility = v.o.n < 0.005 ? "hidden" : ""; }
    if (v.clip) st.clipPath = v.clip.n < 0.05 ? "" : `inset(-0.2em ${v.clip.n.toFixed(2)}% -0.2em 0)`;
    if (v.ix) st.clipPath = v.ix.n < 0.05 ? "" : `inset(0 ${v.ix.n.toFixed(2)}${v.ix.u || "%"} round ${Math.min(32, v.ix.n * 12).toFixed(1)}px)`;
  }
  for (const c of r.counts) {
    const n = Math.round(c.a + (c.b - c.a) * clamp((p - c.p0) / (c.p1 - c.p0)));
    if (n !== c.last) { c.node.textContent = String(n); c.last = n; }
  }
  if (r.tc.length) {
    const t = clamp(p) * 60, s = Math.floor(t), f = Math.floor((t - s) * 24);
    const txt = `00:00:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
    for (const n of r.tc) n.textContent = txt;
  }
}

let queued = false, last = 0;
function frame(now) {
  queued = false;
  const dt = last ? Math.min(0.1, (now - last) / 1000) : 1;
  last = now;
  // Lenis already glides the scroll itself (html.lenis), so the shown progress follows it exactly; without it, a damped
  // follow hides a mouse wheel's steps.
  const smooth = root.classList.contains("lenis");
  const k = 1 - Math.exp(-dt / FOLLOW);
  let busy = false;
  // Read every position first, then write every style: interleaving them would force a layout per reel.
  const todo = [];
  for (const r of reels) {
    if (r.done) continue;
    const t = target(r, now);
    if (t !== null) todo.push([r, t]);
  }
  for (const [r, t] of todo) {
    let p = t;
    if (r.mode !== "enter" && !smooth && r.shown !== -1 && !reduce.matches) {
      p = r.shown + (t - r.shown) * k;
      if (Math.abs(t - p) < 0.0004) p = t;
    }
    if (p !== t || (r.mode === "enter" && r.t0 && t < r.end)) busy = true;
    r.shown = p;
    if (r.mode === "enter" && r.t0 && p >= r.end) r.done = true; // played: never measured again
    if (p === r.painted) continue;
    r.painted = p;
    paint(r, p);
  }
  if (busy) request(); else last = 0;
}
const request = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
const rebuild = () => { build(); request(); };

build();
frame(performance.now());
addEventListener("scroll", request, { passive: true });
addEventListener("resize", request);
small.addEventListener("change", rebuild);
reduce.addEventListener("change", () => {
  for (const r of reels) for (const { node } of r.items) for (const k of SET) node.style[k] = "";
  rebuild();
});
root.classList.add("reel-on");
