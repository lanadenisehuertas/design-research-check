// Match mode: the fidelity score, the match-spec gate, mode routing, the run folder, and a live measure-and-compare.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { compareWidth, compareInspections, sameEase, parseTransition, parseFontMap, staggerStep, MATCH_THRESHOLD } from "../skills/design-research-check/scripts/lib/fidelity.mjs";
import { checkMatchSpec, checkRun } from "../skills/design-research-check/scripts/lib/runcheck.mjs";
import { resolveMode } from "../skills/design-research-check/scripts/lib/modes.mjs";
import { createRun } from "../skills/design-research-check/scripts/lib/run.mjs";
import { tmpDir } from "./helpers.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPTS = join(ROOT, "skills/design-research-check/scripts");
const FIX = join(ROOT, "tests/fixtures/match");

// FIXTURE measurement, shaped like one width of an .inspect.json.
function spec(over = {}) {
  const base = {
    roles: { h1: { family: "Arial", size: 88, weight: 700, lineHeight: 0.95, letterSpacing: -0.04 }, body: { family: "Georgia", size: 18, weight: 400 }, p: { family: "Georgia", size: 18, weight: 400, lineHeight: 1.5, letterSpacing: 0 } },
    shape: { radii: [{ value: 12, weight: 4 }], shadows: [{ value: "x", weight: 3 }] },
    layout: { sections: [{ paddingTop: 96, paddingBottom: 96 }, { paddingTop: 96, paddingBottom: 96 }, { paddingTop: 96, paddingBottom: 96 }], gaps: [{ value: 32, weight: 1 }], containers: [], edges: [{ value: 64, weight: 5 }], grids: [{ value: "3 columns", weight: 1 }] },
    media: { firstScreenCover: 0 },
    motion: { transitions: [{ value: "transform 240ms cubic-bezier(0.2, 0, 0, 1)", weight: 3 }], running: [{ name: "rise" }], libraries: {} },
    color: { background: [{ value: "#f6f1e7" }], text: [{ value: "#111111" }] },
  };
  return { spec: { ...base, ...over }, scrollAnimations: [] };
}
const roles = spec().spec.roles;

test("an identical measurement matches fully", () => {
  const r = compareWidth(spec(), spec());
  assert.equal(r.score, 100);
  assert.ok(r.total >= 15);
});

test("a smaller headline, a square corner and no motion are each named as misses", () => {
  const off = spec({ roles: { ...roles, h1: { ...roles.h1, size: 56 } }, shape: { radii: [{ value: 2, weight: 4 }], shadows: [{ value: "x", weight: 1 }] }, motion: { transitions: [], running: [], libraries: {} } });
  const r = compareWidth(spec(), off);
  const missed = r.checks.filter((c) => !c.ok).map((c) => c.what);
  for (const m of ["h1 size", "radius 12px", "hover and state transitions", "entrance or running animation"]) assert.ok(missed.includes(m), m);
  assert.ok(r.score < 100);
});

test("entrance stagger and duration are measured from the running animations", () => {
  const rise = (delays, duration = 600) => delays.map((delay) => ({ name: "rise", delay, duration }));
  assert.equal(staggerStep(rise([0, 80, 160, 240])), 80);
  assert.equal(staggerStep(rise([0, 0, 0])), null);
  const ref = spec({ motion: { transitions: [], running: rise([0, 80, 160, 240]), libraries: {} } });
  assert.equal(compareWidth(ref, ref).score, 100);
  const flat = compareWidth(ref, spec({ motion: { transitions: [], running: rise([0, 0, 0, 0], 300), libraries: {} } }));
  const missed = flat.checks.filter((c) => !c.ok).map((c) => c.what);
  for (const m of ["entrance stagger step", "entrance duration (median)"]) assert.ok(missed.includes(m), m);
  const close = compareWidth(ref, spec({ motion: { transitions: [], running: rise([0, 100, 200, 300], 650), libraries: {} } }));
  assert.ok(close.checks.find((c) => c.what === "entrance stagger step").ok);
});

test("colours count only when asked", () => {
  const off = spec({ color: { background: [{ value: "#000000" }], text: [{ value: "#ffffff" }] } });
  assert.equal(compareWidth(spec(), off).score, 100);
  assert.ok(compareWidth(spec(), off, { colors: true }).score < 100);
});

test("the overall score averages the widths", () => {
  const r = compareInspections({ widths: { 1440: spec(), 390: spec() } }, { widths: { 1440: spec(), 390: spec({ roles: { body: roles.body } }) } });
  assert.equal(r.widths[1440].score, 100);
  assert.ok(r.score < 100 && r.score > 0);
});

