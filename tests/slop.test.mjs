import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { scanSlop } from "../skills/design-research-check/scripts/lib/slop.mjs";
import { encodeRgba } from "../skills/design-research-check/scripts/lib/png.mjs";
import { tmpDir } from "./helpers.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPTS = join(ROOT, "skills/design-research-check/scripts");

const GENERIC_HTML = `<!doctype html><html><body>
<section class="hero"><h1>Elevate Your Workflow</h1><p>Unlock the power of seamless collaboration.</p><a class="btn">Get Started</a></section>
<div class="cards"><div class="card"><div class="icon">🚀</div><h3>Fast</h3></div><div class="card"><div class="icon">✨</div><h3>Smart</h3></div></div>
</body></html>`;
const GENERIC_CSS = `body { font-family: Inter, system-ui, sans-serif; }
.hero {
  text-align: center;
  background: linear-gradient(135deg, #6366f1, #a855f7);
}
.title { background-clip: text; -webkit-background-clip: text; }
.cards { display: grid; grid-template-columns: repeat(3, 1fr); }
.panel { backdrop-filter: blur(12px); box-shadow: 0 0 40px rgba(139, 92, 246, .5); }
.btn { border-radius: 999px; }`;
const DESIGNED_HTML = `<!doctype html><html><head><style>
body { font-family: "Fraunces", Georgia, serif; background: #efe9df; }
.lots { display: grid; grid-template-columns: 2fr 1fr; }
.label { border: 1px solid #1b1b1b; border-radius: 2px; }
</style></head><body><h1>Three coffees, roasted every Tuesday.</h1><a href="#beans">Shop the beans</a></body></html>`;

function fixture(files) {
  const dir = tmpDir("drc-slop-");
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  return dir;
}

