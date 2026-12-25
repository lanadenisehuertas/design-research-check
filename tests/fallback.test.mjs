// The engine ladder (playwright, cdp, cli, static), forced one rung at a time with DRC_ENGINE, plus the network
// retry rules, process and temp-folder cleanup, and plain write errors. Each child run gets its own temp folder
// (TEMP/TMP/TMPDIR), so a test can check that nothing is left behind.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync, spawn } from "node:child_process";
import { readFileSync, existsSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpDir } from "./helpers.mjs";
import { findBrowser } from "../skills/design-research-check/scripts/lib/engines.mjs";
import { compareWidth } from "../skills/design-research-check/scripts/lib/fidelity.mjs";
import { mergeScrollAnimations } from "../skills/design-research-check/scripts/lib/inspect.mjs";
import { fetchWithRetry } from "../skills/design-research-check/scripts/lib/net.mjs";
import { captureRef } from "../skills/design-research-check/scripts/lib/capture.mjs";
import { loadPage, measureStatic, evalLength, mediaMatches } from "../skills/design-research-check/scripts/lib/static.mjs";
import { makeTempDir, spawnTracked, sweep, tracked } from "../skills/design-research-check/scripts/lib/cleanup.mjs";
import { writeOut, describeError } from "../skills/design-research-check/scripts/lib/safety.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPTS = join(ROOT, "skills/design-research-check/scripts");
const FIX = join(ROOT, "tests/fixtures");
const BROWSER = Boolean(findBrowser());
const CDP = BROWSER && typeof WebSocket !== "undefined";
const STACK = /^\s+at .+:\d+:\d+\)?$/m;

/** Runs a script with DRC_ENGINE and a private temp folder; returns { code, out, err, temp }. */
function run(script, args, env = {}) {
  const temp = tmpDir("drc-fb-temp-");
  const r = spawnSync(process.execPath, [join(SCRIPTS, script), ...args], {
    encoding: "utf8", timeout: 240000,
    env: { ...process.env, TEMP: temp, TMP: temp, TMPDIR: temp, DRC_DEBUG: "", ...env },
  });
  return { code: r.status, out: r.stdout, err: r.stderr, temp };
}
const leftovers = (temp) => readdirSync(temp).filter((f) => f.startsWith("drc-"));

test("static rung: inspect-ref measures the fixture with no browser and says what it could not measure", () => {
  const out = tmpDir();
  const r = run("inspect-ref.mjs", ["--url", join(FIX, "match/ref.html"), "--out", out, "--name", "R01", "--widths", "1440,390"], { DRC_ENGINE: "static" });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /engine: static/);
  const j = JSON.parse(readFileSync(join(out, "R01.inspect.json"), "utf8"));
  assert.equal(j.engine, "static");
  assert.ok(j.limits.length >= 3 && j.limits.some((l) => /no render/.test(l)));
  const s = j.widths[1440].spec;
  assert.equal(s.partial, true);
  assert.deepEqual([s.roles.h1.family, s.roles.h1.size, s.roles.h1.weight], ["Arial", 88, 700]);
  assert.equal(s.roles.p.size, 18);
  assert.ok(s.shape.radii.some((x) => x.value === 12));
  assert.ok(s.motion.transitions.some((t) => /^transform 240ms cubic-bezier\(0\.2, 0, 0, 1\)$/.test(t.value)), JSON.stringify(s.motion.transitions));
  assert.ok(s.motion.running.some((a) => a.name === "rise" && a.duration === 900));
  assert.ok(s.layout.grids.some((g) => g.value === "3 columns"));
  assert.deepEqual(leftovers(r.temp), []);
});

