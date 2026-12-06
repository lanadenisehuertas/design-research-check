// Runs INSIDE the page (a browser context), read as text and injected like audit-browser.js: self-contained, no
// imports. Entry point: drcType(doc, win) returns { findings, stats }.
// It measures the typographic craft a senior designer checks by eye and an accessibility audit does not: line length,
// widows and runts, rag, leading, scale contrast, small caps tracking, figures, punctuation and the number of
// families. Everything is measured from the rendered lines, so it is true at this width only. Severity: major (fix or
// justify), minor (note). Nothing here is critical: these are craft, not access.
function drcType(doc, win) {
  const findings = [];
  const cs = (el) => win.getComputedStyle(el);
  function sel(el) {
    if (!el || !el.tagName) return "";
    let s = el.tagName.toLowerCase();
    if (el.id) return s + "#" + el.id;
    const c = (el.getAttribute("class") || "").trim().split(/\s+/).filter(Boolean).slice(0, 2);
    if (c.length) s += "." + c.join(".");
    return s;
  }
  const add = (id, severity, message, el, extra) => findings.push({ id, severity, message, selector: sel(el), ...(extra || {}) });
  function visible(el) {
    const s = cs(el);
    if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  const px = (v) => parseFloat(v) || 0;
  const vw = win.innerWidth;

  // the line boxes of an element's own text, from word ranges
  function lines(el) {
    const walker = doc.createTreeWalker(el, 4);
    const words = [];
    let n;
    while ((n = walker.nextNode())) {
      if (n.parentElement && n.parentElement.closest("code, pre, kbd, samp, svg, [aria-hidden='true']")) continue;
      const re = /\S+/g;
      let m;
      while ((m = re.exec(n.data))) {
        const r = doc.createRange();
        r.setStart(n, m.index);
        r.setEnd(n, m.index + m[0].length);
        const rect = r.getClientRects()[0];
        if (rect && rect.width > 0) words.push({ w: m[0], top: Math.round(rect.top), left: rect.left, right: rect.right });
      }
    }
    const out = [];
    for (const w of words) {
      const last = out[out.length - 1];
      if (last && Math.abs(last.top - w.top) < 3) { last.words.push(w.w); last.right = Math.max(last.right, w.right); last.left = Math.min(last.left, w.left); }
      else out.push({ top: w.top, left: w.left, right: w.right, words: [w.w] });
    }
    return out;
  }

  const TEXT = "p, li, blockquote, dd, figcaption";
  const HEAD = "h1, h2, h3";
  const families = new Map();
  const sizes = { body: [], h1: [], h2: [], h3: [] };
  let checked = 0;

  for (const el of doc.querySelectorAll(TEXT + ", " + HEAD)) {
    if (!visible(el) || el.closest("nav, footer, pre, code, [aria-hidden='true'], .sr-only")) continue;
    if (el.querySelector("p, div, ul, ol, dl, figure, table, h1, h2, h3, h4, section")) continue; // a container, not a text block
    const text = (el.textContent || "").replace(/\s+/g, " ").trim();
    if (text.length < 2) continue;
    const s = cs(el);
    const size = px(s.fontSize);
    const fam = s.fontFamily.split(",")[0].replace(/["']/g, "").trim();
    families.set(fam, (families.get(fam) || 0) + text.length);
    const isHead = /^H[1-3]$/.test(el.tagName);
    if (isHead) sizes[el.tagName.toLowerCase()].push(size);
    else if (text.length > 80) sizes.body.push(size);
    if (checked++ > 400) break;

    const ls = lines(el);
    if (!ls.length) continue;
    const lh = s.lineHeight === "normal" ? size * 1.2 : px(s.lineHeight);
    const ratio = lh / size;

    // widows and runts: a last line of one short word
    if (ls.length >= 2) {
      const lastLine = ls[ls.length - 1];
      if (lastLine.words.length === 1 && lastLine.words[0].length <= 12) {
        if (isHead) add("type-widow-heading", "major", "the heading ends on one word alone on its last line (\"" + lastLine.words[0] + "\"); rebalance with text-wrap: balance or rewrite", el, { text: text.slice(0, 60) });
        else if (ls.length >= 3 && text.length > 120) add("type-runt", "minor", "the paragraph ends with one word on its own line; text-wrap: pretty usually fixes it", el, { text: text.slice(0, 60) });
      }
    }

    if (!isHead && text.length > 160 && ls.length >= 3) {
      const full = ls.slice(0, -1);
      const cpl = full.reduce((a, l) => a + l.words.join(" ").length, 0) / full.length;
      if (cpl > 90) add("type-measure-long", "major", "about " + Math.round(cpl) + " characters per line; body text reads best at 45 to 75 (set max-width around 65ch)", el, { cpl: Math.round(cpl) });
      else if (cpl < 32 && vw >= 700) add("type-measure-short", "minor", "about " + Math.round(cpl) + " characters per line at this width; the column is choppy, widen it or reduce the size", el, { cpl: Math.round(cpl) });
      // rag: left-aligned text whose line ends vary a lot, or a staircase
      if (/left|start/.test(s.textAlign)) {
        const widths = full.map((l) => l.right - l.left);
        const max = Math.max(...widths);
        const short = widths.filter((w) => w < max * 0.7).length;
        if (full.length >= 4 && short / full.length > 0.34) add("type-rag", "minor", "the right edge is ragged: " + short + " of " + full.length + " lines stop short; check hyphenation and the measure", el);
      }
      if (ratio < 1.3) add("type-leading-tight", "major", "body leading is " + ratio.toFixed(2) + "; text under 24px needs about 1.4 to 1.7", el);
      else if (ratio > 1.95) add("type-leading-loose", "minor", "body leading is " + ratio.toFixed(2) + "; lines start to drift apart past about 1.8", el);
      if (s.textAlign === "justify" && s.hyphens !== "auto") add("type-justify", "minor", "justified text without hyphens: auto opens rivers of space", el);
    }

    if (isHead && size >= 40 && ls.length >= 2 && ratio > 1.3) add("type-leading-display", "minor", "display leading is " + ratio.toFixed(2) + " at " + Math.round(size) + "px; large type usually sits at 0.9 to 1.15", el);

    // capitals: set in caps at text sizes, tracked out
    const caps = s.textTransform === "uppercase" || (/^[^a-z]{6,}$/.test(text) && /[A-Z]{4}/.test(text));
    if (caps && size <= 18 && px(s.letterSpacing) <= 0.01 * size) add("type-caps-tracking", "minor", "small capitals with no letter-spacing look cramped; track them +0.04 to +0.1em", el);
    if (caps && text.length > 140) add("type-caps-long", "minor", "a long passage set in capitals is slow to read; keep caps to labels and short lines", el);

    // punctuation a typesetter would fix
    if (!el.closest("code, pre")) {
      if (/(^|[\s(])["'][A-Za-z]|[A-Za-z.,!?]["'](\s|$|[.,;:)])/.test(text) && !/[‘’“”]/.test(text)) add("type-straight-quotes", "minor", "straight quotes; use curly quotes (“ ”, ’)", el, { text: text.slice(0, 60) });
      if (/\s--\s|\w--\w/.test(text)) add("type-double-hyphen", "minor", "a double hyphen; use an en dash (–) or em dash (—)", el);
      if (/\d\s?x\s?\d/.test(text)) add("type-times", "minor", "an x between numbers; use the multiplication sign (×)", el, { text: text.slice(0, 60) });
      if (/\.\.\./.test(text)) add("type-ellipsis", "minor", "three full stops; use the ellipsis character (…)", el);
    }
  }

  // tables and figures: numbers in columns need tabular figures
  for (const el of doc.querySelectorAll("td, th, [class*='price'], [class*='stat'], [class*='num']")) {
    if (!visible(el)) continue;
    const t = (el.textContent || "").trim();
    if (!/\d/.test(t) || t.replace(/[^\d]/g, "").length < t.replace(/\s/g, "").length * 0.5) continue;
    const s = cs(el);
    if (!/tabular-nums/.test(s.fontVariantNumeric) && !/mono/i.test(s.fontFamily)) {
      add("type-tabular", "minor", "numbers in a column or stat without tabular figures; set font-variant-numeric: tabular-nums so they align", el);
      break;
    }
  }

  // scale: the hierarchy should be visible from across the room
  const med = (a) => (a.length ? a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0);
  const body = med(sizes.body) || 16;
  const h1 = med(sizes.h1), h2 = med(sizes.h2), h3 = med(sizes.h3);
  const root = doc.querySelector("h1");
  if (h1 && h1 / body < 2) add("type-scale-flat", "major", "the h1 is only " + (h1 / body).toFixed(1) + "x the body size; a designed first screen usually has 3x or more", root);
  if (h2 && h3 && h2 / h3 < 1.15) add("type-scale-steps", "minor", "h2 and h3 are nearly the same size (" + Math.round(h2) + " and " + Math.round(h3) + "px); each level should step at least 1.2x", doc.querySelector("h2"));
  if (body && body < 15 && vw <= 600) add("type-body-small", "minor", "body text is " + body + "px on a phone; 16px or more reads without zooming", doc.body);

  const fams = [...families.entries()].sort((a, b) => b[1] - a[1]);
  if (fams.length > 3) add("type-families", "minor", fams.length + " type families in running text (" + fams.map((f) => f[0]).join(", ") + "); a system usually needs two, three at most", doc.body);

  // Page texture: the tells of the dark developer-tool template, which pass every per-element check. Small monospace
  // labels everywhere, most of the text under 13px, a section for every idea, a strip of big numbers with captions,
  // and fake window chrome around every picture.
  let chars = 0, mono = 0, small = 0;
  for (const el of doc.querySelectorAll("body *")) {
    if (el.closest("pre, code, footer, nav, [aria-hidden='true'], .sr-only, svg")) continue;
    const own = Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ").replace(/\s+/g, " ").trim();
    if (own.length < 2 || !visible(el)) continue;
    const st = cs(el);
    chars += own.length;
    if (/mono|courier|consolas|menlo/i.test(st.fontFamily)) mono += own.length;
    if (px(st.fontSize) < 13) small += own.length;
  }
  const monoShare = chars ? mono / chars : 0, smallShare = chars ? small / chars : 0;
  if (vw >= 700 && chars > 600) {
    if (monoShare > 0.25) add("page-mono-heavy", "major", Math.round(monoShare * 100) + "% of the text is set in monospace; mono reads as code, so keep it to code, file names and figures in tables (under about 15%)", doc.body, { share: +monoShare.toFixed(2) });
    if (smallShare > 0.3) add("page-small-text", "major", Math.round(smallShare * 100) + "% of the text is under 13px; a page that is mostly small print reads as a dashboard, not a story. Cut labels and set what is left at 15px or more", doc.body, { share: +smallShare.toFixed(2) });
  }
  const main = doc.querySelector("main") || doc.body;
  const secs = Array.from(main.querySelectorAll("section")).filter((x) => !x.parentElement.closest("section") && visible(x));
  if (vw >= 700 && secs.length > 7) add("page-too-many-sections", "major", secs.length + " top-level sections; a landing page that feels designed usually tells one story in 4 to 7. Merge or cut, so each section does one job", main, { sections: secs.length });
  // a row of 3 to 5 siblings that each lead with a big figure: the default proof strip
  for (const row of doc.querySelectorAll("ul, ol, dl, div")) {
    const kids = Array.from(row.children).filter(visible);
    if (kids.length < 3 || kids.length > 5) continue;
    const figs = kids.filter((k) => { const big = Array.from(k.querySelectorAll("*")).find((x) => px(cs(x).fontSize) >= Math.max(40, (med(sizes.body) || 16) * 2.5) && /^[\d.,%$×x→+\s/]+$/.test((x.textContent || "").trim())); return Boolean(big); });
    if (figs.length === kids.length) { add("page-stat-strip", "minor", "a row of " + kids.length + " big numbers with captions, the default proof strip; put the figure in a sentence, a chart or the diagram it belongs to", row); break; }
  }
  // Text on the page edge: a section's own padding rule beat the container's padding (a bug three runs shipped).
  if (vw >= 700) {
    const flush = Array.from(doc.querySelectorAll("h1, h2, h3, p, li, a, button")).find((el) => {
      if (!visible(el) || el.closest("nav, [aria-hidden='true'], .sr-only, .skip")) return false;
      const r = el.getBoundingClientRect(); const own = (el.textContent || "").trim();
      return own.length > 1 && r.width > 0 && (r.left < 8 || r.right > vw - 8) && r.top < doc.documentElement.scrollHeight;
    });
    if (flush) add("page-edge-flush", "major", "text touches the edge of the page; a section's padding rule probably overrode the container's side padding", flush);
  }
  const chrome = doc.querySelectorAll("[class*='dots'], [class*='traffic'], [class*='titlebar'], [class*='title-bar'], [class*='win-bar'], [class*='window-bar']").length;
  if (chrome >= 4) add("page-window-chrome", "minor", chrome + " fake window title bars (three dots); frame one hero product shot at most and let the rest stand on the page", doc.body, { count: chrome });

  return { findings, stats: { viewport: vw, body, h1, h2, h3, monoShare: +monoShare.toFixed(2), smallShare: +smallShare.toFixed(2), sections: secs.length, scale: h1 && body ? +(h1 / body).toFixed(2) : null, families: fams.map((f) => f[0]) } };
}
