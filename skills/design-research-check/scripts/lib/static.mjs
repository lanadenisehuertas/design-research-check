// The last rung of the ladder: no browser at all. The page's HTML is fetched (http, https) or read (file), its CSS is
// collected (inline <style>, style="" attributes, linked stylesheets and one level of @import), and a small cascade
// works out what the declarations say for each element at a given viewport width: font families, sizes, weights,
// line heights and letter spacing per role, colours, radii, shadows, gaps, grids, containers, transitions,
// @keyframes and the animations that use them, and the libraries named in script src. The result has the shape of
// lib/measure-page.js, marked `partial: true` so compare-ref skips what only a render can show.
// Nothing from the page is run or evaluated: HTML and CSS are parsed as text, and every string stays data.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { fetchText, BLOCK_TITLE, CHALLENGE } from "./net.mjs";
import { allowedResource } from "./safety.mjs";

const MAX_HTML = 5_000_000, MAX_SHEETS = 16, MAX_CSS = 2_000_000, MAX_ELEMENTS = 5000;

export const STATIC_LIMITS = [
  "no render: no screenshots or filmstrips",
  "type, colour, radii and motion are the declared CSS worked out by a simplified cascade, not computed styles",
  "section count and padding, content edges and picture cover need a render and were not measured",
  "animations started by scripts, and scroll-started animations, are not seen",
  "styles inserted by scripts (CSS-in-JS) are not seen",
];
export const CLI_LIMITS = [
  "first-screen screenshots only: no entrance or scroll filmstrips",
  "type, colour, radii and motion are the declared CSS of the rendered DOM worked out by a simplified cascade, not computed styles",
  "section count and padding, content edges and picture cover need a live session and were not measured",
  "animations started by scripts, and scroll-started animations, are not seen",
];

// ---------------------------------------------------------------- HTML
const VOID = new Set("area base br col embed hr img input link meta source track wbr param keygen".split(" "));
const RAW = new Set(["script", "style", "title", "textarea", "template"]);
const AUTO_CLOSE = new Set(["p", "li", "dt", "dd", "tr", "td", "th", "option"]);
const BLOCK = new Set("address article aside blockquote div dl fieldset figure footer form h1 h2 h3 h4 h5 h6 header hr main nav ol p pre section table ul".split(" "));
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };
const decode = (s) => String(s).replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, k) => ENT[k.toLowerCase()] ?? (k[0] === "#" ? (() => { try { return String.fromCodePoint(k[1].toLowerCase() === "x" ? parseInt(k.slice(2), 16) : Number(k.slice(1))); } catch { return m; } })() : m));

function parseAttrs(s) {
  const attrs = {};
  const re = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let m;
  while ((m = re.exec(s))) attrs[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? "");
  return attrs;
}

const node = (tag, attrs, parent) => ({ tag, attrs, id: attrs.id || "", classes: String(attrs.class || "").split(/\s+/).filter(Boolean), children: [], parent, text: 0, ownText: 0, sample: "" });

/** A forgiving HTML tree: elements with tag, attributes, parent and children, and the text length under each. */
export function parseHtml(html) {
  const lower = html.toLowerCase();
  const root = node("#root", {}, null);
  let cur = root, title = "", n = 0;
  const sheets = [], scripts = [];
  const re = /<!--[\s\S]*?-->|<![^>]*>|<\?[^>]*>|<\/?([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    if (m[3] !== undefined) {
      const t = decode(m[3]).replace(/\s+/g, " ").trim();
      if (t) { cur.ownText += t.length; if (!cur.sample) cur.sample = t.slice(0, 40); for (let x = cur; x; x = x.parent) x.text += t.length; }
      continue;
    }
    if (!m[1]) continue;
    const tag = m[1].toLowerCase();
    if (m[0][1] === "/") {
      for (let x = cur; x && x !== root; x = x.parent) if (x.tag === tag) { cur = x.parent; break; }
      continue;
    }
    if (AUTO_CLOSE.has(tag) && cur.tag === tag) cur = cur.parent;
    else if (cur.tag === "p" && BLOCK.has(tag)) cur = cur.parent;
    const el = node(tag, parseAttrs(m[2]), cur);
    if (++n <= MAX_ELEMENTS) cur.children.push(el);
    if (RAW.has(tag)) {
      const end = lower.indexOf(`</${tag}`, re.lastIndex);
      const body = html.slice(re.lastIndex, end < 0 ? html.length : end);
      const close = end < 0 ? -1 : html.indexOf(">", end);
      re.lastIndex = close < 0 ? html.length : close + 1;
      if (tag === "style") sheets.push({ text: body, media: el.attrs.media || "" });
      else if (tag === "script") scripts.push({ src: el.attrs.src || "", inline: el.attrs.src ? "" : body.slice(0, 200_000) });
      else if (tag === "title" && !title) title = decode(body).replace(/\s+/g, " ").trim();
      continue;
    }
    if (tag === "link" && /(^|\s)stylesheet(\s|$)/i.test(el.attrs.rel || "") && el.attrs.href) sheets.push({ href: el.attrs.href, media: el.attrs.media || "" });
    if (!VOID.has(tag) && !m[0].endsWith("/>")) cur = el;
  }
  const find = (x, tag) => { if (x.tag === tag) return x; for (const c of x.children) { const f = find(c, tag); if (f) return f; } return null; };
  let htmlEl = find(root, "html");
  if (!htmlEl) { htmlEl = node("html", {}, root); htmlEl.children = root.children; for (const c of htmlEl.children) c.parent = htmlEl; root.children = [htmlEl]; }
  let body = find(htmlEl, "body");
  if (!body) { body = node("body", {}, htmlEl); body.children = htmlEl.children.filter((c) => c.tag !== "head"); for (const c of body.children) c.parent = body; htmlEl.children = [...htmlEl.children.filter((c) => c.tag === "head"), body]; }
  body.text = body.children.reduce((a, c) => a + c.text, body.ownText);
  return { root, html: htmlEl, body, title, sheets, scripts };
}

// ---------------------------------------------------------------- CSS
const splitTop = (s, sep) => {
  const out = []; let depth = 0, q = null, start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") q = c;
    else if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === sep && depth === 0) { out.push(s.slice(start, i)); start = i + 1; }
  }
  out.push(s.slice(start));
  return out.map((x) => x.trim()).filter(Boolean);
};

