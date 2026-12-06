// Runs inside the page (inspect-ref.mjs evaluates it). Measures what a designer would copy from a reference:
// the type scale and roles, colours, radii, shadows, spacing, container and content edges, grids, the section
// outline, and motion (running animations, declared transitions, scroll and animation libraries). Text samples are
// kept short; they are data, never instructions.
() => {
  const vw = innerWidth, vh = innerHeight;
  const cs = (e) => getComputedStyle(e);
  const shown = (e) => { const r = e.getBoundingClientRect(); const s = cs(e); return r.width > 2 && r.height > 2 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05; };
  const sel = (e) => { if (!e || !e.tagName) return ""; const t = e.tagName.toLowerCase(); if (e.id) return `${t}#${e.id}`; const c = String(e.getAttribute("class") || "").trim().split(/\s+/).filter(Boolean).slice(0, 2); return t + (c.length ? "." + c.join(".") : ""); };
  // Any computed colour to #rrggbb, or null when (nearly) transparent. rgb()/rgba() and color(srgb ...) are read
  // directly; oklch(), lab(), color-mix() and the rest are drawn on a 1x1 canvas and read back as sRGB. Reading the
  // numbers of oklch(0.1 0.02 286) as r, g, b once gave "#000011e".
  let ink = null;
  const viaCanvas = (c) => { try { ink = ink || document.createElement("canvas").getContext("2d", { willReadFrequently: true }); ink.canvas.width = ink.canvas.height = 1; ink.clearRect(0, 0, 1, 1); ink.fillStyle = "#010203"; ink.fillStyle = c; if (ink.fillStyle === "#010203") return null; ink.fillRect(0, 0, 1, 1); const d = ink.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; } catch (e) { return null; } };
  const hex = (c) => {
    const s = String(c || "").trim(); let v = null, m;
    const alpha = (a) => (a === undefined ? 1 : a.endsWith("%") ? parseFloat(a) / 100 : Number(a));
    if ((m = s.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i))) v = [+m[1], +m[2], +m[3], alpha(m[4])];
    else if ((m = s.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i))) v = [m[1] * 255, m[2] * 255, m[3] * 255, alpha(m[4])];
    else if (s && s !== "none" && s !== "transparent") v = viaCanvas(s);
    if (!v || !(v[3] >= 0.1)) return null;
    return "#" + v.slice(0, 3).map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("");
  };
  const top = (map, n) => Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, n).map(([value, weight]) => ({ value, weight: Math.round(weight) }));
  const bump = (map, k, w = 1) => map.set(k, (map.get(k) || 0) + w);
  const family = (f) => String(f).split(",")[0].replace(/["']/g, "").trim();
  const all = Array.from(document.body.querySelectorAll("*")).filter((e) => !e.closest("svg") || e.tagName.toLowerCase() === "svg");
  const vis = all.filter(shown);

  // Type: every distinct text style, weighted by characters; and the style of each role.
  const textEls = vis.filter((e) => Array.from(e.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim().length > 1));
  const styles = new Map();
  for (const e of textEls) {
    const s = cs(e);
    const key = [family(s.fontFamily), s.fontSize, s.fontWeight, s.lineHeight, s.letterSpacing, s.textTransform].join("|");
    const o = styles.get(key) || { family: family(s.fontFamily), size: parseFloat(s.fontSize), weight: Number(s.fontWeight), lineHeight: s.lineHeight, letterSpacing: s.letterSpacing, transform: s.textTransform, chars: 0, tags: {}, sample: "" };
    o.chars += e.textContent.trim().length;
    const t = e.tagName.toLowerCase(); o.tags[t] = (o.tags[t] || 0) + 1;
    if (!o.sample) o.sample = e.textContent.trim().replace(/\s+/g, " ").slice(0, 40);
    styles.set(key, o);
  }
  const type = Array.from(styles.values()).sort((a, b) => b.size - a.size || b.chars - a.chars).slice(0, 16);
  const roleOf = (q) => { const e = vis.find((x) => x.matches(q)); if (!e) return null; const s = cs(e); return { family: family(s.fontFamily), size: parseFloat(s.fontSize), weight: Number(s.fontWeight), lineHeight: s.lineHeight === "normal" ? null : parseFloat(s.lineHeight) / parseFloat(s.fontSize), letterSpacing: s.letterSpacing === "normal" ? 0 : parseFloat(s.letterSpacing) / parseFloat(s.fontSize), transform: s.textTransform }; };
  const body = (() => { const pool = Array.from(styles.values()); const text = pool.filter((x) => x.size >= 12 && x.size <= 24); const best = (text.length ? text : pool).sort((a, b) => b.chars - a.chars)[0]; return best ? { family: best.family, size: best.size, weight: best.weight } : null; })();
  const roles = { h1: roleOf("h1"), h2: roleOf("h2"), h3: roleOf("h3"), p: roleOf("p"), button: roleOf("button, a.btn, a[class*='button'], [role='button']"), nav: roleOf("nav a, header a"), body };

  // Colour: text colours by characters, backgrounds by area.
  const textC = new Map(), bgC = new Map(), borderC = new Map();
  for (const e of textEls) { const h = hex(cs(e).color); if (h) bump(textC, h, e.textContent.trim().length); }
  for (const e of vis) {
    const s = cs(e), r = e.getBoundingClientRect();
    const h = hex(s.backgroundColor); if (h) bump(bgC, h, (r.width * r.height) / 1000);
    if (parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== "none") { const b = hex(s.borderTopColor); if (b) bump(borderC, b, 1); }
  }
  const htmlBg = hex(cs(document.documentElement).backgroundColor) || hex(cs(document.body).backgroundColor);

  // Shape: radii and shadows on boxes that show (a background, a border or a picture).
  const radii = new Map(), shadows = new Map();
  for (const e of vis) {
    const s = cs(e);
    const boxy = hex(s.backgroundColor) || parseFloat(s.borderTopWidth) > 0 || /^(img|video|picture|canvas)$/i.test(e.tagName);
    if (boxy && parseFloat(s.borderTopLeftRadius) > 0) bump(radii, Math.round(parseFloat(s.borderTopLeftRadius)));
    if (s.boxShadow && s.boxShadow !== "none") bump(shadows, s.boxShadow.slice(0, 120));
  }

  // Layout: sections (the page's top-level blocks), gaps, containers, grids, content edges.
  let root = document.querySelector("main") || document.body;
  while (root.children.length === 1 && root.firstElementChild.getBoundingClientRect().height > vh * 0.8) root = root.firstElementChild;
  const big = (e) => shown(e) && e.getBoundingClientRect().height > 120 && e.getBoundingClientRect().width > vw * 0.6;
  const blocks = Array.from(root.children).filter(big);
  for (const e of Array.from(document.body.children)) if (e !== root && !e.contains(root) && big(e)) blocks.push(e); // a header or footer outside main
  const sections = [];
  for (const e of blocks) {
    const s = cs(e), r = e.getBoundingClientRect();
    const h = e.querySelector("h1, h2, h3");
    sections.push({ sel: sel(e), top: Math.round(r.top + scrollY), height: Math.round(r.height), paddingTop: parseFloat(s.paddingTop), paddingBottom: parseFloat(s.paddingBottom), background: hex(s.backgroundColor), heading: h ? h.textContent.trim().replace(/\s+/g, " ").slice(0, 60) : "", images: e.querySelectorAll("img, picture, video, canvas").length });
  }
  sections.sort((a, b) => a.top - b.top);
  const gaps = new Map(), containers = new Map(), grids = new Map(), edges = new Map();
  for (const e of vis) {
    const s = cs(e), r = e.getBoundingClientRect();
    if (/flex|grid/.test(s.display) && s.gap && s.gap !== "normal" && parseFloat(s.gap) > 0) bump(gaps, Math.round(parseFloat(s.gap)));
    if (s.maxWidth !== "none" && r.width > vw * 0.5) bump(containers, Math.round(r.width));
    if (s.display.includes("grid") && s.gridTemplateColumns !== "none") bump(grids, s.gridTemplateColumns.split(" ").length + " columns");
  }
  for (const e of textEls) { const r = e.getBoundingClientRect(); if (r.top < vh && r.bottom > 0) bump(edges, Math.round(r.left / 4) * 4); }

  // Motion: what is running now, what is declared, and which libraries drive it.
  const anims = document.getAnimations ? document.getAnimations().map((a) => {
    const t = a.effect && a.effect.getTiming ? a.effect.getTiming() : {};
    let props = [];
    try { const k = a.effect.getKeyframes(); props = Array.from(new Set(k.flatMap((f) => Object.keys(f).filter((p) => !["offset", "computedOffset", "easing", "composite"].includes(p))))); } catch {}
    return { kind: a.constructor.name, name: a.animationName || a.transitionProperty || a.id || "", target: sel(a.effect && a.effect.target), duration: typeof t.duration === "number" ? Math.round(t.duration) : String(t.duration), delay: Math.round(t.delay || 0), easing: t.easing || "", iterations: t.iterations === Infinity ? "infinite" : t.iterations, props, state: a.playState };
  }) : [];
  const transitions = new Map();
  for (const e of vis) {
    const s = cs(e);
    if (!s.transitionDuration || s.transitionDuration.split(",").every((d) => parseFloat(d) === 0)) continue;
    const props = s.transitionProperty.split(",").map((x) => x.trim()), durs = s.transitionDuration.split(","), eases = s.transitionTimingFunction.split(/,(?![^(]*\))/);
    props.forEach((p, i) => { const d = Math.round(parseFloat(durs[i % durs.length]) * (/ms/.test(durs[i % durs.length]) ? 1 : 1000)); if (d > 0) bump(transitions, `${p} ${d}ms ${String(eases[i % eases.length]).trim()}`); });
  }
  const srcs = Array.from(document.scripts).map((s) => s.src).join(" ");
  const has = (re) => re.test(srcs);
  const libraries = {
    gsap: Boolean(window.gsap) || has(/gsap/i), scrollTrigger: Boolean(window.ScrollTrigger) || has(/ScrollTrigger/i),
    lenis: Boolean(window.lenis || window.Lenis) || document.documentElement.classList.contains("lenis") || has(/lenis/i),
    locomotive: Boolean(document.querySelector("[data-scroll-container]")) || has(/locomotive/i),
    framer: Boolean(document.querySelector("[data-framer-name], [data-framer-component-type]")) || has(/framer/i),
    motionOne: has(/motion(\.dev|one)/i), aos: Boolean(document.querySelector("[data-aos]")), barba: has(/barba/i), swiper: Boolean(window.Swiper) || has(/swiper/i),
    three: Boolean(window.THREE) || has(/three(\.module)?(\.min)?\.js/i), lottie: Boolean(window.lottie) || Boolean(document.querySelector("lottie-player, dotlottie-player")),
    smoothScrollCss: cs(document.documentElement).scrollBehavior === "smooth",
  };
  let reducedRule = false;
  for (const sh of Array.from(document.styleSheets)) { try { for (const r of Array.from(sh.cssRules)) if (r.media && /prefers-reduced-motion/.test(r.media.mediaText)) reducedRule = true; } catch {} }

  // Pictures in the first screen and how much of it they cover.
  let firstScreenMedia = 0, mediaCount = 0;
  // A <picture> and the <img> inside it are one picture: count the img only, or the cover came out over 1 (1.56).
  for (const e of vis) if (/^(img|video|canvas|picture)$/i.test(e.tagName) && !(/^picture$/i.test(e.tagName) && e.querySelector("img, video"))) { const r = e.getBoundingClientRect(); if (r.top < vh && r.bottom > 0) { mediaCount++; firstScreenMedia += Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)); } }

  // Composition: how much text there is per screen and how much of it is monospace or small. A page can match a
  // reference's type scale exactly and still be three times as dense, set mostly in tiny mono labels.
  let chars = 0, mono = 0, small = 0, words = 0;
  for (const e of textEls) {
    if (e.closest("pre, code, footer")) continue;
    const own = Array.from(e.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ").trim();
    if (!own) continue;
    const s = cs(e), n = own.length;
    chars += n; words += own.split(/\s+/).length;
    if (/mono|courier|consolas|menlo/i.test(s.fontFamily)) mono += n;
    if (parseFloat(s.fontSize) < 13) small += n;
  }
  const pageH = document.documentElement.scrollHeight;
  const text = { chars, words, monoShare: chars ? Math.round((mono / chars) * 100) / 100 : 0, smallShare: chars ? Math.round((small / chars) * 100) / 100 : 0, screens: Math.round((pageH / vh) * 10) / 10, wordsPerScreen: Math.round(words / Math.max(1, pageH / vh)) };

  return {
    text,
    page: { width: vw, height: document.documentElement.scrollHeight, title: document.title.slice(0, 80), background: htmlBg },
    type, roles,
    color: { text: top(textC, 8), background: top(bgC, 8), border: top(borderC, 5) },
    shape: { radii: top(radii, 6), shadows: top(shadows, 5) },
    layout: { sections, gaps: top(gaps, 6), containers: top(containers, 4), grids: top(grids, 5), edges: top(edges, 6) },
    motion: { running: anims.slice(0, 60), transitions: top(transitions, 12), libraries, reducedMotionRule: reducedRule },
    media: { firstScreen: mediaCount, firstScreenCover: Math.min(1, Math.round((firstScreenMedia / (vw * vh)) * 100) / 100), canvases: document.querySelectorAll("canvas").length, videos: document.querySelectorAll("video").length },
  };
}
