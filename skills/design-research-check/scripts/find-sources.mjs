#!/usr/bin/env node
// Usage: node find-sources.mjs "<theme words: genre, product, mood>" [--top 10] [--kind gallery,print,...] [--json]
// Picks where to look for this theme, beyond Pinterest, Behance, Dribbble and Cosmos, and which 3D or premium
// motion recipe from library/ to try. Matches the words (plus the Words line of the best genre in
// references/styles.md) against the tags in data/sources.json and library/index.json, and prints short lines:
//   <platform id>  <name>  site:<host> <terms>  (kind) note
// Search with the site: form, capture with capture-refs.mjs and give the platform id as the third column of the
// list, so the ledger records the source. Every theme gets one recipe line: the best match, or the quiet default.
// Exit 0 = printed, 2 = bad usage.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { matchStyles, norm, scoreTags } from "./lib/styles.mjs";

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args.splice(i, 2)[1] : d; };
const top = Number(opt("top", "10")) || 10;
const kinds = opt("kind")?.split(",").map((k) => k.trim());
const json = args.includes("--json");
const query = args.filter((a) => !a.startsWith("--")).join(" ");
if (!query.trim()) {
  console.error('usage: find-sources.mjs "<theme words>" [--top 10] [--kind gallery,print,archive,regional,motion,3d,type,assets,components] [--json]');
  process.exit(2);
}
const load = (rel) => JSON.parse(readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8"));
const { sources } = load("../data/sources.json");
const library = load("../library/index.json");

const genre = matchStyles(query, { top: 1 })[0] ?? null;
const words = norm(`${query} ${genre ? genre.words.join(" ") : ""}`);

export function rank(items, w) {
  return items.map((s) => ({ ...s, score: scoreTags(s, w) })).filter((s) => s.score > 0).sort((a, b) => b.score - a.score);
}
// Spread across kinds so one kind (galleries) does not crowd out archives and type.
const ranked = rank(sources.filter((s) => !kinds || kinds.includes(s.kind)), words);
const picked = [];
const perKind = new Map();
for (const s of ranked) {
  if (picked.length >= top) break;
  const n = perKind.get(s.kind) ?? 0;
  if (n >= Math.max(3, Math.ceil(top / 3))) continue;
  perKind.set(s.kind, n + 1);
  picked.push(s);
}
const recipes = rank(library.recipes, words).slice(0, 2);
if (!recipes.length) recipes.push(library.recipes.find((r) => r.id === library.default));
// Query terms: the user's content words, not filler ("a", "for", "make it look"), at most four.
const STOP = new Set(["a", "an", "the", "for", "of", "with", "like", "and", "make", "it", "this", "look", "looks", "our", "my", "to", "in", "but", "feel", "site", "website", "page"]);
const terms = query.trim().split(/\s+/).filter((w) => !STOP.has(w.toLowerCase())).slice(0, 4).join(" ");
for (const s of picked) s.query = `site:${s.host} ${terms}`;

if (json) {
  console.log(JSON.stringify({ genre: genre?.title ?? null, sources: picked, recipes }, null, 2));
} else {
  if (genre) console.log(`genre: ${genre.title}`);
  console.log("sources (search each with its site: form; platform id goes in the capture list):");
  for (const s of picked) console.log(`  ${s.id.padEnd(18)} ${s.name.padEnd(28)} ${s.query}  (${s.kind}) ${s.note}`);
  if (!picked.length) console.log("  none beyond the four primary galleries for these words; try broader words or --kind");
  console.log("recipes (library/, one signature moment at most; see references/3d-motion.md):");
  for (const r of recipes) console.log(`  ${r.id.padEnd(24)} ${r.weight.padEnd(9)} ${r.what}`);
}