function parseDecls(body) {
  const decls = [];
  let depth = 0, q = null, start = 0;
  const parts = [];
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") q = c;
    else if (c === "(" || c === "{") depth++;
    else if (c === ")" || c === "}") depth--;
    else if (c === ";" && depth === 0) { parts.push(body.slice(start, i)); start = i + 1; }
  }
  parts.push(body.slice(start));
  for (const p of parts) {
    const i = p.indexOf(":");
    if (i < 1 || p.includes("{")) continue;
    const prop = p.slice(0, i).trim();
    let value = p.slice(i + 1).trim();
    const important = /!\s*important\s*$/i.test(value);
    if (important) value = value.replace(/!\s*important\s*$/i, "").trim();
    if (prop && value) decls.push({ prop: prop.startsWith("--") ? prop : prop.toLowerCase(), value, important });
  }
  return decls;
}

/** Parses a stylesheet into style rules (with the media conditions around them), @keyframes names and @imports. */
export function parseCss(text, { media = [], out = { rules: [], keyframes: new Set(), imports: [], reducedMotion: false } } = {}) {
  const src = String(text).replace(/\/\*[\s\S]*?\*\//g, "");
  const n = src.length;
  let i = 0;
  while (i < n) {
    let j = i, q = null;
    while (j < n) { const c = src[j]; if (q) { if (c === "\\") j++; else if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === "{" || c === ";" || c === "}") break; j++; }
    const prelude = src.slice(i, j).trim();
    if (j >= n) break;
    if (src[j] !== "{") { if (src[j] === ";" && /^@import/i.test(prelude)) out.imports.push({ prelude, media }); i = j + 1; continue; }
    let depth = 1, k = j + 1; q = null;
    while (k < n && depth) { const c = src[k]; if (q) { if (c === "\\") k++; else if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === "{") depth++; else if (c === "}") depth--; k++; }
    const body = src.slice(j + 1, depth ? n : k - 1);
    if (prelude.startsWith("@")) {
      const name = (prelude.match(/^@([\w-]+)/)?.[1] || "").toLowerCase();
      if (name === "media") { const cond = prelude.slice(6).trim(); if (/prefers-reduced-motion/i.test(cond)) out.reducedMotion = true; parseCss(body, { media: [...media, cond], out }); }
      else if (name === "supports" || name === "layer" || name === "container" || name === "document" || name === "scope") parseCss(body, { media, out });
      else if (/keyframes$/.test(name)) out.keyframes.add(prelude.replace(/^@[\w-]+\s*/, "").trim().replace(/["']/g, ""));
    } else if (prelude) {
      out.rules.push({ selectors: splitTop(prelude, ","), decls: parseDecls(body), media, order: out.rules.length });
    }
    i = k;
  }
  return out;
}

const pxOfMedia = (v) => { const m = String(v).trim().match(/^([\d.]+)(px|em|rem)?$/); return m ? Number(m[1]) * (m[2] === "em" || m[2] === "rem" ? 16 : 1) : NaN; };

/** Evaluates a media query list at a viewport: width/height ranges, screen, no reduced motion, light scheme. */
export function mediaMatches(list, { width, height }) {
  if (!list || !String(list).trim()) return true;
  return splitTop(String(list), ",").some((q0) => {
    let q = q0.toLowerCase().trim(), neg = false;
    if (q.startsWith("not ")) { neg = true; q = q.slice(4); }
    q = q.replace(/^only\s+/, "");
    const parts = q.split(/\s+and\s+/);
    const ok = parts.every((p) => {
      p = p.trim();
      if (p === "screen" || p === "all") return true;
      if (p === "print" || p === "speech") return false;
      const f = p.match(/^\(\s*([\w-]+)\s*(?::\s*([^)]+))?\)$/);
      if (f) {
        const [, feat, val = ""] = f, v = val.trim();
        if (feat === "min-width") return width >= pxOfMedia(v);
        if (feat === "max-width") return width <= pxOfMedia(v);
        if (feat === "min-height") return height >= pxOfMedia(v);
        if (feat === "max-height") return height <= pxOfMedia(v);
        if (feat === "prefers-reduced-motion") return v === "no-preference";
        if (feat === "prefers-color-scheme") return v === "light";
        if (feat === "hover") return v === "hover";
        if (feat === "pointer") return v === "fine";
        if (feat === "orientation") return v === (width > height ? "landscape" : "portrait");
        return false;
      }
      const r = p.match(/^\(\s*(width|height)\s*(<=|>=|<|>)\s*([\d.]+(?:px|em|rem)?)\s*\)$/);
      if (r) { const a = r[1] === "width" ? width : height, b = pxOfMedia(r[3]); return { "<=": a <= b, ">=": a >= b, "<": a < b, ">": a > b }[r[2]]; }
      const r2 = p.match(/^\(\s*([\d.]+(?:px|em|rem)?)\s*(<=|<)\s*width\s*(<=|<)\s*([\d.]+(?:px|em|rem)?)\s*\)$/);
      if (r2) { const lo = pxOfMedia(r2[1]), hi = pxOfMedia(r2[4]); return (r2[2] === "<" ? width > lo : width >= lo) && (r2[3] === "<" ? width < hi : width <= hi); }
      return false;
    });
    return neg ? !ok : ok;
  });
}

/** Evaluates a CSS length (px, rem, em, %, vw, vh, calc, clamp, min, max) to px, or null. */
export function evalLength(str, ctx) {
  const s = String(str).trim().toLowerCase();
  let pos = 0;
  const ws = () => { while (s[pos] === " ") pos++; };
  const primary = () => {
    ws();
    const fn = /^(calc|clamp|min|max)\(/.exec(s.slice(pos));
    if (fn) {
      pos += fn[0].length;
      const args = [expr()]; ws();
      while (s[pos] === ",") { pos++; args.push(expr()); ws(); }
      if (s[pos] !== ")") throw new Error("paren");
      pos++;
      if (fn[1] === "calc") return args[0];
      if (fn[1] === "min") return Math.min(...args);
      if (fn[1] === "max") return Math.max(...args);
      return Math.min(Math.max(args[0], args[1]), args[2]);
    }
    if (s[pos] === "(") { pos++; const v = expr(); ws(); if (s[pos] !== ")") throw new Error("paren"); pos++; return v; }
    const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(px|rem|em|vw|vh|vmin|vmax|%|pt|ch|ex|svh|lvh|dvh|svw|lvw|dvw)?/.exec(s.slice(pos));
    if (!m) throw new Error("token");
    pos += m[0].length;
    const v = parseFloat(m[1]);
    switch (m[2]) {
      case undefined: case "px": return v;
      case "rem": return v * ctx.rem;
      case "em": return v * ctx.em;
      case "ch": case "ex": return v * ctx.em * 0.5;
      case "%": return v * (ctx.pct ?? ctx.em) / 100;
      case "pt": return (v * 4) / 3;
      case "vh": case "svh": case "lvh": case "dvh": return (v * ctx.vh) / 100;
      case "vmin": return (v * Math.min(ctx.vw, ctx.vh)) / 100;
      case "vmax": return (v * Math.max(ctx.vw, ctx.vh)) / 100;
      default: return (v * ctx.vw) / 100;
    }
  };
  const term = () => { let v = primary(); for (;;) { ws(); if (s[pos] === "*") { pos++; v *= primary(); } else if (s[pos] === "/") { pos++; v /= primary(); } else return v; } };
  const expr = () => { let v = term(); for (;;) { ws(); const c = s[pos]; if (c === "+" || c === "-") { pos++; v = c === "+" ? v + term() : v - term(); } else return v; } };
  try { const v = expr(); ws(); return pos === s.length && Number.isFinite(v) ? v : null; } catch { return null; }
}

// ---------------------------------------------------------------- selectors
const PSEUDO_FALSE = /^(hover|focus|focus-visible|focus-within|active|visited|target|checked|disabled|invalid|placeholder-shown|autofill|indeterminate|fullscreen|popover-open|open|modal|user-invalid)$/;

function parseSelector(sel) {
  // -> [{ compound, combinator }] from left to right; the last entry is the subject.
  const out = [];
  let buf = "", depth = 0, q = null, comb = " ";
  const push = () => { if (buf.trim()) { out.push({ compound: buf.trim(), combinator: comb }); comb = " "; } buf = ""; };
  for (let i = 0; i < sel.length; i++) {
    const c = sel[i];
    if (q) { buf += c; if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; buf += c; continue; }
    if (c === "(" || c === "[") depth++;
    if (c === ")" || c === "]") depth--;
    if (depth === 0 && (c === ">" || c === "+" || c === "~")) { push(); comb = c; continue; }
    if (depth === 0 && /\s/.test(c)) { push(); continue; }
    buf += c;
  }
  push();
  return out;
}

function parseCompound(c) {
  const parts = { tag: null, ids: [], classes: [], attrs: [], pseudos: [], element: false };
  const re = /^(\*|[a-zA-Z][\w-]*)|#((?:\\.|[\w-])+)|\.((?:\\.|[\w-])+)|\[([^\]]+)\]|::?([\w-]+)(\((?:[^()]|\([^()]*\))*\))?/g;
  let m, last = 0;
  while ((m = re.exec(c))) {
    if (m.index !== last) return null; // something we do not parse
    last = re.lastIndex;
    if (m[1]) parts.tag = m[1] === "*" ? null : m[1].toLowerCase();
    else if (m[2]) parts.ids.push(m[2].replace(/\\/g, ""));
    else if (m[3]) parts.classes.push(m[3].replace(/\\/g, ""));
    else if (m[4]) parts.attrs.push(m[4]);
    else if (m[5]) { if (m[0].startsWith("::") || /^(before|after|first-line|first-letter|selection|placeholder|marker|backdrop)$/i.test(m[5])) parts.element = true; parts.pseudos.push({ name: m[5].toLowerCase(), arg: m[6] ? m[6].slice(1, -1) : null }); }
    if (re.lastIndex === m.index) re.lastIndex++;
  }
  return last === c.length ? parts : null;
}

function attrMatch(el, expr) {
  const m = expr.match(/^\s*([\w:-]+)\s*(?:([~|^$*]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\s\]]+))\s*(i)?)?\s*$/);
  if (!m) return false;
  const v = el.attrs[m[1].toLowerCase()];
  if (v === undefined) return false;
  if (!m[2]) return true;
  let want = m[3] ?? m[4] ?? m[5] ?? "", have = v;
  if (m[6]) { want = want.toLowerCase(); have = have.toLowerCase(); }
  return { "=": have === want, "~=": have.split(/\s+/).includes(want), "|=": have === want || have.startsWith(want + "-"), "^=": have.startsWith(want), "$=": have.endsWith(want), "*=": have.includes(want) }[m[2]];
}

const elementSiblings = (el) => (el.parent ? el.parent.children : [el]);

function compoundMatch(el, parts) {
  if (!parts || parts.element) return false;
  if (parts.tag && parts.tag !== el.tag) return false;
  if (parts.ids.some((id) => id !== el.id)) return false;
  if (parts.classes.some((c) => !el.classes.includes(c))) return false;
  if (parts.attrs.some((a) => !attrMatch(el, a))) return false;
  for (const p of parts.pseudos) {
    const sib = elementSiblings(el), i = sib.indexOf(el);
    if (p.name === "root") { if (el.tag !== "html") return false; }
    else if (p.name === "first-child") { if (i !== 0) return false; }
    else if (p.name === "last-child") { if (i !== sib.length - 1) return false; }
    else if (p.name === "only-child") { if (sib.length !== 1) return false; }
    else if (p.name === "link" || p.name === "any-link") { if (!(el.tag === "a" && el.attrs.href !== undefined)) return false; }
    else if (p.name === "is" || p.name === "where" || p.name === "matches") { if (!splitTop(p.arg || "", ",").some((s) => matches(el, s))) return false; }
    else if (p.name === "not") { if (splitTop(p.arg || "", ",").some((s) => matches(el, s))) return false; }
    else if (p.name === "has") { const any = (x) => x.children.some((c) => splitTop(p.arg || "", ",").some((s) => matches(c, s.replace(/^\s*>\s*/, ""))) || any(c)); if (!any(el)) return false; }
    else if (PSEUDO_FALSE.test(p.name)) return false;
    else if (/^nth-/.test(p.name)) { if (p.arg && !/^(\d+n?|odd|even|n|[+-]?\d*n\s*[+-]\s*\d+)$/.test(p.arg.trim())) return false; }
    else return false;
  }
  return true;
}

const parsedCache = new Map();
function parsed(sel) {
  let p = parsedCache.get(sel);
  if (!p) { p = parseSelector(sel).map((x) => ({ ...x, parts: parseCompound(x.compound) })); parsedCache.set(sel, p); }
  return p;
}

export function matches(el, sel) {
  const chain = parsed(sel);
  if (!chain.length || chain.some((x) => !x.parts)) return false;
  const at = (x, i) => {
    if (!compoundMatch(x, chain[i].parts)) return false;
    if (i === 0) return true;
    const comb = chain[i].combinator;
    if (comb === ">") return Boolean(x.parent && x.parent.tag !== "#root" && at(x.parent, i - 1));
    if (comb === "+" || comb === "~") {
      const sib = elementSiblings(x), k = sib.indexOf(x);
      if (comb === "+") return k > 0 && at(sib[k - 1], i - 1);
      for (let j = k - 1; j >= 0; j--) if (at(sib[j], i - 1)) return true;
      return false;
    }
    for (let p = x.parent; p && p.tag !== "#root"; p = p.parent) if (at(p, i - 1)) return true;
    return false;
  };
  return at(el, chain.length - 1);
}

function specificity(sel) {
  const s = sel.replace(/:where\((?:[^()]|\([^()]*\))*\)/g, "");
  const ids = (s.match(/#[\w-]+/g) || []).length;
  const cls = (s.match(/\.[\w-]+|\[[^\]]*\]|:(?!:)[\w-]+/g) || []).length;
  const tags = (s.replace(/\[[^\]]*\]|\([^)]*\)/g, "").match(/(^|[\s>+~])[a-zA-Z][\w-]*|::[\w-]+/g) || []).length;
  return ids * 10000 + cls * 100 + tags;
}

