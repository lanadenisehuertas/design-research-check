#!/usr/bin/env node
// Usage: node squint.mjs <render.png> [--out squint.png] [--fold 900] [--json squint.json]
// The squint test. Designers half-close their eyes at a layout: detail disappears and only the masses are left, so
// you see what the eye goes to first. This blurs the render (the first screen by default, set by --fold in pixels,
// 0 for the whole image), finds the three strongest focal zones by how much each region stands out from its
// surroundings (lightness contrast plus colour), and writes the blurred image with the zones ringed: 1 red,
// 2 orange, 3 yellow. Open the PNG and check the order against the intended reading order in the art-direction card
// (usually: the main image or headline, then the main action). Prints the zones as percentages of the frame.
// Warns when nothing dominates (the top zone is barely stronger than the second: no focal point) or when the
// strongest zone is not where the main action or headline is meant to be (you decide that by looking).
// Exit 0 = written, 2 = bad usage or unreadable PNG.
import { readFileSync, writeFileSync } from "node:fs";
import { decodePng, encodeRgba } from "./lib/png.mjs";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--") && !/^\d+$/.test(a) && a !== opt("out") && a !== opt("json"));
function opt(n, d) {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : d;
}
if (!file) {
  console.error("usage: squint.mjs <render.png> [--out squint.png] [--fold 900] [--json squint.json]");
  process.exit(2);
}
let img;
try { img = decodePng(readFileSync(file)); } catch (e) { console.error(`cannot read ${file}: ${e.message}`); process.exit(2); }
const fold = Number(opt("fold", 900));
const W = img.width, H = fold > 0 ? Math.min(img.height, fold) : img.height;

// 1. average into cells of about 1/96 of the width: the squint
const cell = Math.max(4, Math.round(W / 96));
const gw = Math.ceil(W / cell), gh = Math.ceil(H / cell);
const R = new Float32Array(gw * gh), G = new Float32Array(gw * gh), B = new Float32Array(gw * gh);
for (let gy = 0; gy < gh; gy++)
  for (let gx = 0; gx < gw; gx++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = gy * cell; y < Math.min(H, (gy + 1) * cell); y += 2)
      for (let x = gx * cell; x < Math.min(W, (gx + 1) * cell); x += 2) {
        const i = (y * W + x) * 4;
        r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2]; n++;
      }
    const k = gy * gw + gx;
    R[k] = r / n; G[k] = g / n; B[k] = b / n;
  }