test("cli rung: headless command line screenshots each width and reads the rendered DOM", { skip: !BROWSER && "no system browser" }, () => {
  const out = tmpDir();
  const r = run("inspect-ref.mjs", ["--url", join(FIX, "match/ref.html"), "--out", out, "--name", "R01", "--widths", "1440,390"], { DRC_ENGINE: "cli" });
  assert.equal(r.code, 0, r.err + r.out);
  const j = JSON.parse(readFileSync(join(out, "R01.inspect.json"), "utf8"));
  assert.equal(j.engine, "cli");
  assert.equal(j.widths[390].spec.roles.h1.size, 88);
  assert.ok(existsSync(join(out, "R01-1440.png")) && existsSync(join(out, "R01-390.png")));
  const png = readFileSync(join(out, "R01-390.png"));
  assert.equal(png.readUInt32BE(16), 390, "the narrow frame is cropped to its width");
  assert.deepEqual(leftovers(r.temp), [], "temporary profiles are removed");
});

test("cdp rung: a live session over DevTools, with filmstrips, and no profile left behind", { skip: !CDP && "no system browser or no WebSocket" }, () => {
  const out = tmpDir();
  const r = run("inspect-ref.mjs", ["--url", join(FIX, "match/ref.html"), "--out", out, "--name", "R01", "--widths", "1440", "--scroll-steps", "1"], { DRC_ENGINE: "cdp" });
  assert.equal(r.code, 0, r.err + r.out);
  const j = JSON.parse(readFileSync(join(out, "R01.inspect.json"), "utf8"));
  assert.equal(j.engine, "cdp");
  assert.ok(!j.widths[1440].spec.partial);
  assert.ok(existsSync(join(out, "R01-1440-load-0.png")));
  assert.deepEqual(leftovers(r.temp), [], "drc-session profile removed");
});

test("playwright rung: forced, it runs when installed and otherwise exits 2 with the reason and no stack trace", () => {
  const out = tmpDir();
  const r = run("inspect-ref.mjs", ["--url", join(FIX, "match/ref.html"), "--out", out, "--name", "R01", "--widths", "1440", "--scroll-steps", "0"], { DRC_ENGINE: "playwright" });
  if (r.code === 0) return assert.equal(JSON.parse(readFileSync(join(out, "R01.inspect.json"), "utf8")).engine, "playwright");
  assert.equal(r.code, 2, r.err);
  assert.match(r.err, /playwright: Playwright (is not installed|is installed but its browser is not|could not start)/);
  assert.doesNotMatch(r.err, STACK);
});

test("the full ladder falls through to static when no browser is found, and records each fallback", () => {
  const out = tmpDir();
  const r = run("inspect-ref.mjs", ["--url", join(FIX, "match/ref.html"), "--out", out, "--name", "R01", "--widths", "1440"], { DRC_ENGINE: "", DRC_BROWSER: "none" });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /engine: static \(fell back past .*cdp: (no Chrome, Edge or Chromium found|Node v\d+[^;]* has no built-in WebSocket[^;]*); cli: no Chrome, Edge or Chromium found\)/);
  const j = JSON.parse(readFileSync(join(out, "R01.inspect.json"), "utf8"));
  assert.equal(j.engine, "static");
  assert.deepEqual(j.fallbacks.map((f) => f.engine), ["playwright", "cdp", "cli"]);
});