test("a declared font stand-in passes the family check as a substitution, and only that pair", () => {
  const ref = spec({ roles: { ...roles, h1: { ...roles.h1, family: "futura-pt" }, p: { ...roles.p, family: "GT America Extended Regular" } } });
  const build = spec({ roles: { ...roles, h1: { ...roles.h1, family: "Jost" }, p: { ...roles.p, family: "Inter" } } });
  const fonts = parseFontMap(["Futura PT=jost", "GT America Extended Regular=Archivo"]);
  const r = compareInspections({ widths: { 1440: ref } }, { widths: { 1440: build } }, { fonts });
  const h1 = r.widths[1440].checks.find((c) => c.what === "h1 family");
  assert.equal(h1.ok, true);
  assert.equal(h1.tolerance, "stand-in declared");
  assert.match(h1.build, /Jost \(stand-in\)/);
  assert.equal(r.widths[1440].checks.find((c) => c.what === "p family").ok, false, "Inter is not the declared stand-in for GT America");
  assert.deepEqual(r.substitutions.map((s) => [s.reference, s.build, s.applied, s.roles.join()]), [["Futura PT", "jost", true, "h1"], ["GT America Extended Regular", "Archivo", false, ""]]);
  assert.throws(() => parseFontMap(["Futura PT"]), /reference family>=<build family/);
});

test("easings compare by curve family", () => {
  assert.ok(sameEase("cubic-bezier(0.2, 0, 0, 1)", "cubic-bezier(0.25, 0.05, 0.1, 1)"));
  assert.ok(!sameEase("cubic-bezier(0.2, 0, 0, 1)", "linear"));
  assert.ok(sameEase("ease-out", "cubic-bezier(0, 0, 0.58, 1)"));
  assert.deepEqual(parseTransition("opacity 200ms ease"), { prop: "opacity", ms: 200, ease: "ease" });
});

const GOOD_SPEC = [
  "# Match spec",
  "## Elements",
  "| Reference element | Measured or seen | Build target | Status |",
  "|---|---|---|---|",
  "| Headline | Arial 88px/700 | --h1: 88px | matched |",
  "| Lead | Georgia 18px | --body: 18px | matched |",
  "| Button | 12px radius | --r: 12px | matched |",
  "| Cards | 3 columns, 32px gap | grid | matched |",
  "| Footer | 96px padding | --pad: 96px | adapted |",
  "## Motion",
  "- h1 rises 900ms cubic-bezier(0.16,1,0.3,1) on load",
  "## Related sources",
  "- R02 the creator's live site, for the mobile menu",
  "## Deviations",
  "none",
  "",
].join("\n");

test("match-spec needs marked element rows, motion numbers, related sources and deviations", () => {
  assert.deepEqual(checkMatchSpec(GOOD_SPEC).errors, []);
  const bad = checkMatchSpec("# Match spec\n## Elements\n| Reference element | a | b | Status |\n|---|---|---|---|\n| Headline | x | y | |\n");
  for (const re of [/at least 5 rows/, /not marked/, /Motion/, /Related sources/, /Deviations/]) assert.ok(bad.errors.some((e) => re.test(e)), String(re));
});

test("a reference plus 'match' or 'exactly like' routes to match mode and may edit", () => {
  const r = resolveMode({ request: "make our homepage exactly like this https://example.com", hasExistingProject: true });
  assert.equal(r.mode, "match");
  assert.equal(r.edits, true);
  assert.equal(resolveMode({ request: "copy the hero animation from this screenshot", hasExistingProject: true }).mode, "match");
  assert.notEqual(resolveMode({ request: "make it look premium", hasExistingProject: true }).mode, "match");
});

test("a match run folder has match-spec.md and match/, and the unfilled template fails the gate", () => {
  const out = tmpDir();
  const r = createRun({ out, slug: "m", mode: "match", depth: "standard" });
  assert.ok(existsSync(join(r.dir, "match-spec.md")));
  assert.ok(existsSync(join(r.dir, "match")));
  const gate = checkRun({ dir: r.dir, mode: "match", noRender: true });
  assert.ok(gate.errors.some((e) => /match-spec.md is still the unfilled template/.test(e)), gate.errors.join("\n"));
  rmSync(out, { recursive: true, force: true });
});