function blur(src, rad) {
  let a = Float32Array.from(src);
  for (let pass = 0; pass < 3; pass++) {
    const t = new Float32Array(a.length);
    for (let y = 0; y < gh; y++)
      for (let x = 0; x < gw; x++) {
        let s = 0, n = 0;
        for (let d = -rad; d <= rad; d++) { const xx = x + d; if (xx >= 0 && xx < gw) { s += a[y * gw + xx]; n++; } }
        t[y * gw + x] = s / n;
      }
    const u = new Float32Array(a.length);
    for (let y = 0; y < gh; y++)
      for (let x = 0; x < gw; x++) {
        let s = 0, n = 0;
        for (let d = -rad; d <= rad; d++) { const yy = y + d; if (yy >= 0 && yy < gh) { s += t[yy * gw + x]; n++; } }
        u[y * gw + x] = s / n;
      }
    a = u;
  }
  return a;
}
const sq = { r: blur(R, 1), g: blur(G, 1), b: blur(B, 1) };
const lum = new Float32Array(gw * gh), sat = new Float32Array(gw * gh);
for (let k = 0; k < lum.length; k++) {
  const r = sq.r[k], g = sq.g[k], b = sq.b[k];
  lum[k] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  sat[k] = mx === 0 ? 0 : (mx - mn) / mx;
}
// 2. salience: how far a region is from its wide surroundings, in lightness and colour
// (centre-surround: a white button on a purple band stands out from the band, not from the whole page)
// The surround is a median, not a mean: a small bright element does not leak into its neighbours' surround, so the
// ring lands on the button, not in a halo beside it.
function median(src, rad) {
  const out = new Float32Array(src.length), win = [];
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw; x++) {
      win.length = 0;
      for (let yy = Math.max(0, y - rad); yy <= Math.min(gh - 1, y + rad); yy += 2)
        for (let xx = Math.max(0, x - rad); xx <= Math.min(gw - 1, x + rad); xx += 2) win.push(src[yy * gw + xx]);
      win.sort((a, b) => a - b);
      out[y * gw + x] = win[win.length >> 1];
    }
  return out;
}
const wide = Math.max(3, Math.round(gw / 12));
const bg = { r: median(sq.r, wide), g: median(sq.g, wide), b: median(sq.b, wide) };
const satBg = median(sat, wide);
const sal = new Float32Array(lum.length);
// Two scales: against the local surround (a button on a band), and against the frame's dominant field (a big
// white headline over a dark photograph, which fills its own surround).
const med = (a) => Float32Array.from(a).sort()[a.length >> 1];
const field = { r: med(sq.r), g: med(sq.g), b: med(sq.b) };
for (let k = 0; k < sal.length; k++) {
  const local = Math.hypot(sq.r[k] - bg.r[k], sq.g[k] - bg.g[k], sq.b[k] - bg.b[k]) / 441.7;
  const global = Math.hypot(sq.r[k] - field.r, sq.g[k] - field.g, sq.b[k] - field.b) / 441.7;
  sal[k] = 0.45 * local + 0.55 * global + 0.15 * Math.max(0, sat[k] - satBg[k]);
}
// A band that runs the full width (a nav bar, a footer strip, a section edge) reads as structure, not as a focal
// point, so take each row's median out (a band is salient across most of the row; a button or a headline is not).
// The frame border has one-sided surroundings, so fade it out too.
for (let y = 0; y < gh; y++) {
  const row = Array.from(sal.subarray(y * gw, (y + 1) * gw)).sort((a, b) => a - b);
  const m = row[Math.floor(gw / 2)];
  for (let x = 0; x < gw; x++) sal[y * gw + x] = Math.max(0, sal[y * gw + x] - m);
}
const edge = (i, n) => Math.min(1, Math.min(i, n - 1 - i) / Math.max(1, n * 0.08));
for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) sal[y * gw + x] *= Math.min(edge(x, gw), edge(y, gh));
const salS = blur(sal, 2);
// 3. three peaks with suppression
const zones = [];
const taken = new Uint8Array(sal.length);
const sup = Math.round(gw / 7);
for (let z = 0; z < 3; z++) {
  let best = -1, bk = -1;
  for (let k = 0; k < salS.length; k++) if (!taken[k] && salS[k] > best) { best = salS[k]; bk = k; }
  if (bk < 0 || best <= 0) break;
  const x = bk % gw, y = Math.floor(bk / gw);
  zones.push({ rank: z + 1, x: +(((x + 0.5) * cell / W) * 100).toFixed(1), y: +(((y + 0.5) * cell / H) * 100).toFixed(1), strength: +best.toFixed(3), px: [Math.round((x + 0.5) * cell), Math.round((y + 0.5) * cell)] });
  for (let yy = Math.max(0, y - sup); yy < Math.min(gh, y + sup); yy++)
    for (let xx = Math.max(0, x - sup); xx < Math.min(gw, x + sup); xx++) taken[yy * gw + xx] = 1;
}
const warnings = [];
if (zones.length >= 2 && zones[0].strength < zones[1].strength * 1.15) warnings.push("no clear focal point: the two strongest zones pull about equally; make one thing bigger, darker or more saturated");
if (!zones[0] || zones[0].strength < 0.08) warnings.push("low contrast overall: at a squint the frame reads as one flat tone");
const where = (z) => `${z.x < 33 ? "left" : z.x > 66 ? "right" : "centre"} ${z.y < 33 ? "top" : z.y > 66 ? "bottom" : "middle"}`;

// 4. the blurred frame at half size, ringed
const OW = Math.round(W / 2), OH = Math.round(H / 2);
const ringCol = [[230, 40, 30], [245, 140, 20], [240, 210, 20]];
const png = encodeRgba(OW, OH, (x, y) => {
  const fx = (x * 2) / cell - 0.5, fy = (y * 2) / cell - 0.5;
  const x0 = Math.max(0, Math.min(gw - 1, Math.floor(fx))), y0 = Math.max(0, Math.min(gh - 1, Math.floor(fy)));
  const x1 = Math.min(gw - 1, x0 + 1), y1 = Math.min(gh - 1, y0 + 1);
  const tx = Math.max(0, Math.min(1, fx - x0)), ty = Math.max(0, Math.min(1, fy - y0));
  const at = (a) => (a[y0 * gw + x0] * (1 - tx) + a[y0 * gw + x1] * tx) * (1 - ty) + (a[y1 * gw + x0] * (1 - tx) + a[y1 * gw + x1] * tx) * ty;
  for (const z of zones) {
    const d = Math.hypot(x - z.px[0] / 2, y - z.px[1] / 2);
    const r = Math.max(14, OW / 22);
    if (Math.abs(d - r) < 2.2) return [...ringCol[z.rank - 1], 255];
  }
  return [at(sq.r), at(sq.g), at(sq.b), 255];
});
const outFile = opt("out", file.replace(/\.png$/i, "") + ".squint.png");
writeFileSync(outFile, png);
const result = { file, frame: { width: W, height: H }, zones: zones.map(({ px, ...z }) => ({ ...z, where: where(z) })), warnings, out: outFile };
if (opt("json")) writeFileSync(opt("json"), JSON.stringify(result, null, 2) + "\n");
for (const z of result.zones) console.error(`${z.rank}. ${z.where} (${z.x}%, ${z.y}%) strength ${z.strength}`);
for (const w of warnings) console.error(`warn: ${w}`);
console.log(JSON.stringify(result));
