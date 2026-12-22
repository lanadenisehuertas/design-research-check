// Tests for the craft tools: style-match (genre atlas), squint (focal zones), build-case-study, check-type.
// Everything here is FIXTURE data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { encodeRgba, decodePng, readPngSize } from "../skills/design-research-check/scripts/lib/png.mjs";
import { renderCaseStudy, parseProblems, parseTokens } from "../skills/design-research-check/scripts/lib/casestudy.mjs";
import { tmpDir } from "./helpers.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const S = (n) => join(ROOT, "skills/design-research-check/scripts", n);
const run = (script, args) => spawnSync(process.execPath, [S(script), ...args], { encoding: "utf8", timeout: 120000 });

test("styles.md: every genre entry has the full set of fields", () => {
  const md = readFileSync(join(ROOT, "skills/design-research-check/references/styles.md"), "utf8").replace(/\r\n/g, "\n");
  const entries = md.split(/^### /m).slice(1);
  assert.ok(entries.length >= 40, `expected at least 40 genres, found ${entries.length}`);
  for (const e of entries) {
    const title = e.split("\n")[0];
    if (/avoid it\)/.test(title)) continue; // the anti-pattern entry names tells, not a recipe
    for (const f of ["Words", "Type", "Grid", "Colour", "Study", "Seeds"]) {
      assert.match(e, new RegExp(`\\*\\*${f}:\\*\\*`), `${title} is missing ${f}`);
    }
  }
});

test("style-match routes the genres added in 1.1.0", async () => {
  const { matchStyles } = await import("../skills/design-research-check/scripts/lib/styles.mjs");
  for (const [words, title] of [
    ["1-bit dither poster for an indie game", /^Dither/], ["hard tech robotics startup", /^Hard tech/],
    ["naive hand painted cafe", /^Naive/], ["airbrush perfume campaign", /^Airbrush/], ["supergraphics for a gym", /^Supergraphics/],
  ]) assert.match(matchStyles(words)[0]?.title ?? "", title, words);
});

test("style-match finds the genre from loose words, best match first", () => {
  const r = run("style-match.mjs", ["90s rave flyer", "--json"]);
  assert.equal(r.status, 0);
  const hits = JSON.parse(r.stdout);
  assert.match(hits[0].title, /acid|rave/i);
  const swiss = JSON.parse(run("style-match.mjs", ["Swiss grid with risograph colour", "--json"]).stdout);
  const titles = swiss.map((h) => h.title).join(" | ");
  assert.match(titles, /swiss/i);
  assert.match(titles, /riso/i);
});

test("style-match exits 1 and says what to do when nothing matches", () => {
  const r = run("style-match.mjs", ["qwxz plorf"]);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /No genre/);
});

test("decodePng round-trips encodeRgba", () => {
  const png = encodeRgba(7, 5, (x, y) => [x * 30, y * 40, 99, 255]);
  const img = decodePng(png);
  assert.equal(img.width, 7);
  assert.equal(img.height, 5);
  const i = (3 * 7 + 4) * 4;
  assert.deepEqual([...img.data.subarray(i, i + 4)], [120, 120, 99, 255]);
});

test("squint puts zone 1 on the one strong mass and writes the ringed image", () => {
  const dir = tmpDir();
  const src = join(dir, "page-1440.png");
  // A pale page with one dark block at the upper right (the "headline") and a faint grey bar lower left.
  writeFileSync(src, encodeRgba(960, 600, (x, y) => {
    if (x > 600 && x < 860 && y > 120 && y < 260) return [20, 20, 20, 255];
    if (x > 80 && x < 300 && y > 420 && y < 440) return [205, 205, 205, 255];
    return [240, 238, 232, 255];
  }));
  const out = join(dir, "squint.png");
  const r = run("squint.mjs", [src, "--out", out, "--fold", "0"]);
  assert.equal(r.status, 0, r.stderr);
  const res = JSON.parse(r.stdout);
  assert.ok(res.zones[0].x > 60 && res.zones[0].x < 92, `zone 1 x=${res.zones[0].x}`);
  assert.ok(res.zones[0].y > 18 && res.zones[0].y < 46, `zone 1 y=${res.zones[0].y}`);
  assert.ok(existsSync(out));
  assert.ok(readPngSize(readFileSync(out)).width > 0);
});