test("the gate accepts a score under the threshold only when every miss is explained", () => {
  const out = tmpDir();
  const r = createRun({ out, slug: "m", mode: "match", depth: "standard" });
  writeFileSync(join(r.dir, "brief.md"), "# Brief\n## Assumptions\n- stated: rebuild the reference\n");
  writeFileSync(join(r.dir, "match-spec.md"), GOOD_SPEC);
  writeFileSync(join(r.dir, "refs/R01.inspect.json"), JSON.stringify({ url: "FIXTURE", widths: {} }));
  const compare = { score: 60, threshold: MATCH_THRESHOLD, widths: { 1440: { checks: [{ what: "h1 family", ok: false }, { what: "h1 size", ok: true }] } } };
  writeFileSync(join(r.dir, "match/R01.compare.json"), JSON.stringify(compare));
  const before = checkRun({ dir: r.dir, mode: "match", noRender: true });
  assert.ok(before.errors.some((e) => /h1 family/.test(e)), before.errors.join("\n"));
  writeFileSync(join(r.dir, "match-spec.md"), GOOD_SPEC.replace("none\n", "- h1 family: the reference's face needs a licence; Archivo is the closest free match\n"));
  const after = checkRun({ dir: r.dir, mode: "match", noRender: true });
  assert.ok(!after.errors.some((e) => /compare/.test(e)), after.errors.join("\n"));
  rmSync(out, { recursive: true, force: true });
});

// Live: measure the reference fixture, then compare a faithful build (itself) and an off build.
function run(script, args) {
  try { return { code: 0, out: execFileSync(process.execPath, [join(SCRIPTS, script), ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 180000 }) }; }
  catch (e) { return { code: e.status, out: String(e.stdout || "") + String(e.stderr || "") }; }
}
const live = tmpDir();
const probe = run("inspect-ref.mjs", ["--url", join(FIX, "ref.html"), "--out", live, "--name", "R01", "--widths", "1440", "--scroll-steps", "1"]);
const NO_BROWSER = probe.code === 2;
// Consent hiding, the fixed-hero check and colour parsing run in a live session (Playwright or Chrome over DevTools,
// which needs the WebSocket built into Node 22+). The static cli fallback cannot see them.
const NO_SESSION = NO_BROWSER || / engine: cli /.test(` ${probe.out}`);

test("inspect-ref measures type roles, radii, transitions and the entrance animation", { skip: NO_BROWSER && "no drivable browser" }, () => {
  assert.equal(probe.code, 0, probe.out);
  const j = JSON.parse(readFileSync(join(live, "R01.inspect.json"), "utf8"));
  const s = j.widths[1440].spec;
  assert.equal(s.roles.h1.size, 88);
  assert.equal(s.roles.h1.family, "Arial");
  assert.ok(s.shape.radii.some((r) => r.value === 12));
  assert.ok(s.motion.transitions.some((t) => /transform 240ms/.test(t.value)));
  assert.ok(existsSync(join(live, "R01-1440.png")));
});

test("inspect-ref hides consent banners without clicking them, keeps a fixed hero, and writes plain hex colours", { skip: NO_SESSION && "no live browser session (cli engine only)" }, () => {
  const r = run("inspect-ref.mjs", ["--url", join(FIX, "messy.html"), "--out", live, "--name", "MX", "--widths", "1440", "--scroll-steps", "1"]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /consent banners hidden, not accepted/);
  const x = JSON.parse(readFileSync(join(live, "MX.inspect.json"), "utf8")).widths[1440];
  assert.ok(x.consentHidden >= 2, String(x.consentHidden));
  assert.equal(x.spec.page.title, "FIXTURE messy reference", "nothing in a consent banner was clicked");
  assert.equal(x.spec.roles.body.family, "Arial", "the banner's Georgia text is not the page's body type");
  assert.ok(x.spec.media.firstScreenCover >= 0.9 && x.spec.media.firstScreenCover <= 1, "the fixed hero picture stays, counted once");
  for (const c of [...x.spec.color.text, ...x.spec.color.background]) assert.match(c.value, /^#[0-9a-f]{6}$/, "oklch() becomes #rrggbb");
});

test("inspect-ref stops at its time limit with the step it was on", { skip: NO_BROWSER && "no drivable browser" }, () => {
  const t0 = Date.now();
  const r = run("inspect-ref.mjs", ["--url", join(FIX, "ref.html"), "--out", live, "--name", "TO", "--widths", "1440", "--timeout", "10", "--scroll-steps", "20"]);
  if (r.code === 0) return; // a fast machine finished inside ten seconds: nothing to time out
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /timed out after 10 s at step: \d+px: /);
  assert.ok(Date.now() - t0 < 40000);
});

test("compare-ref passes a faithful build and names what an off build misses", { skip: NO_BROWSER && "no drivable browser" }, () => {
  const same = run("compare-ref.mjs", ["--ref", join(live, "R01.inspect.json"), "--build", join(FIX, "ref.html"), "--out", join(live, "m"), "--name", "same"]);
  assert.equal(same.code, 0, same.out);
  const off = run("compare-ref.mjs", ["--ref", join(live, "R01.inspect.json"), "--build", join(FIX, "off.html"), "--out", join(live, "m"), "--name", "off"]);
  assert.match(off.out, /miss type: h1 size/);
  assert.match(off.out, /miss shape: radius 12px/);
  assert.ok(existsSync(join(live, "m", "off.compare.html")));
  rmSync(live, { recursive: true, force: true });
});
