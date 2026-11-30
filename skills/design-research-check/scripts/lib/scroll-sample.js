// Runs inside the page (lib/inspect.mjs evaluates it once per scroll step). Finds scroll-driven motion that
// document.getAnimations() cannot see: scripts that write transform or opacity on every frame (GSAP ScrollTrigger,
// Lenis with requestAnimationFrame, Framer Motion). It compares the transform and opacity of the elements sampled at
// the previous step, then samples up to 300 visible elements, from one screen above to two below the viewport, for
// the next step. Elements with a running Web Animation are left out: those are recorded already.
() => {
  const vh = innerHeight, prev = window.__drcScrollSnap || null, out = [];
  const sel = (e) => { const t = e.tagName.toLowerCase(); if (e.id) return t + "#" + e.id; const c = String(e.getAttribute("class") || "").trim().split(/\s+/).filter(Boolean).slice(0, 2); return t + (c.length ? "." + c.join(".") : ""); };
  const animated = new Set((document.getAnimations ? document.getAnimations() : []).map((a) => a.effect && a.effect.target).filter(Boolean));
  if (prev) for (const s of prev) {
    const e = s.el;
    if (!e.isConnected || animated.has(e)) continue;
    const st = getComputedStyle(e), props = [];
    if (st.transform !== s.t) props.push("transform");
    if (Math.abs(parseFloat(st.opacity) - s.o) > 0.02) props.push("opacity");
    if (props.length) out.push({ kind: "ScrollDriven", name: props[0], target: sel(e), props });
  }
  const likely = [], rest = [];
  for (const e of document.body.querySelectorAll("*")) {
    if (likely.length >= 300) break;
    if (/^(SCRIPT|STYLE|LINK|META|BR|NOSCRIPT|TEMPLATE)$/.test(e.tagName) || (e.closest("svg") && e.tagName.toLowerCase() !== "svg")) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.bottom < -vh || r.top > 2 * vh) continue;
    const st = getComputedStyle(e);
    if (st.display === "none" || st.visibility === "hidden") continue;
    const s = { el: e, t: st.transform, o: parseFloat(st.opacity) };
    (e.style.transform || e.style.opacity || e.style.translate || st.willChange !== "auto" ? likely : rest).push(s);
  }
  window.__drcScrollSnap = likely.concat(rest).slice(0, 300);
  return out;
}
