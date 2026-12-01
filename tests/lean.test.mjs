// Niche sources, theme lock helpers, the motion library, contact sheets and the live preview.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpDir } from "./helpers.mjs";
import { findBrowser } from "../skills/design-research-check/scripts/lib/engines.mjs";
import { PLATFORMS, NICHE_SOURCES, validateLedger } from "../skills/design-research-check/scripts/lib/ledger.mjs";
import { platformOf } from "../skills/design-research-check/scripts/lib/capture.mjs";
import { hasTheme } from "../skills/design-research-check/scripts/lib/runcheck.mjs";
import { readPngSize } from "../skills/design-research-check/scripts/lib/png.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SKILL = join(ROOT, "skills", "design-research-check");
const script = (n) => join(SKILL, "scripts", n);
const example = join(ROOT, "examples", "skincare-fixture");
const BROWSER = Boolean(findBrowser());

test("niche sources: unique ids, known kinds, a host and tags each; every id is a ledger platform", () => {
  const kinds = new Set(["gallery", "print", "archive", "regional", "motion", "3d", "type", "assets", "components"]);
  const ids = new Set();
  assert.ok(NICHE_SOURCES.length >= 60, `${NICHE_SOURCES.length} sources`);
  for (const s of NICHE_SOURCES) {
    assert.match(s.id, /^[a-z0-9-]+$/, s.id);
    assert.ok(!ids.has(s.id), `duplicate ${s.id}`);
    ids.add(s.id);
    assert.ok(kinds.has(s.kind), `${s.id}: kind ${s.kind}`);
    assert.ok(s.host && !/^https?:/.test(s.host), `${s.id}: host`);
    assert.ok(Array.isArray(s.tags) && s.tags.length >= 2, `${s.id}: tags`);
    assert.ok(PLATFORMS.includes(s.id));
  }
});

test("platformOf maps niche hosts, respects a host path, and leaves unknown hosts as other", () => {
  assert.equal(platformOf("https://www.godly.website/website/x"), "godly");
  assert.equal(platformOf("https://tympanus.net/codrops/2024/01/x"), "codrops");
  assert.equal(platformOf("https://www.behance.net/gallery/1/x"), "behance");
  assert.equal(platformOf("https://example.com/"), "other");
});

test("a niche platform and a themes list validate in the ledger", () => {
  const ledger = JSON.parse(readFileSync(join(example, "references.json"), "utf8"));
  ledger.references[0].platform = "fontsinuse";
  ledger.references[0].themes = ["swiss"];
  const v = validateLedger(ledger, { baseDir: example });
  assert.deepEqual(v.errors, []);
  assert.ok(hasTheme(ledger.references[0], "Swiss"));
  assert.ok(!hasTheme(ledger.references[1], "swiss"));
});

test("find-sources ranks theme sources, prints site: queries and a motion recipe", () => {
  const r = spawnSync(process.execPath, [script("find-sources.mjs"), "90s rave flyer for a techno club night", "--json"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.ok(out.sources.length >= 5);
  assert.ok(out.sources.every((s) => /^site:\S+ /.test(s.query)), JSON.stringify(out.sources[0]));
  assert.ok(out.recipes.length >= 1);
  assert.ok(!out.sources.some((s) => /rave|techno|club/.test(s.query) === false && s.query.includes("flyer for")), "stop words dropped");
  const quiet = JSON.parse(spawnSync(process.execPath, [script("find-sources.mjs"), "japanese pottery studio", "--json"], { encoding: "utf8" }).stdout);
  assert.ok(!quiet.recipes.some((r) => r.id === "webgl-shader-surface" || r.id === "3d-extruded-type"), "quiet genres avoid loud recipes");
});

test("motion library: every recipe exists, pins its CDN versions, has CONFIG and a reduced-motion still state", () => {
  const index = JSON.parse(readFileSync(join(SKILL, "library", "index.json"), "utf8"));
  assert.ok(index.recipes.some((r) => r.id === index.default));
  for (const r of index.recipes) {
    const html = readFileSync(join(SKILL, "library", r.file), "utf8");
    assert.match(html, /CONFIG/, `${r.id}: CONFIG block`);
    assert.match(html, /prefers-reduced-motion/, `${r.id}: reduced motion`);
    for (const u of html.match(/https:\/\/(cdn\.jsdelivr\.net|unpkg\.com|ajax\.googleapis\.com)\/[^"'\s)]+/g) ?? []) {
      assert.match(u, /@\d+\.\d+\.\d+/, `${r.id}: unpinned ${u}`);
    }
    assert.match(html, /MIT/, `${r.id}: licence line`);
  }
});

test("contact-sheet puts several renders on one image", { skip: !BROWSER && "no system browser" }, () => {
  const out = tmpDir();
  const r = spawnSync(process.execPath, [script("contact-sheet.mjs"), join(example, "final"), "--out", out, "--match", "proposal"], { encoding: "utf8", timeout: 120000 });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const res = JSON.parse(r.stdout.trim().split("\n").at(-1));
  assert.ok(res.count >= 2);
  const png = readFileSync(res.sheets[0]);
  assert.equal(readPngSize(png).width, 1560);
  assert.ok(!readdirSync(out).some((f) => /tmp/.test(f)), "temp files removed");
});

test("preview: needs the key, serves run files only, and a pick writes choice.json", async () => {
  const run = tmpDir();
  cpSync(example, run, { recursive: true });
  const p = spawn(process.execPath, [script("preview.mjs"), run, "--port", "0"], { stdio: ["ignore", "pipe", "pipe"] });
  try {
    const info = await new Promise((ok, bad) => {
      p.stdout.once("data", (d) => ok(JSON.parse(String(d).split("\n")[0])));
      p.once("exit", (c) => bad(new Error(`exited ${c}`)));
    });
    assert.equal(JSON.parse(readFileSync(join(run, "preview.json"), "utf8")).url, info.url);
    const base = `http://127.0.0.1:${info.port}`;
    assert.equal((await fetch(`${base}/`)).status, 403);
    assert.equal((await fetch(`${base}/run/proposals/a.html?key=wrong`)).status, 403);
    const g = await fetch(info.url);
    assert.equal(g.status, 200);
    const html = await g.text();
    assert.equal((html.match(/<article/g) ?? []).length, 3);
    const cookie = g.headers.get("set-cookie").split(";")[0];
    assert.equal((await fetch(`${base}/run/proposals/a.html`, { headers: { cookie } })).status, 200);
    assert.equal((await fetch(`${base}/run/..%2F..%2Fpackage.json`, { headers: { cookie } })).status, 404);
    const bad = await fetch(`${base}/pick`, { method: "POST", headers: { cookie }, body: JSON.stringify({ proposal: "../x" }) });
    assert.equal(bad.status, 400);
    assert.ok(!existsSync(join(run, "choice.json")));
    const ok = await fetch(`${base}/pick`, { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify({ proposal: "b", note: "warmer" }) });
    assert.equal(ok.status, 200);
    const pick = JSON.parse(readFileSync(join(run, "choice.json"), "utf8"));
    assert.deepEqual([pick.proposal, pick.note], ["b", "warmer"]);
  } finally {
    p.kill();
  }
});