test("exit 2 only when even the static read is impossible, with a plain message", () => {
  const out = tmpDir();
  const r = run("inspect-ref.mjs", ["--url", join(FIX, "does-not-exist.html"), "--out", out, "--name", "R01"], { DRC_ENGINE: "static" });
  assert.equal(r.code, 2);
  assert.match(r.err, /every engine failed \(static: /);
  assert.doesNotMatch(r.err, STACK);
  const bad = run("inspect-ref.mjs", ["--url", join(FIX, "x.html"), "--out", out, "--name", "R01"], { DRC_ENGINE: "warp" });
  assert.equal(bad.code, 1);
  assert.match(bad.err, /DRC_ENGINE="warp" is not one of playwright, cdp, cli, static/);
});

test("compare-ref against a static build scores the checks it has and names the ones it skipped", () => {
  const out = tmpDir();
  assert.equal(run("inspect-ref.mjs", ["--url", join(FIX, "match/ref.html"), "--out", out, "--name", "R01", "--widths", "1440"], { DRC_ENGINE: "static" }).code, 0);
  const same = run("compare-ref.mjs", ["--ref", join(out, "R01.inspect.json"), "--build", join(FIX, "match/ref.html"), "--out", join(out, "m"), "--name", "same"], { DRC_ENGINE: "static" });
  assert.equal(same.code, 0, same.err + same.out);
  const j = JSON.parse(readFileSync(join(out, "m", "same.compare.json"), "utf8"));
  assert.equal(j.score, 100);
  assert.deepEqual(j.engines, { reference: "static", build: "static" });
  const skipped = j.widths[1440].skipped.map((s) => s.what);
  for (const w of ["section count", "main content edge", "scroll-triggered animation"]) assert.ok(skipped.includes(w), w);
  assert.match(same.out, /not scored \(no live browser on one side\)/);
  const off = run("compare-ref.mjs", ["--ref", join(out, "R01.inspect.json"), "--build", join(FIX, "match/off.html"), "--out", join(out, "m"), "--name", "off"], { DRC_ENGINE: "static" });
  assert.match(off.out, /miss type: h1 size/);
  assert.match(off.out, /miss shape: radius 12px/);
  assert.match(readFileSync(join(out, "m", "off.compare.html"), "utf8"), /No render: measured without a browser/);
});

test("fidelity: on a partial side, render-only checks are skipped and absence counts only when no script could add it", () => {
  const spec = (over = {}) => ({ spec: { roles: { h1: { family: "Arial", size: 88, weight: 700 } }, shape: { radii: [], shadows: [] }, layout: { sections: [{ paddingTop: 96, paddingBottom: 96 }], gaps: [], containers: [], edges: [{ value: 64 }], grids: [] }, media: { firstScreenCover: 0.5 }, motion: { transitions: [{ value: "opacity 200ms ease" }], running: [], libraries: {} }, ...over }, scrollAnimations: [] });
  const live = spec();
  const scripted = spec({ partial: true, unseen: true, layout: { sections: [], gaps: [], containers: [], edges: [], grids: [] }, media: null, motion: { transitions: [], running: [], libraries: {} } });
  const plain = { ...scripted, spec: { ...scripted.spec, unseen: false } };
  const a = compareWidth(live, scripted);
  assert.ok(a.skipped.some((s) => s.what === "section count" && /render/.test(s.why)));
  assert.ok(a.skipped.some((s) => s.what === "hover and state transitions" && /absence is not proof/.test(s.why)));
  assert.ok(!a.checks.some((c) => c.what === "section count"));
  const b = compareWidth(live, plain);
  assert.ok(b.checks.some((c) => c.what === "hover and state transitions" && !c.ok), "a page with no scripts really has no transition");
});

test("audit-ui on the static rung checks what needs no render and says the audit is incomplete", () => {
  const r = run("audit-ui.mjs", ["--url", join(FIX, "audit/bad.html"), "--widths", "390"], { DRC_ENGINE: "static" });
  const j = JSON.parse(r.out);
  assert.equal(j.engine, "static");
  assert.equal(j.complete, false);
  assert.ok(j.limits.some((l) => /contrast/.test(l)));
  const ids = j.summary.map((s) => s.id);
  for (const id of ["img-alt", "input-label", "zoom-disabled", "html-lang", "heading-skip", "reduced-motion"]) assert.ok(ids.includes(id), `${id} in ${ids}`);
  assert.equal(r.code, 1, "critical findings still fail");
});

test("audit-ui on the cli rung renders through the framed wrapper", { skip: !BROWSER && "no system browser" }, () => {
  const r = run("audit-ui.mjs", ["--url", join(FIX, "audit/bad.html"), "--widths", "390"], { DRC_ENGINE: "cli" });
  const j = JSON.parse(r.out);
  assert.equal(j.engine, "cli");
  assert.ok(j.summary.some((s) => s.id === "contrast"));
  assert.deepEqual(leftovers(r.temp), []);
});

test("screenshot: the cli rung captures and crops; the static rung cannot draw, says so, and still audits", { skip: !BROWSER && "no system browser" }, () => {
  const out = tmpDir();
  const cli = run("screenshot.mjs", ["--url", join(FIX, "audit/good.html"), "--out", out, "--name", "home", "--widths", "390"], { DRC_ENGINE: "cli" });
  assert.equal(cli.code, 0, cli.err + cli.out);
  const j = JSON.parse(cli.out);
  assert.equal(j.engine, "cli");
  assert.equal(readFileSync(join(out, "home-390.png")).readUInt32BE(16), 390);
  assert.equal(j.audit.engine, "cli");
  assert.deepEqual(leftovers(cli.temp), []);
  const st = run("screenshot.mjs", ["--url", join(FIX, "audit/good.html"), "--out", out, "--name", "flat", "--widths", "390"], { DRC_ENGINE: "static" });
  assert.equal(st.code, 2);
  const s = JSON.parse(st.out);
  assert.equal(s.status, "unavailable");
  assert.match(s.fallbacks[0].reason, /cannot draw a picture/);
  assert.equal(s.audit.engine, "static");
  assert.equal(s.audit.complete, false);
});

test("scroll-driven motion: script-written transform and opacity are recorded as ScrollDriven", { skip: !CDP && "no system browser or no WebSocket" }, () => {
  const out = tmpDir();
  const r = run("inspect-ref.mjs", ["--url", join(FIX, "match/scroll.html"), "--out", out, "--name", "S", "--widths", "1440", "--scroll-steps", "3"], { DRC_ENGINE: "cdp" });
  assert.equal(r.code, 0, r.err + r.out);
  const anims = JSON.parse(readFileSync(join(out, "S.inspect.json"), "utf8")).widths[1440].scrollAnimations;
  const driven = anims.filter((a) => a.kind === "ScrollDriven");
  assert.ok(driven.some((a) => a.target === "div#parallax" && a.props.includes("transform")), JSON.stringify(anims));
  assert.ok(driven.some((a) => a.target === "div#fader" && a.props.includes("opacity")), JSON.stringify(anims));
  assert.ok(!driven.some((a) => /still/.test(a.target)), "an element that does not move is not recorded");
  assert.match(r.out, /script-driven/);
});

test("mergeScrollAnimations keeps one entry per target, drops overlays, caps at 80", () => {
  const found = [{ kind: "CSSTransition", name: "opacity", target: "div.card" }];
  const driven = [{ kind: "ScrollDriven", name: "transform", target: "div.card" }, { kind: "ScrollDriven", name: "transform", target: "div.hero" }, { kind: "ScrollDriven", name: "opacity", target: "div.hero" }, { kind: "ScrollDriven", name: "opacity", target: "div.klaviyo-popup" }];
  const m = mergeScrollAnimations(found, driven);
  assert.deepEqual(m.map((a) => `${a.kind}:${a.target}`), ["CSSTransition:div.card", "ScrollDriven:div.hero"]);
  assert.equal(mergeScrollAnimations([], Array.from({ length: 120 }, (_, i) => ({ kind: "ScrollDriven", name: "transform", target: `div#e${i}` }))).length, 80);
});

test("static cascade: clamp and vw lengths, media queries, custom properties and the font shorthand", async () => {
  assert.equal(evalLength("clamp(2rem, 5vw + 1rem, 6rem)", { rem: 16, em: 16, vw: 1440, vh: 900 }), 88);
  assert.equal(evalLength("clamp(2rem, 5vw + 1rem, 6rem)", { rem: 16, em: 16, vw: 390, vh: 844 }), 35.5);
  assert.ok(mediaMatches("(max-width: 640px)", { width: 390, height: 844 }));
  assert.ok(!mediaMatches("(max-width: 640px)", { width: 1440, height: 900 }));
  assert.ok(mediaMatches("screen and (width >= 1024px)", { width: 1440, height: 900 }));
  assert.ok(!mediaMatches("(prefers-reduced-motion: reduce)", { width: 1440, height: 900 }));
  const dir = tmpDir();
  writeFileSync(join(dir, "p.html"), `<html><head><link rel="stylesheet" href="s.css"><style>:root{--display:"Archivo",sans-serif;--h:clamp(2rem,5vw + 1rem,6rem)}</style></head><body><h1 class="t">Hi there</h1><p>Body text here</p></body></html>`);
  writeFileSync(join(dir, "s.css"), `.t{font:800 var(--h)/1.1 var(--display)} p{font-size:1.125rem} @media (max-width:640px){p{font-size:16px}}`);
  const page = await loadPage(pathToFileURL(join(dir, "p.html")).href);
  const wide = measureStatic(page, { width: 1440 }), narrow = measureStatic(page, { width: 390, height: 844 });
  assert.deepEqual([wide.roles.h1.family, wide.roles.h1.size, wide.roles.h1.weight, wide.roles.h1.lineHeight], ["Archivo", 88, 800, 1.1]);
  assert.equal(wide.roles.p.size, 18);
  assert.equal(narrow.roles.p.size, 16);
  assert.equal(narrow.roles.h1.size, 35.5);
});

function server(handler) {
  return new Promise((res) => { const s = createServer(handler); s.listen(0, "127.0.0.1", () => res({ s, url: `http://127.0.0.1:${s.address().port}` })); });
}

test("network: one retry with backoff for a 503, none for 403 or 429", async () => {
  const hits = {};
  const { s, url } = await server((req, res) => {
    hits[req.url] = (hits[req.url] || 0) + 1;
    if (req.url === "/flaky") { res.writeHead(hits[req.url] === 1 ? 503 : 200, { "content-type": "text/plain" }); res.end("ok"); return; }
    if (req.url === "/forbidden") { res.writeHead(403); res.end(); return; }
    if (req.url === "/limited") { res.writeHead(429); res.end(); return; }
    res.writeHead(404); res.end();
  });
  try {
    const r = await fetchWithRetry(`${url}/flaky`, { backoffMs: 10 });
    assert.equal(r.status, 200);
    assert.equal(r.retried, true);
    assert.equal(hits["/flaky"], 2);
    assert.equal((await fetchWithRetry(`${url}/forbidden`, { backoffMs: 10 })).status, 403);
    assert.equal(hits["/forbidden"], 1);
    const dir = tmpDir();
    const e = await captureRef({ id: "R01", url: `${url}/limited`, runDir: dir });
    assert.equal(e.access_status, "blocked");
    assert.match(e.limitations, /Not retried, not bypassed/);
    assert.equal(hits["/limited"], 1);
    const page = await loadPage(`${url}/forbidden`);
    assert.match(page.blocked, /HTTP 403/);
    assert.equal(hits["/forbidden"], 2, "the static read is not retried either");
  } finally {
    s.close();
  }
});

test("network: every request times out instead of hanging", async () => {
  const { s, url } = await server(() => {}); // never answers
  try {
    const t0 = Date.now();
    await assert.rejects(fetchWithRetry(`${url}/slow`, { timeoutMs: 300, backoffMs: 10 }), /timed out after 300 ms/);
    assert.ok(Date.now() - t0 < 5000);
  } finally {
    s.closeAllConnections?.();
    s.close();
  }
});

test("cleanup: sweep kills tracked processes and removes tracked temp folders", async () => {
  const d = makeTempDir("drc-fb-sweep-");
  writeFileSync(join(d, "x"), "x");
  const p = spawnTracked(process.execPath, ["-e", "setInterval(() => {}, 1000)"]);
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(tracked().processes, 1);
  const exited = new Promise((r) => p.once("exit", r));
  sweep();
  await exited;
  assert.ok(!existsSync(d));
  assert.deepEqual(tracked(), { processes: 0, dirs: [] });
});

test("cleanup: SIGINT closes the browser and removes its profile", { skip: (process.platform === "win32" && "Windows has no SIGINT for child processes") || (!CDP && "no system browser") }, async () => {
  const temp = tmpDir("drc-fb-temp-");
  const out = tmpDir();
  const child = spawn(process.execPath, [join(SCRIPTS, "inspect-ref.mjs"), "--url", join(FIX, "match/ref.html"), "--out", out, "--name", "R01", "--widths", "1440"], { env: { ...process.env, TEMP: temp, TMP: temp, TMPDIR: temp, DRC_ENGINE: "cdp" }, stdio: "ignore" });
  for (let i = 0; i < 100 && !readdirSync(temp).some((f) => f.startsWith("drc-session-")); i++) await new Promise((r) => setTimeout(r, 100));
  const exited = new Promise((r) => child.once("exit", (code) => r(code)));
  child.kill("SIGINT");
  assert.equal(await exited, 130);
  assert.deepEqual(readdirSync(temp).filter((f) => f.startsWith("drc-")), []);
});

test("disk: write errors are plain sentences, and a script reports one without a stack trace", () => {
  assert.equal(describeError({ code: "ENOSPC", path: "/x/a.png" }), "could not write /x/a.png: the disk is full (ENOSPC)");
  const dir = tmpDir();
  mkdirSync(join(dir, "taken.json"));
  assert.throws(() => writeOut(join(dir, "taken.json"), "{}"), (e) => /a folder is in the way \(EISDIR\)|not permitted \(/.test(e.message) && e.drcWrite);
  const out = tmpDir();
  mkdirSync(join(out, "R01.inspect.json"));
  const r = run("inspect-ref.mjs", ["--url", join(FIX, "match/ref.html"), "--out", out, "--name", "R01", "--widths", "1440"], { DRC_ENGINE: "static" });
  assert.equal(r.code, 1);
  assert.match(r.err, /could not write .*R01\.inspect\.json/);
  assert.doesNotMatch(r.err, STACK);
});

test("one browser serves several widths, each isolated, and leaves nothing that keeps the script running", { skip: !CDP && "no system browser or no WebSocket" }, () => {
  const lib = new URL("../skills/design-research-check/scripts/lib/session.mjs", import.meta.url).href;
  const code = `
    import { createServer } from "node:http";
    import { openBrowser, openSession } from ${JSON.stringify(lib)};
    const server = createServer((q, r) => r.setHeader("content-type", "text/html").end("<!doctype html><title>t</title><p>x</p>"));
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const url = "http://127.0.0.1:" + server.address().port + "/", browser = await openBrowser(), seen = [];
    for (const width of [1440, 390]) {
      const s = await openSession({ width, height: 900, engine: "cdp", browser });
      const status = await s.goto(url);
      seen.push([status, await s.evaluate("innerWidth"), await s.evaluate("localStorage.getItem('k')"), await s.evaluate("document.visibilityState")]);
      await s.evaluate("localStorage.setItem('k', '1')");
      await s.close();
    }
    const open = !browser.isClosed();
    await browser.close();
    server.closeAllConnections(); server.close();
    console.log(JSON.stringify({ seen, open, closed: browser.isClosed(), timers: process.getActiveResourcesInfo().filter((x) => x === "Timeout").length }));`;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", code], { encoding: "utf8", timeout: 90000 });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), { seen: [[200, 1440, null, "visible"], [200, 390, null, "visible"]], open: true, closed: true, timers: 0 });
});
