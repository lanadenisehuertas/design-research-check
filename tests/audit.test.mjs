import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { checkRun } from "../skills/design-research-check/scripts/lib/runcheck.mjs";
import { resolveMode } from "../skills/design-research-check/scripts/lib/modes.mjs";
import { encodeRgba, decodePng } from "../skills/design-research-check/scripts/lib/png.mjs";
import { summarize } from "../skills/design-research-check/scripts/lib/audit.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const AUDIT = join(ROOT, "skills/design-research-check/scripts/audit-ui.mjs");
const FIX = join(ROOT, "tests/fixtures/audit");

function audit(file, extra = [], env = {}) {
  try {
    const out = execFileSync(process.execPath, [AUDIT, "--url", file, "--widths", "390", ...extra], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120000, env: { ...process.env, ...env } });
    return { code: 0, json: JSON.parse(out) };
  } catch (e) {
    return { code: e.status, json: JSON.parse(String(e.stdout || "{}").trim() || "{}") };
  }
}

const probe = audit(join(FIX, "good.html"));
const NO_BROWSER = probe.code === 2;

test("audit-ui flags the classic UI defects on a bad page", { skip: NO_BROWSER && "no browser available" }, () => {
  const r = audit(join(FIX, "bad.html"));
  assert.equal(r.code, 1);
  assert.equal(r.json.passed, false);
  const ids = r.json.summary.map((s) => s.id);
  for (const id of ["contrast", "overflow-x", "img-alt", "input-label", "control-name", "zoom-disabled", "html-lang", "heading-skip", "focus-outline-removed", "reduced-motion"]) {
    assert.ok(ids.includes(id), `expected ${id}, got ${ids.join(", ")}`);
  }
  const contrast = r.json.summary.find((s) => s.id === "contrast");
  assert.match(contrast.message, /contrast \d\.\d\d:1/);
});

test("audit-ui passes a clean page", { skip: NO_BROWSER && "no browser available" }, () => {
  assert.equal(probe.code, 0, JSON.stringify(probe.json.summary));
  assert.equal(probe.json.counts.critical, 0);
  // a segmented switch of toggle buttons is a control, not four button looks
  assert.ok(!probe.json.summary.some((s) => s.id === "button-styles"), "toggles (aria-pressed) are not counted as button looks");
  assert.ok(!probe.json.summary.some((s) => s.id === "flat-first-screen"), "a 60px headline over 18px text is large type, not a flat first screen");
});

test("audit-ui does not call an in-app screen with a side navigation a flat first screen", { skip: NO_BROWSER && "no browser available" }, () => {
  const r = audit(join(FIX, "app-screen.html"), ["--widths", "1440"]);
  assert.ok(!r.json.summary.some((s) => s.id === "flat-first-screen"), "a settings screen is judged as a tool, not a hero");
});

test("audit-ui sees a grid that overflows a 390px screen (the system browser once zoomed the page out to fit)", { skip: NO_BROWSER && "no browser available" }, () => {
  const r = audit(join(FIX, "grid-overflow.html"));
  const o = r.json.summary.find((s) => s.id === "overflow-x");
  assert.ok(o, r.json.summary.map((s) => s.id).join(", "));
  assert.match(o.message, /390px viewport/);
});

test("audit-ui reads text over a sibling photo as text over a picture, not white on white", { skip: NO_BROWSER && "no browser available" }, () => {
  const r = audit(join(FIX, "over-photo.html"), ["--widths", "1440"]);
  const contrast = r.json.summary.filter((s) => s.id === "contrast");
  assert.deepEqual(contrast.map((c) => c.selector), ["p.ghost"], "only the real white-on-white line is critical");
  assert.ok(r.json.summary.some((s) => s.id === "text-over-picture" && s.selector === "h1"));
});

test("summarize keeps one row per element, so every failing text is printed", () => {
  const f = (selector) => ({ id: "contrast", severity: "critical", message: "m", selector });
  const { summary, counts } = summarize([{ width: 1440, findings: [f("a.btn"), f("p.muted")] }, { width: 390, findings: [f("a.btn")] }]);
  assert.equal(counts.critical, 3);
  assert.deepEqual(summary.map((s) => [s.selector, s.count]), [["a.btn", 2], ["p.muted", 1]]);
});