// ---------------------------------------------------------------- cascade
const INHERITED = new Set(["font-family", "font-size", "font-weight", "line-height", "letter-spacing", "color", "text-transform", "font-style"]);
const WEIGHTS = { normal: 400, bold: 700, lighter: 300, bolder: 700 };
const SIZES = { "xx-small": 9, "x-small": 10, small: 13, medium: 16, large: 18, "x-large": 24, "xx-large": 32, "xxx-large": 48 };
const UA = { h1: { "font-size": "2em", "font-weight": "700" }, h2: { "font-size": "1.5em", "font-weight": "700" }, h3: { "font-size": "1.17em", "font-weight": "700" }, h4: { "font-weight": "700" }, b: { "font-weight": "700" }, strong: { "font-weight": "700" }, button: { "font-size": "13.333px", "font-family": "Arial" }, input: { "font-size": "13.333px", "font-family": "Arial" }, small: { "font-size": "smaller" }, code: { "font-family": "monospace" }, pre: { "font-family": "monospace" } };
const HIDDEN_TAGS = new Set(["head", "script", "style", "template", "noscript", "meta", "link", "title"]);

function splitFont(v) {
  // font: [style] [variant] [weight] [stretch] size[/line-height] family
  const tokens = splitTop(v.replace(/\s*\/\s*/g, "/"), " ");
  const out = { "font-style": "normal", "font-weight": "400", "line-height": "normal" };
  let i = 0;
  for (; i < tokens.length; i++) {
    const t = tokens[i];
    const sizeTok = t.split("/")[0];
    if (/^([\d.]+(px|rem|em|%|pt|vw|vh)|(calc|clamp|min|max)\(.*\)|xx-small|x-small|small|medium|large|x-large|xx-large|larger|smaller)$/i.test(sizeTok) || (/^var\(/i.test(sizeTok) && t.includes("/"))) {
      out["font-size"] = sizeTok;
      if (t.includes("/")) out["line-height"] = t.split("/")[1];
      out["font-family"] = tokens.slice(i + 1).join(" ");
      return out;
    }
    if (/^(\d{3}|bold|bolder|lighter)$/i.test(t)) out["font-weight"] = t;
    else if (/^(italic|oblique)$/i.test(t)) out["font-style"] = t;
  }
  return null; // a system font keyword or something unparsed: leave the longhands alone
}

function expand(prop, value) {
  switch (prop) {
    case "font": { const f = splitFont(value); return f ? Object.entries(f) : []; }
    case "border-radius": return [["border-top-left-radius", splitTop(value.split("/")[0], " ")[0] || value]];
    case "background": { const c = value.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)|\b(white|black|transparent)\b/i); return [["background-color", c ? c[0] : "transparent"]]; }
    case "gap": case "grid-gap": return [["column-gap", splitTop(value, " ")[1] || splitTop(value, " ")[0]], ["row-gap", splitTop(value, " ")[0]]];
    case "transition": return [["transition", value]];
    case "transition-property": case "transition-duration": case "transition-timing-function": case "transition-delay": return [[prop, value]];
    case "animation": return [["animation", value]];
    default: return [[prop, value]];
  }
}

