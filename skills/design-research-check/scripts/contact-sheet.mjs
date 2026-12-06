#!/usr/bin/env node
// Usage: node contact-sheet.mjs <image|folder>... --out <dir> [--name sheet] [--cols 3] [--per 9] [--match <regex>]
// Puts many images on one labelled sheet (3 x 3 by default) and renders it to <out>/<name>-<n>.png, so you look at
// nine references or renders in one image instead of nine. One look costs about as much as one image, so this is
// the cheapest way to inspect a batch. Open each sheet once; open a single image only when a cell is too small to
// judge (type detail, a thin rule). Cells show the top of each image (the first screen of a full-page render).
// Exit 0 = sheets written, 2 = bad usage or no images, or no browser (the JSON says why).
import { readdirSync, statSync, writeFileSync, renameSync, existsSync, rmSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { ensureDir, safeName } from "./lib/safety.mjs";

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args.splice(i, 2)[1] : d; };
const out = opt("out");
const name = safeName(opt("name", "sheet"));
const cols = Math.max(1, Math.min(5, Number(opt("cols", "3")) || 3));
const per = Math.max(1, Math.min(16, Number(opt("per", "9")) || 9));
const match = opt("match") ? new RegExp(opt("match"), "i") : null;
const IMG = /\.(png|jpe?g|webp|gif|avif)$/i;
if (!out || !args.length) {
  console.error("usage: contact-sheet.mjs <image|folder>... --out <dir> [--name sheet] [--cols 3] [--per 9] [--match <regex>]");
  process.exit(2);
}
const files = args.flatMap((p) => {
  const abs = resolve(p);
  if (!existsSync(abs)) return [];
  return statSync(abs).isDirectory() ? readdirSync(abs).filter((f) => IMG.test(f)).sort().map((f) => join(abs, f)) : [abs];
}).filter((f) => IMG.test(f) && !/^sheet|contact/i.test(basename(f)) && (!match || match.test(basename(f))));
if (!files.length) { console.log(JSON.stringify({ status: "refused", reason: "no images found" })); process.exit(2); }

const dir = resolve(out);
ensureDir(dir);
const W = 1560, cellW = Math.floor((W - 16 * (cols + 1)) / cols), cellH = Math.round(cellW * 0.68);
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const sheets = [];
const screenshot = fileURLToPath(new URL("./screenshot.mjs", import.meta.url));
for (let s = 0; s * per < files.length; s++) {
  const batch = files.slice(s * per, s * per + per);
  const html = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;background:#fff;font:600 15px/1.2 system-ui,sans-serif;color:#111}
.g{display:grid;grid-template-columns:repeat(${cols},${cellW}px);gap:16px;padding:16px}
figure{margin:0}img{width:${cellW}px;height:${cellH}px;object-fit:cover;object-position:top;display:block;background:#eee;outline:1px solid #ccc}
figcaption{padding:6px 0 0}</style><div class="g">${batch.map((f) => `<figure><img src="${pathToFileURL(f).href}"><figcaption>${esc(basename(f, extname(f)))}</figcaption></figure>`).join("")}</div>`;
  const page = join(dir, `${name}-tmp-${s + 1}.html`);
  writeFileSync(page, html);
  const r = spawnSync(process.execPath, [screenshot, "--url", page, "--out", dir, "--name", `${name}-tmp-${s + 1}`, "--widths", String(W), "--no-audit"], { encoding: "utf8" });
  rmSync(page, { force: true });
  const shot = join(dir, `${name}-tmp-${s + 1}-${W}.png`);
  if (r.status !== 0 || !existsSync(shot)) { console.log(r.stdout.trim().split("\n").pop() || JSON.stringify({ status: "unavailable", reason: "screenshot failed" })); process.exit(2); }
  const final = join(dir, `${name}-${s + 1}.png`);
  renameSync(shot, final);
  sheets.push({ file: final, images: batch.map((f) => basename(f)) });
}
console.log(JSON.stringify({ status: "ok", sheets: sheets.map((x) => x.file), count: files.length }));