test("screenshot scrolls through before a full-page capture, so scroll-revealed blocks are painted", { skip: NO_BROWSER && "no browser available" }, () => {
  const dir = mkdtempSync(join(tmpdir(), "drc-lazy-"));
  try {
    const out = JSON.parse(execFileSync(process.execPath, [join(ROOT, "skills/design-research-check/scripts/screenshot.mjs"), "--url", join(FIX, "lazy-reveal.html"), "--out", dir, "--name", "lazy", "--widths", "1440", "--no-audit"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120000 }));
    const shot = out.shots[0];
    if (shot.note !== "full page") return; // the command-line rung captures the first screen only
    assert.ok(shot.scroll_through && shot.scroll_through.steps > 0, JSON.stringify(shot));
    const png = decodePng(readFileSync(shot.file));
    const at = (x, y) => Array.from(png.data.slice((y * png.width + x) * 4, (y * png.width + x) * 4 + 3));
    assert.deepEqual(at(700, 2480 + 200), [200, 30, 30], "the red block below the fold is painted");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("audit-ui refuses remote addresses without --allow-remote", () => {
  const r = audit("https://example.com/");
  assert.equal(r.code, 2);
  assert.equal(r.json.status, "refused");
});

test("accessibility and audit requests resolve to audit mode, design requests do not", () => {
  const m = (request) => resolveMode({ request, hasExistingProject: true }).mode;
  assert.equal(m("check this page for accessibility problems"), "audit");
  assert.equal(m("quick audit of the UI"), "audit");
  assert.equal(m("is the contrast ok on this site"), "audit");
  assert.equal(m("make this look premium"), "redesign");
  assert.equal(m("the site looks generic, fix the accessibility too"), "redesign");
  assert.equal(m("review my page against the brief"), "review");
  assert.equal(resolveMode({ request: "audit", hasExistingProject: true, flags: { mode: "audit" } }).edits, false);
});

function auditRun({ withFiles = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "drc-audit-run-"));
  mkdirSync(join(dir, "baseline"));
  if (withFiles) {
    writeFileSync(join(dir, "report.md"), "# Audit report\n\n" + "Critical: contrast on the hero button is 3.1:1. Major: no focus style. ".repeat(8));
    writeFileSync(join(dir, "baseline", "slop.json"), "{}");
    writeFileSync(join(dir, "baseline", "audit.json"), "{}");
    writeFileSync(join(dir, "baseline", "home-1440.png"), encodeRgba(2, 2, () => [0, 0, 0, 255]));
  }
  return dir;
}

test("gate: audit mode needs the report, both scans and a baseline render, and no research files", () => {
  const ok = auditRun();
  const bad = auditRun({ withFiles: false });
  try {
    assert.deepEqual(checkRun({ dir: ok, mode: "audit" }).errors, []);
    const e = checkRun({ dir: bad, mode: "audit" }).errors.join("\n");
    assert.match(e, /report\.md/);
    assert.match(e, /baseline\/audit\.json/);
    assert.match(e, /baseline\/slop\.json/);
  } finally {
    rmSync(ok, { recursive: true, force: true });
    rmSync(bad, { recursive: true, force: true });
  }
});

test("audit-ui flags templated-page tells: hidden reveal content, many button looks, flat headings, action below the fold", { skip: NO_BROWSER && "no browser available" }, () => {
  const r = audit(join(FIX, "templated.html"), ["--widths", "1440"]);
  const ids = r.json.summary.map((s) => s.id);
  for (const id of ["hidden-content", "button-styles", "heading-scale", "fold-action", "flat-first-screen"]) assert.ok(ids.includes(id), `expected ${id}, got ${ids.join(", ")}`);
  assert.ok(!ids.includes("contrast"), "the fixture itself has readable contrast");
});

test("audit-ui waits for the entrance to finish, so text that is fading in is not reported hidden", { skip: NO_BROWSER && "no browser available" }, () => {
  const dir = mkdtempSync(join(tmpdir(), "drc-entrance-"));
  const text = "This paragraph fades in after the page has loaded, and it is long enough to count as a block of text.";
  const page = (css) => `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width"><title>Entrance</title><style>p{font-size:18px;${css}}@keyframes in{from{opacity:0}}@keyframes spin{to{rotate:1turn}}i{display:block;width:9px;height:9px;animation:spin 1s infinite}</style></head><body><h1>Entrance</h1><i></i><p>${text}</p><p>${text}</p></body></html>`;
  writeFileSync(join(dir, "fades.html"), page("animation:in .4s 1.4s both"));
  writeFileSync(join(dir, "stuck.html"), page("opacity:0"));
  const ids = (f, env) => audit(join(dir, f), [], env).json.summary.map((s) => s.id);
  for (const env of [{}, { DRC_ENGINE: "cli" }]) {
    assert.ok(!ids("fades.html", env).includes("hidden-content"), `fading in is not hidden (${env.DRC_ENGINE ?? "default"})`);
    assert.ok(ids("stuck.html", env).includes("hidden-content"), `text that never appears is still reported (${env.DRC_ENGINE ?? "default"})`);
  }
  rmSync(dir, { recursive: true, force: true });
});