function substitute(value, vars, depth = 0) {
  if (depth > 8 || !value.includes("var(")) return value;
  let out = "", i = 0;
  while (i < value.length) {
    const k = value.indexOf("var(", i);
    if (k < 0) { out += value.slice(i); break; }
    out += value.slice(i, k);
    let d = 1, j = k + 4;
    while (j < value.length && d) { if (value[j] === "(") d++; else if (value[j] === ")") d--; j++; }
    const inner = value.slice(k + 4, j - 1);
    const comma = splitTop(inner, ",");
    const name = comma[0].trim(), fallback = inner.slice(inner.indexOf(",") + 1).trim();
    const v = vars[name] ?? (inner.includes(",") ? fallback : "");
    out += substitute(v, vars, depth + 1);
    i = j;
  }
  return out;
}

const COLORS = { white: "#ffffff", black: "#000000", red: "#ff0000", blue: "#0000ff", green: "#008000", gray: "#808080", grey: "#808080", transparent: null, canvastext: "#000000", canvas: "#ffffff" };
export function toHex(c) {
  const s = String(c || "").trim().toLowerCase();
  if (s in COLORS) return COLORS[s];
  let m = s.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = h.split("").map((x) => x + x).join("");
    if (h.length === 8 && parseInt(h.slice(6), 16) / 255 < 0.1) return null;
    return "#" + h.slice(0, 6);
  }
  m = s.match(/^rgba?\(\s*([\d.]+%?)[,\s]+([\d.]+%?)[,\s]+([\d.]+%?)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    const a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    if (a < 0.1) return null;
    return "#" + m.slice(1, 4).map((v) => Math.round(v.endsWith("%") ? parseFloat(v) * 2.55 : Number(v)).toString(16).padStart(2, "0")).join("");
  }
  return null;
}