test("squint rings a small button on a full-width band, not the band or a halo beside it", () => {
  const dir = tmpDir();
  const src = join(dir, "band.png");
  writeFileSync(src, encodeRgba(1440, 760, (x, y) => {
    if (x > 640 && x < 800 && y > 350 && y < 400) return [255, 255, 255, 255];
    if (y > 66 && y < 520) return [130, 100, 240, 255];
    return [248, 248, 250, 255];
  }));
  const res = JSON.parse(run("squint.mjs", [src, "--out", join(dir, "s.png"), "--fold", "0"]).stdout);
  assert.ok(Math.abs(res.zones[0].x - 50) < 4 && Math.abs(res.zones[0].y - 49.3) < 4, JSON.stringify(res.zones[0]));
});

test("squint warns when nothing dominates", () => {
  const dir = tmpDir();
  const src = join(dir, "flat.png");
  writeFileSync(src, encodeRgba(400, 300, () => [128, 128, 128, 255]));
  const res = JSON.parse(run("squint.mjs", [src, "--out", join(dir, "s.png")]).stdout);
  assert.ok(res.warnings.length >= 1);
});

test("squint rejects a file that is not a PNG", () => {
  const dir = tmpDir();
  const f = join(dir, "x.png");
  writeFileSync(f, "nope");
  assert.equal(run("squint.mjs", [f]).status, 2);
});

test("case study: built from the fixture run, chapters only from real files", () => {
  const dir = tmpDir();
  cpSync(join(ROOT, "examples/skincare-fixture"), dir, { recursive: true });
  const r = run("build-case-study.mjs", [dir]);
  assert.equal(r.status, 0, r.stderr);
  const html = readFileSync(join(dir, "case-study.html"), "utf8");
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /fixture/i, "fixture runs are labelled as fixtures");
  for (const chapter of ["Brief", "Research", "Directions", "Decisions"]) assert.match(html, new RegExp(chapter));
  assert.ok(!/undefined|NaN/.test(html), "no undefined values leak into the page");
});

test("case study leaves out chapters whose files are missing", () => {
  const dir = tmpDir();
  writeFileSync(join(dir, "brief.md"), "# Brief\n\n## Fact sheet\n\n- What it is: FIXTURE tea shop\n");
  const html = renderCaseStudy(dir);
  assert.ok(!/Before and after/.test(html));
  assert.ok(!/Research wall/.test(html));
});

test("case study parsers read problems and tokens", () => {
  const p = parseProblems("- **P1** Hero is a centered template (index.html)\n- **P2** Contrast 2.1:1 on captions\n");
  assert.equal(p.length, 2);
  const t = parseTokens("```json\n{ \"colors\": { \"ink\": \"#111111\" }, \"fonts\": { \"display\": \"Fraunces\" } }\n```\n");
  assert.ok(JSON.stringify(t).includes("#111111"));
});

// check-type needs a real browser; skip like the audit tests when none is available.
const TYPE = (file) => {
  const out = join(tmpDir(), "type.json");
  const r = spawnSync(process.execPath, [S("check-type.mjs"), "--url", file, "--widths", "1440", "--out", out], { encoding: "utf8", timeout: 120000 });
  let json = {};
  try { json = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : JSON.parse(r.stdout.trim() || "{}"); } catch {}
  return { code: r.status, json };
};
const FIX = join(ROOT, "tests/fixtures/type");
const probe = TYPE(join(FIX, "good.html"));
const NO_BROWSER = probe.code === 2;

test("check-type passes well-set type", { skip: NO_BROWSER && "no browser available" }, () => {
  assert.equal(probe.code, 0, JSON.stringify(probe.json).slice(0, 600));
});

test("check-type flags long measure, tight leading, a flat scale and typewriter punctuation", { skip: NO_BROWSER && "no browser available" }, () => {
  const r = TYPE(join(FIX, "bad.html"));
  assert.equal(r.code, 1);
  const ids = new Set(JSON.stringify(r.json).match(/type-[a-z-]+/g));
  for (const id of ["type-measure-long", "type-leading-tight", "type-scale-flat", "type-straight-quotes", "type-double-hyphen"]) {
    assert.ok(ids.has(id), `missing ${id}; got ${[...ids].join(", ")}`);
  }
});
