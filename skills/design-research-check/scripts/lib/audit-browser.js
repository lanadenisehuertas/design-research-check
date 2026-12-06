// Runs INSIDE the page being audited (a browser context). It is read as text and injected, so it must be
// self-contained: no imports, no Node APIs. Entry point: drcAudit(doc, win) returns { findings, skipped, stats }.
// Findings carry a severity: critical (fix before delivery), major (fix or justify), minor (note).
// Rules follow WCAG 2.2 AA and the priority order accessibility > touch > layout > type > motion.
function drcAudit(doc, win) {
  const findings = [];
  const skipped = { contrast: 0 };
  const add = (id, severity, message, el, extra) => {
    findings.push({ id, severity, message, selector: el ? sel(el) : undefined, ...(extra || {}) });
  };
  function sel(el) {
    if (!el || !el.tagName) return "";
    let s = el.tagName.toLowerCase();
    if (el.id) return s + "#" + el.id;
    const c = (el.getAttribute("class") || "").trim().split(/\s+/).filter(Boolean).slice(0, 2);
    if (c.length) s += "." + c.join(".");
    return s;
  }
  const cs = (el) => win.getComputedStyle(el);
  function visible(el) {
    const s = cs(el);
    if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function parseColor(str) {
    if (!str) return null;
    let m = str.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)$/i);
    if (m) {
      let a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      return { r: +m[1], g: +m[2], b: +m[3], a };
    }
    m = str.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i);
    if (m) {
      let a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      return { r: +m[1] * 255, g: +m[2] * 255, b: +m[3] * 255, a };
    }
    return null; // lab(), oklch() and others: not parsed
  }
  const over = (top, under) => {
    const a = top.a + under.a * (1 - top.a);
    if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
    return {
      r: (top.r * top.a + under.r * under.a * (1 - top.a)) / a,
      g: (top.g * top.a + under.g * under.a * (1 - top.a)) / a,
      b: (top.b * top.a + under.b * under.a * (1 - top.a)) / a,
      a,
    };
  };
  const lum = (c) => {
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => {
    const [hi, lo] = lum(a) > lum(b) ? [a, b] : [b, a];
    return (lum(hi) + 0.05) / (lum(lo) + 0.05);
  };
  // Effective background: composite ancestor background colors. Returns null when an image or gradient sits behind.
  function backgroundOf(el) {
    const layers = [];
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const s = cs(n);
      if (s.backgroundImage && s.backgroundImage !== "none") return null;
      const c = parseColor(s.backgroundColor);
      if (c && c.a > 0) layers.push(c);
      if (c && c.a >= 1) break;
    }
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
    return bg;
  }

  // What is actually painted under a text element that is placed over a sibling (absolute text over a photo, a scrim,
  // a card laid on a band). The ancestor walk cannot see siblings, so it read the section's white as the background of
  // white text on a photograph. Probes a few points inside the box with elementsFromPoint (scrolling the element into
  // view, the caller restores the scroll) and returns { picture: true }, { color } for a solid layer, or null.
  function underneath(el) {
    try {
      el.scrollIntoView({ block: "center", inline: "nearest" });
      const r = el.getBoundingClientRect();
      const pts = [[0.5, 0.5], [0.2, 0.5], [0.8, 0.5], [0.5, 0.25], [0.5, 0.75]].map(([fx, fy]) => [r.left + r.width * fx, r.top + r.height * fy]).filter(([x, y]) => x >= 0 && y >= 0 && x < win.innerWidth && y < win.innerHeight);
      let color = null;
      for (const [x, y] of pts) {
        for (const e of doc.elementsFromPoint(x, y)) {
          if (e === el || el.contains(e)) continue;
          const s = cs(e);
          const ancestor = e.contains(el);
          if (!ancestor && (s.position === "fixed" || s.position === "sticky")) continue; // a bar or overlay drawn above the text
          if (/^(IMG|VIDEO|CANVAS|PICTURE|svg|IFRAME)$/.test(e.tagName) || (s.backgroundImage && s.backgroundImage !== "none")) return { picture: true };
          const c = parseColor(s.backgroundColor);
          if (c && c.a >= 1) { if (!ancestor && !color) color = c; break; }
        }
      }
      return color ? { color } : null;
    } catch (e) {
      return null;
    }
  }

  const vw = win.innerWidth;
  const root = doc.documentElement;

  // 1. Accessibility (critical)
  if (!root.getAttribute("lang")) add("html-lang", "major", "<html> has no lang attribute", root);
  const vp = doc.querySelector('meta[name="viewport"]');
  if (!vp) add("viewport-meta", "major", "no viewport meta tag; mobile browsers will lay the page out at desktop width", null);
  else {
    const c = (vp.getAttribute("content") || "").toLowerCase();
    const max = c.match(/maximum-scale\s*=\s*([\d.]+)/);
    if (/user-scalable\s*=\s*(no|0)/.test(c) || (max && parseFloat(max[1]) < 2)) add("zoom-disabled", "critical", "viewport blocks pinch zoom", null, { detail: c });
  }

  doc.querySelectorAll("img").forEach((img) => {
    if (!img.hasAttribute("alt") && visible(img)) add("img-alt", "critical", "image has no alt attribute (use alt=\"\" if decorative)", img);
  });

  const hasName = (el) => {
    if ((el.getAttribute("aria-label") || "").trim() || (el.getAttribute("title") || "").trim()) return true;
    const lb = el.getAttribute("aria-labelledby");
    if (lb && lb.split(/\s+/).some((id) => (doc.getElementById(id)?.textContent || "").trim())) return true;
    if ((el.textContent || "").trim()) return true;
    if (el.querySelector("img[alt]:not([alt=''])") || el.querySelector("svg title")) return true;
    if (el.tagName === "INPUT" && (el.getAttribute("value") || "").trim()) return true;
    return false;
  };
  doc.querySelectorAll("button, a[href], [role=button]").forEach((el) => {
    if (visible(el) && !hasName(el)) add("control-name", "critical", "button or link has no accessible name (icon-only without aria-label)", el);
  });
  doc.querySelectorAll("input, select, textarea").forEach((el) => {
    const t = (el.getAttribute("type") || "text").toLowerCase();
    if (["hidden", "submit", "button", "reset", "image"].includes(t) || !visible(el)) return;
    const labelled =
      (el.getAttribute("aria-label") || "").trim() ||
      el.getAttribute("aria-labelledby") ||
      (el.getAttribute("title") || "").trim() ||
      el.closest("label") ||
      (el.id && doc.querySelector('label[for="' + el.id.replace(/"/g, '\\"') + '"]'));
    if (!labelled) add("input-label", "critical", "form field has no visible or programmatic label (placeholder is not a label)", el);
  });

  const heads = [...doc.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(visible);
  const h1s = heads.filter((h) => h.tagName === "H1").length;
  if (heads.length && h1s === 0) add("h1-missing", "major", "page has headings but no h1", null);
  if (h1s > 1) add("h1-multiple", "minor", h1s + " h1 elements", null);
  for (let i = 1; i < heads.length; i++) {
    const prev = +heads[i - 1].tagName[1], now = +heads[i].tagName[1];
    if (now > prev + 1) add("heading-skip", "minor", "heading level jumps from h" + prev + " to h" + now, heads[i]);
  }

  // 2. Contrast (critical for body text)
  const seen = new Set();
  const scrolled = [win.scrollX, win.scrollY]; // underneath() scrolls; put the page back for the checks below
  const walker = doc.createTreeWalker(doc.body || root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const text = (node.nodeValue || "").trim();
    const el = node.parentElement;
    if (!text || !el || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName) || !visible(el)) continue;
    const s = cs(el);
    const fg = parseColor(s.color);
    let bg = backgroundOf(el);
    if (!fg || !bg) {
      skipped.contrast++;
      continue;
    }
    let eff = over(fg, bg);
    let r = ratio(eff, bg);
    const size = parseFloat(s.fontSize);
    const bold = parseInt(s.fontWeight, 10) >= 700;
    const large = size >= 24 || (size >= 18.66 && bold);
    const need = large ? 3 : 4.5;
    if (r < need) {
      // Before reporting, look at what is painted under the text: a sibling photo or a solid layer between it and
      // the ancestor whose colour was read.
      const under = underneath(el);
      if (under && under.picture) {
        const key = "pic" + sel(el);
        if (!seen.has(key)) { seen.add(key); add("text-over-picture", "minor", "text sits over a picture: check its contrast by eye on the render, or add a scrim", el, { text: text.slice(0, 40), color: s.color }); }
        skipped.contrast++;
        continue;
      }
      if (under && under.color) { bg = under.color; eff = over(fg, bg); r = ratio(eff, bg); }
    }
    if (r < need) {
      const key = sel(el) + s.color + JSON.stringify(bg);
      if (seen.has(key)) continue;
      seen.add(key);
      add("contrast", "critical", "text contrast " + r.toFixed(2) + ":1, needs " + need + ":1", el, { text: text.slice(0, 40), color: s.color, background: "rgb(" + Math.round(bg.r) + "," + Math.round(bg.g) + "," + Math.round(bg.b) + ")" });
    }
  }

  win.scrollTo(scrolled[0], scrolled[1]);

  // 3. Layout and responsive (critical when content escapes the viewport)
  const sw = root.scrollWidth;
  if (sw > vw + 1) {
    const offenders = [];
    doc.querySelectorAll("body *").forEach((el) => {
      if (!visible(el)) return;
      const r = el.getBoundingClientRect();
      if (r.right > vw + 1 && cs(el).position !== "fixed") offenders.push({ el, over: Math.round(r.right - vw) });
    });
    offenders.sort((a, b) => b.over - a.over);
    add("overflow-x", "critical", "page scrolls horizontally: content is " + (sw - vw) + "px wider than the " + vw + "px viewport", null, {
      offenders: offenders.slice(0, 5).map((o) => sel(o.el) + " (+" + o.over + "px)"),
    });
  }

  // 4. Touch targets and interaction
  const narrow = vw <= 820;
  doc.querySelectorAll("a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button]").forEach((el) => {
    if (!visible(el)) return;
    const s = cs(el);
    if (el.tagName === "A" && s.display === "inline" && el.parentElement && (el.parentElement.textContent || "").trim().length > (el.textContent || "").trim().length + 10) return; // inline link in running text
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) return; // visually hidden until focused (a skip link): not a target yet
    if (r.width < 24 || r.height < 24) add("target-size-min", "major", "interactive target " + Math.round(r.width) + "x" + Math.round(r.height) + "px is under the 24x24 WCAG 2.2 minimum", el);
    else if (narrow && (r.width < 44 || r.height < 44)) add("target-size-touch", "minor", "touch target " + Math.round(r.width) + "x" + Math.round(r.height) + "px is under the recommended 44x44", el);
  });

  // Static CSS: focus outline removal, reduced motion
  let outlineRemoved = 0, anim = false, reduced = false;
  const scan = (rules) => {
    for (const rule of rules) {
      if (rule.type === 4 || rule.type === 12) { // @media, @supports
        if (rule.type === 4 && /prefers-reduced-motion/i.test(rule.conditionText || rule.media?.mediaText || "")) reduced = true;
        scan(rule.cssRules);
      } else if (rule.type === 7) anim = true; // @keyframes
      else if (rule.type === 1) {
        const st = rule.style;
        if (st.animationName && st.animationName !== "none") anim = true;
        if (/transform|translate|scale|rotate/.test(st.transitionProperty || "")) anim = true; // motion, not just color fades
        const removed = st.outlineStyle === "none" || /^0(px)?$/.test(st.outlineWidth || "");
        const hitsFocus = (rule.selectorText || "").split(",").some((part) => /:focus(?!-visible)/.test(part) || /^\s*(a|button|input|select|textarea|summary|\*)\s*$/.test(part));
        if (removed && hitsFocus && !st.boxShadow && !st.borderColor && !st.backgroundColor && !st.textDecoration) outlineRemoved++;
      }
    }
  };
  for (const sheet of doc.styleSheets) {
    let rules;
    try { rules = sheet.cssRules; } catch (e) { continue; } // cross-origin sheet
    if (rules) scan(rules);
  }
  if (outlineRemoved) add("focus-outline-removed", "major", outlineRemoved + " rule(s) remove the focus outline with no replacement style; keyboard users lose their place", null);
  if (anim && !reduced) add("reduced-motion", "major", "page has animation but no prefers-reduced-motion rule", null);

  // 5. Typography
  let tiny = 0, tinyEl = null;
  const w2 = doc.createTreeWalker(doc.body || root, NodeFilter.SHOW_TEXT);
  while ((node = w2.nextNode())) {
    const el = node.parentElement;
    if (!el || !(node.nodeValue || "").trim() || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName) || !visible(el)) continue;
    if (parseFloat(cs(el).fontSize) < 12) { tiny++; tinyEl = tinyEl || el; }
  }
  if (tiny) add("text-tiny", "minor", tiny + " text run(s) under 12px", tinyEl);
  const body = doc.body && parseFloat(cs(doc.body).fontSize);
  if (body && body < 16 && narrow) add("body-text-small", "minor", "body text is " + body + "px; 16px avoids iOS auto-zoom on inputs and reads better on mobile", doc.body);
  doc.querySelectorAll("p").forEach((p) => {
    if (!visible(p) || (p.textContent || "").length < 120) return;
    const fs = parseFloat(cs(p).fontSize);
    const cpl = p.getBoundingClientRect().width / (fs * 0.5);
    if (cpl > 95) add("line-length", "minor", "about " + Math.round(cpl) + " characters per line; 45-75 reads best", p);
  });

  // 6. One system, and content that is actually there. These are the tells of a templated page that a contrast
  // checker misses: content hidden until a scroll script fires, many button looks, a flat heading scale, ragged edges.
  const vh = win.innerHeight || 900;
  const effectiveOpacity = (el) => {
    let o = 1;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) o *= Number(cs(e).opacity);
    return o;
  };
  const textEls = Array.from(doc.querySelectorAll("h1, h2, h3, p, li, blockquote, figcaption"))
    .filter((el) => (el.textContent || "").trim().length > 2 && !el.closest("nav, header, dialog, [hidden], [aria-hidden='true'], details:not([open]), template"));
  const hidden = textEls.filter((el) => {
    const s = cs(el);
    if (s.display === "none") return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
    return s.visibility === "hidden" || effectiveOpacity(el) < 0.05;
  });
  if (hidden.length >= 2 || hidden.some((el) => el.tagName === "H1")) {
    add("hidden-content", "major", hidden.length + " block(s) of text are invisible after load (opacity 0 or hidden), probably waiting for a scroll or script reveal; with scripts off, reduced motion or a missed observer they never appear", hidden[0], { count: hidden.length });
  }

  const actions = Array.from(doc.querySelectorAll("a[href], button, input[type=submit]")).filter((el) => visible(el) && !el.closest("nav, header, footer") && (el.textContent || el.value || "").trim());
  if (actions.length && !actions.some((el) => el.getBoundingClientRect().top < vh)) {
    add("fold-action", "minor", "no call to action outside the navigation in the first screen; the main action sits below the fold", actions[0]);
  }

  // A first screen with nothing made or pictured in it: no photograph, drawing, video or canvas of real size, no
  // background image, and no type large enough to be the picture itself. It passes every other check and still
  // reads as a template (a headline, a line, two buttons, boxes).
  const fw = win.innerWidth || 1440;
  const inFold = (r) => r.bottom > 0 && r.top < vh && r.right > 0 && r.left < fw;
  const area = (r) => Math.max(0, Math.min(r.right, fw) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
  const pictured = Array.from(doc.querySelectorAll("img, svg, video, canvas, picture, [style*='url(']")).some((el) => {
    if (!visible(el)) return false;
    const r = el.getBoundingClientRect();
    return inFold(r) && area(r) >= fw * vh * 0.04;
  }) || Array.from(doc.querySelectorAll("body *")).some((el) => {
    const bi = cs(el).backgroundImage;
    if (!bi || !/url\(/.test(bi)) return false;
    const r = el.getBoundingClientRect();
    return inFold(r) && area(r) >= fw * vh * 0.04;
  });
  const bodySize = parseFloat(cs(doc.querySelector("p") || doc.body).fontSize) || 16;
  const biggest = Math.max(0, ...Array.from(doc.querySelectorAll("h1, h2, p, span, a, strong, b, div"))
    .filter((el) => visible(el) && inFold(el.getBoundingClientRect()) && Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim().length > 1))
    .map((el) => parseFloat(cs(el).fontSize) || 0));
  // In-app screens (settings, tables, dashboards) are tools, not first impressions: a persistent side navigation, or
  // <meta name="design-research-check:kind" content="app-screen">, marks one, and this rule does not apply to it.
  const metaKind = doc.querySelector('meta[name="design-research-check:kind"]');
  const appScreen = (metaKind && /app-screen/.test(metaKind.getAttribute("content") || "")) || Array.from(doc.querySelectorAll("nav, aside")).some((el) => {
    if (!visible(el)) return false;
    const r = el.getBoundingClientRect(), p = cs(el).position;
    return (p === "sticky" || p === "fixed") && r.height >= vh * 0.7 && r.width <= fw * 0.3 && r.left <= 1;
  });
  if (!appScreen && !pictured && biggest < bodySize * 3) {
    add("flat-first-screen", "major", "the first screen has no picture and no large type (largest text " + Math.round(biggest) + "px, body " + Math.round(bodySize) + "px): it reads as a template; show the work, the product or the place, or set a fact large enough to be the picture", doc.querySelector("h1") || doc.body);
  }

  const looks = new Map();
  for (const el of doc.querySelectorAll("button, a[href], input[type=submit]")) {
    if (!visible(el)) continue;
    // a toggle, tab or disclosure is a control with its own look (a segmented switch), not an action button
    if (el.matches("[aria-pressed], [role=tab], [role=switch], [role=radio], [aria-expanded]")) continue;
    const s = cs(el);
    const bg = parseColor(s.backgroundColor);
    const boxed = (bg && bg.a > 0.1) || parseFloat(s.borderTopWidth) > 0;
    if (!boxed || parseFloat(s.paddingLeft) < 8) continue;
    const r = el.getBoundingClientRect();
    const key = [s.backgroundColor, s.borderTopColor, s.borderTopLeftRadius, Math.round(r.height / 4) * 4, s.fontWeight].join("|");
    if (!looks.has(key)) looks.set(key, el);
  }
  if (looks.size > 3) add("button-styles", "major", looks.size + " different button looks; one system uses a primary and a secondary (plus at most a quiet text button)", [...looks.values()][3], { count: looks.size });

  const radii = new Set();
  for (const el of doc.querySelectorAll("body *")) {
    const s = cs(el);
    const rad = parseFloat(s.borderTopLeftRadius);
    if (!rad || rad >= 999 || s.display === "none") continue;
    const bg = parseColor(s.backgroundColor);
    if ((bg && bg.a > 0.1) || parseFloat(s.borderTopWidth) > 0 || el.tagName === "IMG") radii.add(Math.round(rad));
  }
  if (radii.size > 4) add("radius-family", "minor", radii.size + " different corner radii (" + [...radii].sort((a, b) => a - b).join(", ") + "px); pick one family of two or three", null);

  const size = (tag) => { const el = Array.from(doc.querySelectorAll(tag)).find(visible); return el ? parseFloat(cs(el).fontSize) : 0; };
  const [s1, s2, s3] = [size("h1"), size("h2"), size("h3")];
  if (s1 && s2 && s1 / s2 < 1.25) add("heading-scale", "minor", "h1 is only " + (s1 / s2).toFixed(2) + "x the h2 (" + s1 + "px vs " + s2 + "px); a clear scale steps at least 1.25x", null);
  else if (s2 && s3 && s2 / s3 < 1.15) add("heading-scale", "minor", "h2 is only " + (s2 / s3).toFixed(2) + "x the h3; headings read as one level", null);

  for (const section of doc.querySelectorAll("main > section, body > section, main > div > section")) {
    if (!visible(section)) continue;
    const edges = new Set();
    for (const el of section.querySelectorAll("h1, h2, h3, p")) {
      if (!visible(el) || /center|right/.test(cs(el).textAlign) || !(el.textContent || "").trim()) continue;
      const r = el.getBoundingClientRect();
      if (r.width > vw * 0.9) continue;
      edges.add(Math.round(r.left / 4) * 4);
    }
    if (edges.size > 3) { add("edge-lines", "minor", "text in this section starts on " + edges.size + " different left edges; align it to one or two lines", section, { count: edges.size }); break; }
  }

  return { findings, skipped, stats: { viewport: vw, scrollWidth: sw } };
}