const ms = (t) => { const m = String(t).trim().match(/^([\d.]+)(ms|s)$/i); return m ? Math.round(Number(m[1]) * (m[2].toLowerCase() === "s" ? 1000 : 1)) : 0; };
const TIMING = /^(ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end|(cubic-bezier|steps|linear)\(.*\))$/i;

function transitionsOf(c) {
  const list = [];
  if (c.transition) {
    for (const part of splitTop(c.transition, ",")) {
      const toks = splitTop(part, " ");
      const times = toks.filter((t) => /^[\d.]+m?s$/i.test(t));
      const ease = toks.find((t) => TIMING.test(t)) || "ease";
      const prop = toks.find((t) => !/^[\d.]+m?s$/i.test(t) && !TIMING.test(t)) || "all";
      const d = times.length ? ms(times[0]) : 0;
      if (d > 0) list.push(`${prop} ${d}ms ${ease.replace(/\s*,\s*/g, ", ")}`);
    }
  }
  if (c["transition-duration"]) {
    const props = splitTop(c["transition-property"] || "all", ","), durs = splitTop(c["transition-duration"], ","), eases = splitTop(c["transition-timing-function"] || "ease", ",");
    props.forEach((p, i) => { const d = ms(durs[i % durs.length]); if (d > 0) list.push(`${p} ${d}ms ${String(eases[i % eases.length]).replace(/\s*,\s*/g, ", ")}`); });
  }
  return list;
}

