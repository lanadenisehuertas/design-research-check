// Static scan for the default choices that make a page read as AI-generated ("AI slop tells").
// A tell is a default, not a crime: the scan lists them so the baseline names concrete problems and the
// final render can show they were replaced on purpose. It reads source text only; it does not render.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";

const EXT = new Set([".html", ".htm", ".css", ".scss", ".sass", ".less", ".jsx", ".tsx", ".js", ".ts", ".vue", ".svelte", ".astro", ".mdx"]);
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", "out", ".next", ".nuxt", ".svelte-kit", "coverage", "design-research-check", "vendor"]);

const PURPLE = "(#(?:6366f1|4f46e5|4338ca|818cf8|8b5cf6|7c3aed|6d28d9|a855f7|9333ea|7e22ce|c084fc|a78bfa|d946ef|ec4899)|\\b(?:purple|indigo|violet|fuchsia)\\b)";

/** Each tell: id, severity (high | medium | low), what it is, and a per-line regex. */
export const TELLS = [
  { id: "purple-gradient", severity: "high", what: "purple/indigo/violet gradient", re: new RegExp(`(linear|radial|conic)-gradient\\([^;\\n]*${PURPLE}|\\b(from|via|to)-(purple|indigo|violet|fuchsia)-\\d{2,3}\\b`, "i") },
  { id: "gradient-text", severity: "high", what: "gradient-filled text", re: /background-clip:\s*text|-webkit-background-clip:\s*text|\bbg-clip-text\b/i },
  { id: "emoji-icon", severity: "high", what: "emoji used as icon or label", re: /[\u{1F300}-\u{1FAFF}\u{2728}\u{26A1}\u{2B50}\u{2615}\u{2705}\u{274C}]/u },
  { id: "filler-copy", severity: "medium", what: "stock marketing phrase", re: /\b(elevate your|unlock (the|your)|seamless(ly)?\b|supercharge|revolutioni[sz]e|next[- ]level|empower(s|ing)? (you|your)|effortless(ly)?\b|cutting[- ]edge|game[- ]chang|join our community|discover (premium|the power|the future)|transform your|all[- ]in[- ]one|unleash|look no further|in today's fast[- ]paced)/i },
  { id: "generic-cta", severity: "low", what: "generic call to action", re: />\s*(get started|learn more|sign up now|start your journey|explore( more| now)?|discover( more)?|click here|read more)\s*</i },
  // Copy devices that survive word lists ("second-generation" slop): the frame says nothing about this client.
  { id: "copy-device", severity: "medium", what: "stock sentence frame (\"where X meets Y\", \"not just X, it's Y\", \"more than just\")", re: /\bwhere [\w\s-]{2,30} meets [\w\s-]{2,30}|\bnot just (a |an )?[\w\s-]{2,30}[,.;—–-]+\s*(it'?s|we'?re|this is)\b|\bmore than just (a |an )?\w+/i },
  { id: "placeholder", severity: "high", what: "placeholder left in (lorem ipsum, dead href=\"#\" link, [bracketed] copy)", re: /lorem ipsum|\bhref=["']#["']|>\s*\[(your|insert|company|product|name)[^\]]*\]\s*</i },
  { id: "unsourced-proof", severity: "medium", what: "round proof figure with no source (\"10,000+ teams\", \"99% satisfaction\")", re: /\b\d{1,3}(,\d{3})+\+?\s*(happy |satisfied )?(customers|users|teams|companies|clients|developers|creators)\b|\b\d+k\+\s*(customers|users|teams|companies|clients)\b|\b(9\d|100)%\s*(satisfaction|uptime guaranteed|of customers)/i },
  { id: "stock-names", severity: "low", what: "default placeholder people or companies (Acme, Jane Doe, John Smith)", re: /\b(acme( corp| inc)?|jane doe|john doe|john smith|globex|initech|lorem corp)\b/i },
  { id: "scroll-fade", severity: "low", what: "fade-in-on-scroll everywhere (AOS, whileInView, ScrollReveal)", re: /\bdata-aos=|\bAOS\.init\b|\bwhileInView\b|\bScrollReveal\(|\bfade-?in-?up\b/i },
  { id: "overused-font", severity: "low", what: "an overused web font as the main face (Poppins, Montserrat, Open Sans, Lato, Space Grotesk, Plus Jakarta Sans)", re: /font-family:\s*["']?(poppins|montserrat|open sans|lato|space grotesk|plus jakarta sans)\b|fonts\.googleapis\.com\/css2?\?family=(Poppins|Montserrat|Open\+Sans|Lato|Space\+Grotesk|Plus\+Jakarta\+Sans)\b/i },
  { id: "glassmorphism", severity: "medium", what: "frosted-glass panel", re: /backdrop-filter:\s*blur|\bbackdrop-blur(-\w+)?\b/i },
  { id: "glow-shadow", severity: "medium", what: "colored glow shadow", re: new RegExp(`box-shadow:[^;\\n]*0\\s+0\\s+\\d{2,}px[^;\\n]*(${PURPLE}|rgba?\\(\\s*(99|124|139|168|147)\\s*,)|\\bshadow-(purple|indigo|violet)-\\d{3}`, "i") },
  { id: "three-equal-cards", severity: "low", what: "row of three identical cards", re: /grid-template-columns:\s*repeat\(\s*3\s*,\s*1fr\s*\)|\bgrid-cols-3\b/i },
  { id: "pill-everything", severity: "low", what: "pill-shaped buttons and inputs by default", re: /border-radius:\s*(999|9999)px|\brounded-full\b/i },
  { id: "effect-component", severity: "medium", what: "decorative effect component (spotlight, beams, meteors, sparkles, aurora, 3D tilt card, shimmer text)", re: /<(Spotlight|BackgroundBeams\w*|Meteors|Sparkles\w*|AuroraBackground|BackgroundGradientAnimation|ShootingStars|StarsBackground|WavyBackground|LampContainer|GlowingEffect|BorderBeam|ShineBorder|Particles|CardContainer|TextGenerateEffect|ShimmerButton|AnimatedGradientText)\b/ },
  // Tells from the 2026 anti-slop write-ups (Paralect "Signs of AI slop", Kosta Canatselis "Spot the Slop",
  // yuki-uix "I asked AI to fix my UI 20 times", UX Collective "How to de-slopify"); see references/anti-slop.md.
  { id: "side-stripe", severity: "medium", what: "coloured stripe on one side of a card (keep side stripes for status only)", re: /border-left:\s*([3-9]|1\d)px\s+solid|\bborder-l-(4|8)\b/i },
  { id: "generic-headline", severity: "medium", what: "headline any rival could sign (\"Scale without limits\", \"Your all-in-one platform\", \"Build the future of\", \"Welcome to\")", re: /\b(scale without limits|your all[- ]in[- ]one|build the future of|the future of [\w-]+ is here|welcome to (the|our)\b|reimagin(e|ed|ing) (the|how)\b|work smarter,? not harder|from idea to (launch|reality|production)|built for (the )?modern)\b/i },
  { id: "fake-badge", severity: "medium", what: "status badge with no status behind it (NEW, BETA, LIVE, AI, HOT)", re: /class=["'][^"']*\b(badge|pill|chip|tag)\b[^"']*["'][^>]*>\s*(new|beta|live|hot|ai|ai[- ]powered)\s*</i },
  { id: "initials-avatar", severity: "medium", what: "initials in a coloured circle where a real photo or logo belongs", re: /class=["'][^"']*\bavatar\b[^"']*["'][^>]*>\s*[A-Z]{1,2}\s*</ },
  { id: "mono-labels", severity: "low", what: "monospace on buttons, labels or tags (keep mono for code, table figures and copyable text)", re: /<(button|label)\b[^>]*\bfont-mono\b|class=["'][^"']*\b(badge|tag|chip|btn|button|label)\b[^"']*\bfont-mono\b/i },
  { id: "spelled-number", severity: "low", what: "number spelled as a word in a heading (\"Three simple steps\"); write digits", re: /<h[1-6][^>]*>\s*(two|three|four|five|six|seven|eight|nine|ten) (simple |easy |quick |powerful )?(steps|ways|reasons|things|features|tips|benefits)\b/i },
  { id: "decorative-loop", severity: "medium", what: "looping decorative motion (pulse, bounce, ping, blink, marquee) that cannot be paused", re: /\banimate-(pulse|bounce|ping)\b|<marquee\b|animation:[^;\n]*\b(pulse|bounce|blink|ping|float|glow)\w*\b[^;\n]*\binfinite\b|animation:[^;\n]*\binfinite\b[^;\n]*\b(pulse|bounce|blink|ping|float|glow)\w*\b/i },
  { id: "gradient-tokens", severity: "low", what: "colours named for decoration (--gradient-start, --gradient-end) instead of meaning", re: /--(gradient-(start|end|from|to|1|2)|color-gradient[\w-]*)\s*:/i },
  { id: "background-grid", severity: "low", what: "faint background grid pattern behind the page", re: /\bbg-grid(-\w+)?\b|background(-image)?:[^;\n]*linear-gradient\([^;\n]*\b1px\b[^;\n]*\)\s*,\s*linear-gradient\([^;\n]*\b1px\b/i },
  { id: "italic-accent-word", severity: "low", what: "one headline word in coloured italic serif beside a bold sans", re: /<h1[^>]*>[^<]{2,}<(em|i)\b|<h1[^>]*>[^<]{2,}<span[^>]*class=["'][^"']*\b(italic|font-serif|accent)\b/i },
  // Motion and UI craft tells from the ui-skills.com catalogue (Emil Kowalski, ibelick, Jakub Krehel and others,
  // distilled in references/ui-skills.md). Low severity: each is a default to confirm, not a ban.
  { id: "transition-all", severity: "low", what: "transition: all (animates whatever changes next, layout properties included; list the properties)", re: /\btransition:\s*all\b|\btransition-all\b/i },
  { id: "ease-in-ui", severity: "low", what: "ease-in on a UI transition (starts slow, feels sluggish; use ease-out for entrances)", re: /\b(transition|animation)(-timing-function)?:[^;\n]*\bease-in(?![-\w])|class=["'][^"']*\bease-in(?![-\w])/i },
  { id: "layout-animation", severity: "low", what: "animating width, height, top, left, margin or padding (animate transform and opacity)", re: /\btransition(-property)?:[^;\n]*\b(width|height|top|left|right|bottom|margin|padding)\b/i },
  { id: "scale-from-zero", severity: "low", what: "entrance from scale(0) (start near 0.95 and fade instead)", re: /\bscale\(\s*0\s*\)|\bscale-0\b|\bscale:\s*0\s*[;}\n]/i },
  { id: "standing-will-change", severity: "low", what: "will-change left on (set it only while the animation runs)", re: /\bwill-change:\s*(?!auto)[a-z]/i },
  { id: "full-height-vh", severity: "low", what: "100vh or h-screen (mobile browser bars cut it; use 100dvh / h-dvh)", re: /\bh-screen\b|(?:min-)?height:\s*100vh\b/i },
  { id: "thin-weight", severity: "low", what: "weight 100 to 300 (keep it to display sizes of 28px and up, on a checked ground)", re: /font-weight:\s*[123]00\b|\bfont-(thin|extralight|light)\b/i },
  { id: "eyebrow-everywhere", severity: "low", what: "small all-caps eyebrow label over every section heading", re: null },
  { id: "default-blues", severity: "medium", what: "three or more near-identical default blues and no single brand primary", re: null },
  { id: "default-font-only", severity: "medium", what: "only a default sans (Inter, Roboto, Arial, system-ui)", re: null },
  { id: "centered-hero", severity: "low", what: "centered hero block", re: null },
];

const EYEBROW = /class=["'][^"']*\b(eyebrow|kicker|overline|pre-?title|section-label)\b|class=["'][^"']*\buppercase\b[^"']*\btracking-(wide|wider|widest|\[)/i;
// Tailwind's default blues, sky and indigo: three or more of them in one codebase means no brand primary was chosen.
const DEFAULT_BLUES = new Set(["#1d4ed8", "#2563eb", "#3b82f6", "#60a5fa", "#93c5fd", "#0ea5e9", "#38bdf8", "#0284c7", "#1e40af"]);

function walk(p, out) {
  const st = statSync(p);
  if (st.isDirectory()) {
    for (const e of readdirSync(p)) {
      if (SKIP_DIRS.has(e) || e.startsWith(".")) continue;
      walk(join(p, e), out);
    }
  } else if (EXT.has(extname(p).toLowerCase()) && st.size < 1_000_000 && !/\.min\.(js|css)$/i.test(p)) {
    out.push(p);
  }
  return out;
}

const DEFAULT_FONTS = /^(inter|roboto|arial|helvetica( neue)?|system-ui|-apple-system|blinkmacsystemfont|segoe ui|sans-serif|ui-sans-serif|var\(--[\w-]+\))$/i;

/** Scan files or folders. Returns { files, tells: [{id, severity, what, file, line, text}], counts, weighted }. */
export function scanSlop(paths, { root = process.cwd() } = {}) {
  const files = paths.flatMap((p) => walk(p, []));
  const tells = [];
  const families = new Set();
  let heroCentered = null;
  const vars = new Map(), fontDecls = [], eyebrows = [], blues = new Map();
  for (const file of files) {
    const rel = relative(root, file).replace(/\\/g, "/");
    const lines = readFileSync(file, "utf8").split(/\r?\n/);
    let inHeroRule = false;
    lines.forEach((text, i) => {
      for (const t of TELLS) {
        if (t.re && t.re.test(text)) tells.push({ id: t.id, severity: t.severity, what: t.what, file: rel, line: i + 1, text: text.trim().slice(0, 160) });
      }
      for (const m of text.matchAll(/(--[\w-]+)\s*:\s*([^;}\n]+)/g)) vars.set(m[1], m[2]);
      for (const m of text.matchAll(/font-family:\s*([^;}\n]+)/gi)) fontDecls.push(m[1]);
      if (EYEBROW.test(text)) eyebrows.push({ file: rel, line: i + 1, text: text.trim().slice(0, 160) });
      for (const m of text.matchAll(/#[0-9a-f]{6}\b/gi)) if (DEFAULT_BLUES.has(m[0].toLowerCase()) && !blues.has(m[0].toLowerCase())) blues.set(m[0].toLowerCase(), { file: rel, line: i + 1 });
      if (/hero[^{]*\{/i.test(text)) inHeroRule = true;
      if (inHeroRule && /text-align:\s*center/i.test(text) && !heroCentered) heroCentered = { file: rel, line: i + 1, text: text.trim() };
      if (/class(Name)?=["'][^"']*\bhero\b[^"']*\btext-center\b|\btext-center\b[^"']*\bhero\b/.test(text) && !heroCentered) heroCentered = { file: rel, line: i + 1, text: text.trim().slice(0, 160) };
      if (text.includes("}")) inHeroRule = false;
    });
  }
  // Resolve var(--x) to the value the styles give it, so a stack set through custom properties is read as written.
  const resolve = (v, depth = 0) => depth > 4 ? v : v.replace(/var\((--[\w-]+)(?:\s*,\s*([^)]*))?\)/g, (all, name, fb) => vars.has(name) ? resolve(vars.get(name), depth + 1) : (fb ?? all));
  for (const d of fontDecls) for (const f of resolve(d).split(",")) families.add(f.trim().replace(/^["']|["']$/g, ""));
  const real = [...families].filter((f) => f && !/^(inherit|initial|unset|monospace|serif)$/i.test(f));
  if (real.length > 0 && real.every((f) => DEFAULT_FONTS.test(f))) {
    tells.push({ id: "default-font-only", severity: "medium", what: "only a default sans (Inter, Roboto, Arial, system-ui)", file: "(all styles)", line: 0, text: real.join(", ") });
  }
  if (heroCentered) tells.push({ id: "centered-hero", severity: "low", what: "centered hero block", ...heroCentered });
  // One eyebrow is a label; one over every section is a template.
  if (eyebrows.length >= 3) tells.push({ id: "eyebrow-everywhere", severity: "low", what: `small all-caps eyebrow label over every section heading (${eyebrows.length} found)`, ...eyebrows[0] });
  if (blues.size >= 3) {
    const [first] = blues.values();
    tells.push({ id: "default-blues", severity: "medium", what: "three or more near-identical default blues and no single brand primary", ...first, text: [...blues.keys()].join(", ") });
  }

  const counts = {};
  for (const t of tells) counts[t.id] = (counts[t.id] || 0) + 1;
  const W = { high: 3, medium: 2, low: 1 };
  // Weighted score counts each tell type once, so 40 emoji do not drown out everything else.
  const weighted = Object.keys(counts).reduce((s, id) => s + W[TELLS.find((t) => t.id === id).severity], 0);
  return { files: files.length, tells, counts, weighted };
}