test("scanSlop finds the common AI-default tells with file and line", () => {
  const dir = fixture({ "index.html": GENERIC_HTML, "styles.css": GENERIC_CSS });
  try {
    const r = scanSlop([dir], { root: dir });
    for (const id of ["purple-gradient", "gradient-text", "emoji-icon", "filler-copy", "generic-cta", "glassmorphism", "glow-shadow", "three-equal-cards", "pill-everything", "default-font-only", "centered-hero"]) {
      assert.ok(r.counts[id] > 0, `expected ${id}, got ${JSON.stringify(r.counts)}`);
    }
    const grad = r.tells.find((t) => t.id === "purple-gradient");
    assert.equal(grad.file, "styles.css");
    assert.equal(grad.line, 4);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("scanSlop stays quiet on a designed page", () => {
  const dir = fixture({ "index.html": DESIGNED_HTML });
  try {
    const r = scanSlop([dir], { root: dir });
    assert.deepEqual(r.counts, {});
    assert.equal(r.weighted, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("scanSlop ignores node_modules and run folders, and copyright signs are not emoji", () => {
  const dir = fixture({ "index.html": "<footer>© 2026 Studio ® ™ →</footer>" });
  try {
    mkdirSync(join(dir, "node_modules"));
    writeFileSync(join(dir, "node_modules", "x.html"), GENERIC_HTML);
    mkdirSync(join(dir, "design-research-check"));
    writeFileSync(join(dir, "design-research-check", "p.html"), GENERIC_HTML);
    const r = scanSlop([dir], { root: dir });
    assert.equal(r.files, 1);
    assert.deepEqual(r.counts, {});
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("detect-slop --compare exits 1 when the score did not drop and 0 when it did", () => {
  const generic = fixture({ "index.html": GENERIC_HTML, "styles.css": GENERIC_CSS });
  const designed = fixture({ "index.html": DESIGNED_HTML });
  try {
    const base = join(generic, "base.json");
    execFileSync(process.execPath, [join(SCRIPTS, "detect-slop.mjs"), generic, "--out", base]);
    const ok = execFileSync(process.execPath, [join(SCRIPTS, "detect-slop.mjs"), designed, "--compare", base], { encoding: "utf8" });
    assert.ok(JSON.parse(ok).compare.removed.includes("purple-gradient"));
    assert.throws(() => execFileSync(process.execPath, [join(SCRIPTS, "detect-slop.mjs"), generic, "--compare", base], { stdio: "pipe" }), (e) => e.status === 1);
  } finally {
    rmSync(generic, { recursive: true, force: true });
    rmSync(designed, { recursive: true, force: true });
  }
});

test("build-compare pairs baseline and final screenshots by width", () => {
  const run = tmpDir("drc-cmp-");
  try {
    mkdirSync(join(run, "baseline"));
    mkdirSync(join(run, "final"));
    const png = encodeRgba(4, 4, () => [0, 0, 0, 255]);
    writeFileSync(join(run, "baseline", "home-1440.png"), png);
    writeFileSync(join(run, "baseline", "home-390.png"), png);
    writeFileSync(join(run, "final", "final-home-1440.png"), png);
    writeFileSync(join(run, "baseline", "slop.json"), JSON.stringify({ counts: { "emoji-icon": 3 }, weighted: 3 }));
    writeFileSync(join(run, "final", "slop.json"), JSON.stringify({ counts: {}, weighted: 0 }));
    execFileSync(process.execPath, [join(SCRIPTS, "build-compare.mjs"), run]);
    const html = readFileSync(join(run, "compare.html"), "utf8");
    assert.match(html, /baseline\/home-1440\.png/);
    assert.match(html, /final\/final-home-1440\.png/);
    assert.doesNotMatch(html, /home-390/);
    assert.match(html, /3 before, 0 after/);
  } finally {
    rmSync(run, { recursive: true, force: true });
  }
});

test("decorative effect components from component libraries count as a tell", async () => {
  const { mkdtempSync, writeFileSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const { scanSlop } = await import("../skills/design-research-check/scripts/lib/slop.mjs");
  const dir = tmpDir("drc-slop-");
  writeFileSync(join(dir, "Hero.jsx"), "export default () => (<section><Spotlight className=\"x\" /><BackgroundBeams /><h1>Coffee</h1></section>);\n");
  const r = scanSlop([dir], { root: dir });
  assert.ok(r.tells.some((t) => t.id === "effect-component"), JSON.stringify(r.tells));
});

test("copy-level tells: stock frames, placeholders, unsourced proof, stock names, scroll fades, overused fonts", async () => {
  const { mkdtempSync, writeFileSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const { scanSlop } = await import("../skills/design-research-check/scripts/lib/slop.mjs");
  const dir = tmpDir("drc-slop-");
  writeFileSync(join(dir, "index.html"), [
    "<h2>Where craft meets technology</h2>",
    "<p>Trusted by 10,000+ teams worldwide.</p>",
    "<a href=\"#\">Explore</a>",
    "<p>Lorem ipsum dolor sit amet</p>",
    "<blockquote>Jane Doe, Acme Corp</blockquote>",
    "<section data-aos=\"fade-up\"></section>",
    "<style>body{font-family:'Poppins',sans-serif}</style>",
  ].join("\n"));
  const ids = new Set(scanSlop([dir], { root: dir }).tells.map((t) => t.id));
  for (const id of ["copy-device", "unsourced-proof", "placeholder", "generic-cta", "stock-names", "scroll-fade", "overused-font"]) assert.ok(ids.has(id), `missing ${id}: ${[...ids]}`);

  const clean = tmpDir("drc-slop-");
  writeFileSync(join(clean, "index.html"), "<h2>Single-origin beans, roasted on Tuesdays in Leith</h2><p>We ship 400 bags a week (2026 orders).</p><a href=\"/shop\">Buy the 250 g bag</a>");
  assert.deepEqual(scanSlop([clean], { root: clean }).tells.filter((t) => !["default-font-only"].includes(t.id)), []);
});

test("fonts set through CSS custom properties are resolved before the default-font check", () => {
  const dir = tmpDir("drc-slop-vars-");
  writeFileSync(join(dir, "a.css"), ':root { --font-text: "Host Grotesk", system-ui, sans-serif; }\nbody { font-family: var(--font-text); }\n');
  assert.ok(!scanSlop([dir], { root: dir }).tells.some((t) => t.id === "default-font-only"), "a real face behind a variable is not a default");
  writeFileSync(join(dir, "a.css"), ":root { --font-text: Inter, sans-serif; }\nbody { font-family: var(--font-text); }\n");
  assert.ok(scanSlop([dir], { root: dir }).tells.some((t) => t.id === "default-font-only"), "Inter behind a variable is still a default");
  rmSync(dir, { recursive: true, force: true });
});

test("scanSlop finds the 2026 anti-slop tells (stripes, badges, eyebrows, default blues, loops)", () => {
  const html = `<!doctype html><html><body>
<section><p class="eyebrow">Features</p><h1>Scale without limits <em>today</em></h1></section>
<section><p class="eyebrow">Pricing</p><h2>Three simple steps</h2><span class="badge">NEW</span></section>
<section><p class="eyebrow">Team</p><div class="avatar">JD</div><button class="btn font-mono">RUN_NOW</button></section>
</body></html>`;
  const css = `:root { --gradient-start: #2563eb; --gradient-end: #3b82f6; --link: #60a5fa; }
.card { border-left: 4px solid #2563eb; }
.dot { animation: pulse 2s ease-in-out infinite; }
body { background-image: linear-gradient(#222 1px, transparent 1px), linear-gradient(90deg, #222 1px, transparent 1px); }`;
  const dir = fixture({ "index.html": html, "styles.css": css });
  try {
    const r = scanSlop([dir], { root: dir });
    for (const id of ["side-stripe", "generic-headline", "fake-badge", "initials-avatar", "mono-labels", "spelled-number", "decorative-loop", "gradient-tokens", "background-grid", "italic-accent-word", "eyebrow-everywhere", "default-blues"]) {
      assert.ok(r.counts[id] > 0, `expected ${id}, got ${JSON.stringify(r.counts)}`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the new tells stay quiet on a loader spin, one eyebrow and a brand blue", () => {
  const html = `<!doctype html><html><body><p class="eyebrow">Issue 12</p><h1>Roasted every Tuesday</h1><h2>3 origins this month</h2></body></html>`;
  const css = `:root { --brand-primary: #2563eb; } .loader { animation: spin 1s linear infinite; } .status { border-left: 1px solid #ccc; }`;
  const dir = fixture({ "index.html": html, "styles.css": css });
  try {
    const r = scanSlop([dir], { root: dir });
    assert.deepEqual(r.counts, {});
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("scanSlop finds the motion and craft tells from the ui-skills catalogue, and stays quiet on the safe forms", () => {
  const css = `.a { transition: all .3s; }
.b { transition: opacity .3s ease-in; }
.c { transition: width .3s ease-out; }
.d { transform: scale(0); will-change: transform; }
.e { min-height: 100vh; font-weight: 200; }`;
  const quiet = `.a { transition: opacity .2s ease-out, transform .2s ease-out; }
.b { transition-timing-function: ease-in-out; }
.c { min-height: 100dvh; font-weight: 400; will-change: auto; transform: scale(.95); }`;
  const dir = fixture({ "a.css": css });
  const dir2 = fixture({ "a.css": quiet });
  try {
    const r = scanSlop([dir], { root: dir });
    for (const id of ["transition-all", "ease-in-ui", "layout-animation", "scale-from-zero", "standing-will-change", "full-height-vh", "thin-weight"]) {
      assert.ok(r.counts[id] > 0, `expected ${id}, got ${JSON.stringify(r.counts)}`);
    }
    assert.deepEqual(scanSlop([dir2], { root: dir2 }).counts, {});
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(dir2, { recursive: true, force: true });
  }
});