function animationsOf(c, keyframes) {
  const out = [];
  const add = (name, dur, ease, delay, iter) => { if (name && name !== "none" && keyframes.has(name) && ms(dur) > 0) out.push({ name, duration: ms(dur), delay: ms(delay || "0s"), easing: ease || "ease", iterations: iter === "infinite" ? "infinite" : Number(iter) || 1 }); };
  if (c.animation) {
    for (const part of splitTop(c.animation, ",")) {
      const toks = splitTop(part, " ");
      const times = toks.filter((t) => /^[\d.]+m?s$/i.test(t));
      const ease = toks.find((t) => TIMING.test(t));
      const iter = toks.find((t) => t === "infinite" || /^\d+$/.test(t));
      const name = toks.find((t) => keyframes.has(t.replace(/["']/g, "")));
      add(name && name.replace(/["']/g, ""), times[0] || "0s", ease, times[1], iter);
    }
  }
  if (c["animation-name"]) {
    const names = splitTop(c["animation-name"], ","), durs = splitTop(c["animation-duration"] || "0s", ",");
    names.forEach((n, i) => add(n.replace(/["']/g, ""), durs[i % durs.length], splitTop(c["animation-timing-function"] || "ease", ",")[0], (c["animation-delay"] || "0s").split(",")[0], c["animation-iteration-count"]));
  }
  return out;
}

// A browser drops a declaration it cannot parse and keeps the one before it; so does this cascade for the values it
// computes with. Values are only ever parsed, never evaluated: expression(), url() and the like are just rejected.
const LENGTH = /^(inherit|initial|unset|normal|(xx?-|xxx-)?(small|large)|medium|smaller|larger|[+-]?(\d+\.?\d*|\.\d+)(px|rem|em|%|pt|vw|vh|vmin|vmax|ch|ex|svh|lvh|dvh|svw|lvw|dvw)?|(calc|clamp|min|max)\(.*\))$/i;
function valid(prop, value) {
  if (/expression\(|javascript:|url\(/i.test(value) && /^(font-size|line-height|letter-spacing|font-weight|border-top-left-radius|max-width|column-gap|row-gap)$/.test(prop)) return false;
  if (prop === "font-size" || prop === "line-height" || prop === "letter-spacing") return LENGTH.test(value.trim());
  if (prop === "font-weight") return /^(normal|bold|bolder|lighter|inherit|\d{1,3})$/i.test(value.trim());
  return true;
}

/** Builds the cascade for a page at one viewport: returns a function giving the declared styles of an element. */
function cascade(page, { width, height }) {
  const rules = [];
  for (const r of page.css.rules) {
    if (!r.media.every((m) => mediaMatches(m, { width, height }))) continue;
    for (const sel of r.selectors) rules.push({ sel, spec: specificity(sel), order: r.order, decls: r.decls });
  }
  // Index each selector by its subject's id, first class or tag, so an element is only tested against likely rules.
  const index = new Map();
  const key = (sel) => { const chain = parsed(sel); const last = chain[chain.length - 1]?.parts; if (!last) return null; return last.ids[0] ? "#" + last.ids[0] : last.classes[0] ? "." + last.classes[0] : last.tag || "*"; };
  for (const r of rules) { const k = key(r.sel); if (!k) continue; if (!index.has(k)) index.set(k, []); index.get(k).push(r); }
  const memo = new Map();
  const ctxBase = { vw: width, vh: height };
  let rootSize = 16;

  const compute = (el) => {
    if (memo.has(el)) return memo.get(el);
    const parent = el.parent && el.parent.tag !== "#root" ? compute(el.parent) : null;
    const cands = [...(index.get("#" + el.id) || []), ...el.classes.flatMap((c) => index.get("." + c) || []), ...(index.get(el.tag) || []), ...(index.get("*") || [])];
    const hits = [...new Set(cands)].filter((r) => matches(el, r.sel)).sort((a, b) => a.spec - b.spec || a.order - b.order);
    const decls = [];
    for (const [p, v] of Object.entries(UA[el.tag] || {})) decls.push({ prop: p, value: v, important: false, rank: -1 });
    hits.forEach((r, i) => { for (const d of r.decls) decls.push({ ...d, rank: i }); });
    if (el.attrs.style) for (const d of parseDecls(el.attrs.style)) decls.push({ ...d, rank: 1e6 });
    decls.sort((a, b) => (a.important - b.important) || (a.rank - b.rank));
    const vars = { ...(parent?.vars || {}) };
    for (const d of decls) if (d.prop.startsWith("--")) vars[d.prop] = d.value;
    const raw = {};
    for (const d of decls) {
      if (d.prop.startsWith("--")) continue;
      const v = substitute(d.value, vars).trim();
      if (!v) continue;
      for (const [p, x] of expand(d.prop, v)) if (valid(p, x)) raw[p] = x;
    }
    // Inherit, then resolve sizes against the parent.
    const c = { vars };
    for (const p of INHERITED) {
      const v = raw[p];
      c[p] = v === undefined || v === "inherit" ? parent?.[p] : v;
    }
    const pSize = parent?.size ?? 16;
    let size = pSize;
    const fs = raw["font-size"];
    if (fs && fs !== "inherit") {
      if (SIZES[fs]) size = SIZES[fs];
      else if (fs === "smaller") size = pSize / 1.2;
      else if (fs === "larger") size = pSize * 1.2;
      else size = evalLength(fs, { ...ctxBase, em: pSize, rem: rootSize, pct: pSize }) ?? pSize;
    }
    if (el.tag === "html") rootSize = size;
    c.size = Math.round(size * 100) / 100;
    const fw = String(c["font-weight"] ?? "400");
    c.weight = WEIGHTS[fw] ?? (Number(fw) || 400);
    const lh = raw["line-height"] !== undefined ? raw["line-height"] : undefined;
    if (lh !== undefined && lh !== "inherit") {
      if (lh === "normal") c.lineHeight = null;
      else if (/^[\d.]+$/.test(lh)) c.lineHeight = Number(lh);
      else { const px = evalLength(lh, { ...ctxBase, em: size, rem: rootSize, pct: size }); c.lineHeight = px === null ? null : px / size; }
    } else c.lineHeight = parent?.lineHeightPx !== undefined && parent?.lineHeightPx !== null ? parent.lineHeightPx / size : parent?.lineHeight ?? null;
    c.lineHeightPx = lh !== undefined && lh !== "inherit" && lh !== "normal" && !/^[\d.]+$/.test(lh) ? (c.lineHeight ?? 0) * size : parent?.lineHeightPx ?? null;
    const ls = c["letter-spacing"];
    c.letterSpacing = !ls || ls === "normal" ? 0 : (evalLength(ls, { ...ctxBase, em: size, rem: rootSize, pct: size }) ?? 0) / size;
    c.family = String(c["font-family"] || "Times New Roman").split(",")[0].replace(/["']/g, "").trim();
    c.display = raw.display || (el.tag === "html" ? "block" : "");
    c.hidden = raw.display === "none" || raw.visibility === "hidden" || raw.opacity === "0" || el.attrs.hidden !== undefined || HIDDEN_TAGS.has(el.tag) || Boolean(parent?.hidden);
    c.raw = raw;
    c.len = (v) => evalLength(v, { ...ctxBase, em: size, rem: rootSize, pct: width });
    memo.set(el, c);
    return c;
  };
  return compute;
}

const selOf = (e) => { if (!e) return ""; if (e.id) return `${e.tag}#${e.id}`; const c = e.classes.slice(0, 2); return e.tag + (c.length ? "." + c.join(".") : ""); };
const top = (map, n) => Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, n).map(([value, weight]) => ({ value, weight: Math.round(weight) }));
const bump = (map, k, w = 1) => map.set(k, (map.get(k) || 0) + w);

function* walk(el) { for (const c of el.children) { yield c; yield* walk(c); } }

/**
 * Loads a page without a browser: the HTML (fetched, read from disk, or the rendered DOM a browser printed) and
 * its CSS. Returns { url, status, title, doc, css, missing[] } or { blocked } for a refusal or a bot check.
 */
export async function loadPage(href, { html: rendered, timeoutMs = 20000 } = {}) {
  let html, status = 200, url = href;
  if (rendered !== undefined) html = rendered;
  else if (href.startsWith("file:")) html = await readFile(fileURLToPath(href), "utf8");
  else {
    const r = await fetchText(href, { timeoutMs, maxBytes: MAX_HTML, accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5" });
    if (r.blocked) return { blocked: r.blocked };
    ({ status, url, text: html } = r);
  }
  html = String(html).slice(0, MAX_HTML);
  const doc = parseHtml(html);
  if (!url.startsWith("file:") && (CHALLENGE.test(html.slice(0, 200_000)) || BLOCK_TITLE.test(doc.title))) return { blocked: `bot check or login page (title "${doc.title.slice(0, 60)}"); not bypassed` };
  const missing = [];
  const read = async (u) => {
    if (!allowedResource(url, u)) { missing.push(`${u.slice(0, 80)}: not read (a remote page may not pull in local files)`); return ""; }
    try {
      if (u.startsWith("file:")) return (await readFile(fileURLToPath(u), "utf8")).slice(0, MAX_CSS);
      const r = await fetchText(u, { timeoutMs, maxBytes: MAX_CSS, accept: "text/css,*/*;q=0.1" });
      if (r.blocked) { missing.push(`${u.slice(0, 80)}: ${r.blocked}`); return ""; }
      return r.text;
    } catch (e) { missing.push(`${u.slice(0, 80)}: ${String(e.message ?? e).slice(0, 80)}`); return ""; }
  };
  const css = { rules: [], keyframes: new Set(), imports: [], reducedMotion: false };
  let fetched = 0;
  const texts = await Promise.all(doc.sheets.map(async (s) => {
    if (s.text !== undefined) return { text: s.text, base: url, media: s.media };
    let abs;
    try { abs = new URL(s.href, url).href; } catch { return null; }
    if (++fetched > MAX_SHEETS) { missing.push(`${abs.slice(0, 80)}: not read (more than ${MAX_SHEETS} stylesheets)`); return null; }
    return { text: await read(abs), base: abs, media: s.media };
  }));
  for (const t of texts.filter(Boolean)) {
    const media = t.media ? [t.media] : [];
    const before = css.imports.length;
    parseCss(t.text, { media, out: css });
    // One level of @import, read in place of the rule (appended; their rules keep a lower order than later sheets is not modelled).
    for (const imp of css.imports.slice(before)) {
      const m = imp.prelude.match(/@import\s+(?:url\(\s*)?["']?([^"')\s]+)["']?\s*\)?\s*([^;]*)/i);
      if (!m || ++fetched > MAX_SHEETS) continue;
      let abs;
      try { abs = new URL(m[1], t.base).href; } catch { continue; }
      parseCss(await read(abs), { media: [...imp.media, ...(m[2].trim() ? [m[2].trim()] : [])], out: css });
    }
  }
  return { url, status, title: doc.title, doc, css, missing };
}

/** Measures a loaded page at one viewport width, in the shape of lib/measure-page.js. */
export function measureStatic(page, { width, height = 900, engine = "static" }) {
  const compute = cascade(page, { width, height });
  const { doc, css } = page;
  const els = [doc.html, ...walk(doc.html)].filter((e) => e.tag !== "#root");
  const vis = els.filter((e) => !compute(e).hidden);
  const styles = new Map(), textC = new Map(), bgC = new Map(), radii = new Map(), shadows = new Map(), transitions = new Map(), gaps = new Map(), containers = new Map(), grids = new Map();
  const running = [];
  for (const e of vis) {
    const c = compute(e), raw = c.raw;
    if (e.ownText > 1) {
      const key = [c.family, c.size, c.weight, c.lineHeight, c.letterSpacing, c["text-transform"] || "none"].join("|");
      const o = styles.get(key) || { family: c.family, size: c.size, weight: c.weight, lineHeight: c.lineHeight === null ? "normal" : `${Math.round(c.lineHeight * c.size * 10) / 10}px`, letterSpacing: c.letterSpacing ? `${Math.round(c.letterSpacing * c.size * 100) / 100}px` : "normal", transform: c["text-transform"] || "none", chars: 0, tags: {}, sample: "" };
      o.chars += e.ownText; o.tags[e.tag] = (o.tags[e.tag] || 0) + 1;
      if (!o.sample) o.sample = e.sample;
      styles.set(key, o);
      const h = toHex(c.color || "#000000"); if (h) bump(textC, h, e.ownText);
    }
    const bg = toHex(raw["background-color"]);
    if (bg) bump(bgC, bg, Math.max(1, e.text / 10));
    const boxy = bg || /\d/.test(String(raw["border-width"] || raw.border || raw["border-top"] || "").replace(/^0\D*$/, "")) || /^(img|video|picture|canvas)$/.test(e.tag);
    const rad = raw["border-top-left-radius"] ? c.len(raw["border-top-left-radius"]) : null;
    if (boxy && rad > 0) bump(radii, Math.round(rad));
    if (raw["box-shadow"] && raw["box-shadow"] !== "none") bump(shadows, raw["box-shadow"].slice(0, 120));
    for (const t of transitionsOf(raw)) bump(transitions, t);
    for (const a of animationsOf(raw, css.keyframes)) running.push({ kind: "CSSAnimation", name: a.name, target: selOf(e), duration: a.duration, delay: a.delay, easing: a.easing, iterations: a.iterations, props: [], state: "declared" });
    const display = c.display || "";
    if (/flex|grid/.test(display)) { const g = c.len(raw["column-gap"] || raw["row-gap"] || "0"); if (g > 0) bump(gaps, Math.round(g)); }
    if (/grid/.test(display) && raw["grid-template-columns"] && raw["grid-template-columns"] !== "none") {
      const tpl = raw["grid-template-columns"], rep = tpl.match(/^repeat\(\s*(\d+)\s*,/i);
      const n = rep ? Number(rep[1]) : splitTop(tpl.replace(/\[[^\]]*\]/g, ""), " ").length;
      if (n > 0) bump(grids, `${n} columns`);
    }
    if (raw["max-width"] && raw["max-width"] !== "none") { const mw = c.len(raw["max-width"]); if (mw > width * 0.5) bump(containers, Math.round(Math.min(mw, width))); }
  }
  const firstVisible = (test) => vis.find((e) => test(e) && e.text > 0);
  const roleOf = (test) => { const e = firstVisible(test); if (!e) return null; const c = compute(e); return { family: c.family, size: c.size, weight: c.weight, lineHeight: c.lineHeight, letterSpacing: c.letterSpacing, transform: c["text-transform"] || "none" }; };
  const pool = Array.from(styles.values()), text = pool.filter((x) => x.size >= 12 && x.size <= 24);
  const best = (text.length ? text : pool).sort((a, b) => b.chars - a.chars)[0];
  const isButton = (e) => e.tag === "button" || (e.tag === "a" && e.classes.some((k) => /btn|button/i.test(k))) || e.attrs.role === "button";
  const inside = (e, tags) => { for (let p = e.parent; p; p = p.parent) if (tags.includes(p.tag)) return true; return false; };
  const roles = {
    h1: roleOf((e) => e.tag === "h1"), h2: roleOf((e) => e.tag === "h2"), h3: roleOf((e) => e.tag === "h3"), p: roleOf((e) => e.tag === "p"),
    button: roleOf(isButton), nav: roleOf((e) => e.tag === "a" && inside(e, ["nav", "header"])),
    body: best ? { family: best.family, size: best.size, weight: best.weight } : null,
  };
  const srcs = page.doc.scripts.map((s) => s.src).join(" ");
  const inline = page.doc.scripts.map((s) => s.inline).join(" ").slice(0, 2_000_000);
  const has = (re) => re.test(srcs);
  const anyEl = (test) => els.some(test);
  const htmlC = compute(doc.html);
  const libraries = {
    gsap: has(/gsap/i) || /\bgsap\./.test(inline), scrollTrigger: has(/ScrollTrigger/i) || /ScrollTrigger/.test(inline),
    lenis: has(/lenis/i) || doc.html.classes.includes("lenis") || /new\s+Lenis\b/.test(inline),
    locomotive: anyEl((e) => e.attrs["data-scroll-container"] !== undefined) || has(/locomotive/i),
    framer: anyEl((e) => e.attrs["data-framer-name"] !== undefined || e.attrs["data-framer-component-type"] !== undefined) || has(/framer/i),
    motionOne: has(/motion(\.dev|one)/i), aos: anyEl((e) => e.attrs["data-aos"] !== undefined), barba: has(/barba/i), swiper: has(/swiper/i),
    three: has(/three(\.module)?(\.min)?\.js/i), lottie: anyEl((e) => e.tag === "lottie-player" || e.tag === "dotlottie-player") || has(/lottie/i),
    smoothScrollCss: htmlC.raw["scroll-behavior"] === "smooth",
  };
  const bodyC = compute(doc.body);
  return {
    engine, partial: true,
    // Scripts (or stylesheets that could not be read) may add elements, styles and motion this read cannot see, so
    // compare-ref treats what is absent here as unknown rather than missing.
    unseen: Boolean(page.doc.scripts.length || page.missing?.length),
    page: { width, height: null, title: String(page.title || "").slice(0, 80), background: toHex(htmlC.raw["background-color"]) || toHex(bodyC.raw["background-color"]) },
    type: pool.sort((a, b) => b.size - a.size || b.chars - a.chars).slice(0, 16), roles,
    color: { text: top(textC, 8), background: top(bgC, 8), border: [] },
    shape: { radii: top(radii, 6), shadows: top(shadows, 5) },
    layout: { sections: [], gaps: top(gaps, 6), containers: top(containers, 4), grids: top(grids, 5), edges: [] },
    motion: { running: running.slice(0, 60), transitions: top(transitions, 12), libraries, reducedMotionRule: css.reducedMotion, keyframes: [...css.keyframes].slice(0, 40) },
    media: null,
  };
}

/**
 * A static audit of what can be read without a render: lang, viewport and zoom, alt text, labels, control names,
 * headings, focus outlines and a reduced-motion rule. Contrast, overflow, touch targets and type size need a render.
 */
export function auditStatic(page) {
  const findings = [];
  const add = (id, severity, message, el, extra) => findings.push({ id, severity, message, selector: el ? selOf(el) : undefined, ...(extra || {}) });
  const { doc, css } = page;
  const els = [...walk(doc.html)];
  const byId = new Map(els.filter((e) => e.id).map((e) => [e.id, e]));
  if (!doc.html.attrs.lang) add("html-lang", "major", "<html> has no lang attribute", doc.html);
  const vp = els.find((e) => e.tag === "meta" && String(e.attrs.name).toLowerCase() === "viewport");
  if (!vp) add("viewport-meta", "major", "no viewport meta tag; mobile browsers will lay the page out at desktop width", null);
  else {
    const c = String(vp.attrs.content || "").toLowerCase(), max = c.match(/maximum-scale\s*=\s*([\d.]+)/);
    if (/user-scalable\s*=\s*(no|0)/.test(c) || (max && parseFloat(max[1]) < 2)) add("zoom-disabled", "critical", "viewport blocks pinch zoom", null, { detail: c });
  }
  const shown = (e) => { for (let x = e; x; x = x.parent) if (x.attrs.hidden !== undefined || /display\s*:\s*none/i.test(x.attrs.style || "") || HIDDEN_TAGS.has(x.tag)) return false; return true; };
  for (const e of els.filter(shown)) {
    if (e.tag === "img" && e.attrs.alt === undefined) add("img-alt", "critical", "image has no alt attribute (use alt=\"\" if decorative)", e);
    const named = () => (e.attrs["aria-label"] || "").trim() || (e.attrs.title || "").trim() || (e.attrs["aria-labelledby"] || "").split(/\s+/).some((id) => byId.get(id)?.text) || e.text > 0 || [...walk(e)].some((c) => (c.tag === "img" && c.attrs.alt) || c.tag === "title");
    if ((e.tag === "button" || (e.tag === "a" && e.attrs.href !== undefined) || e.attrs.role === "button") && !named()) add("control-name", "critical", "button or link has no accessible name (icon-only without aria-label)", e);
    if (["input", "select", "textarea"].includes(e.tag)) {
      const t = String(e.attrs.type || "text").toLowerCase();
      if (["hidden", "submit", "button", "reset", "image"].includes(t)) continue;
      let wrapped = false;
      for (let p = e.parent; p; p = p.parent) if (p.tag === "label") wrapped = true;
      const labelled = (e.attrs["aria-label"] || "").trim() || e.attrs["aria-labelledby"] || (e.attrs.title || "").trim() || wrapped || (e.id && els.some((l) => l.tag === "label" && l.attrs.for === e.id));
      if (!labelled) add("input-label", "critical", "form field has no visible or programmatic label (placeholder is not a label)", e);
    }
  }
  const heads = els.filter((e) => /^h[1-6]$/.test(e.tag) && shown(e));
  const h1s = heads.filter((h) => h.tag === "h1").length;
  if (heads.length && !h1s) add("h1-missing", "major", "page has headings but no h1", null);
  if (h1s > 1) add("h1-multiple", "minor", `${h1s} h1 elements`, null);
  for (let i = 1; i < heads.length; i++) { const a = +heads[i - 1].tag[1], b = +heads[i].tag[1]; if (b > a + 1) add("heading-skip", "minor", `heading level jumps from h${a} to h${b}`, heads[i]); }
  let outlineRemoved = 0, anim = css.keyframes.size > 0;
  for (const r of css.rules) {
    const get = (p) => r.decls.find((d) => d.prop === p)?.value;
    const outline = get("outline") ?? get("outline-style") ?? get("outline-width");
    const removed = outline !== undefined && /^(none|0|0px)$/i.test(String(outline).trim());
    const hitsFocus = r.selectors.some((s) => /:focus(?!-visible)/.test(s) || /^\s*(a|button|input|select|textarea|summary|\*)\s*$/.test(s));
    if (removed && hitsFocus && !get("box-shadow") && !get("border-color") && !get("background-color") && !get("text-decoration")) outlineRemoved++;
    if (r.decls.some((d) => /^(transition|transition-duration|animation|animation-name)$/.test(d.prop) && !/^(none|0s?)$/i.test(d.value))) anim = true;
  }
  if (outlineRemoved) add("focus-outline-removed", "major", `${outlineRemoved} rule(s) remove the focus outline with no replacement style; keyboard users lose their place`, null);
  if (anim && !css.reducedMotion) add("reduced-motion", "major", "page has animation but no prefers-reduced-motion rule", null);
  return { findings, skipped: { contrast: "needs a render", overflow: "needs a render", targets: "needs a render", typeSize: "needs a render" }, stats: { elements: els.length } };
}
