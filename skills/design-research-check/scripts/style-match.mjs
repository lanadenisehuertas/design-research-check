#!/usr/bin/env node
// Usage: node style-match.mjs "<the user's words about the look>" [--top 3] [--json]
// Routes a loose style request ("90s rave flyer", "Swiss but warm", "like a Japanese bookshop") to the genres in
// references/styles.md. Scores each entry by the phrases in its **Words** line and its title found in the request,
// then prints the best entries in full: type, grid, colour, image, motion, what to study, query seeds and the
// costume to avoid. Use the top entry as the structure and, at most, the second as detail (references/styles.md).
// No match: say so, and build a new entry from inspected references in the run's brief.md.
// Exit 0 = at least one match, 1 = no match, 2 = bad usage.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const top = Number(args[args.indexOf("--top") + 1]) || 3;
const query = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--top").join(" ");
if (!query.trim()) {
  console.error('usage: style-match.mjs "<the user\'s words about the look>" [--top 3] [--json]');
  process.exit(2);
}
const md = readFileSync(fileURLToPath(new URL("../references/styles.md", import.meta.url)), "utf8").replace(/\r\n/g, "\n");
const norm = (s) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
const q = norm(query);

export function parseStyles(text) {
  return text.split(/^### /m).slice(1).map((block) => {
    const title = block.split("\n")[0].trim();
    const words = (block.match(/^- \*\*Words:\*\* (.+)$/m)?.[1] || "").split(",").map((w) => w.trim()).filter(Boolean);
    const body = block.split(/\n(?=## |---)/)[0].trim();
    return { title, words, body };
  });
}

const scored = parseStyles(md).map((e) => {
  let score = 0;
  const hits = [];
  for (const w of e.words) {
    if (q.includes(norm(w))) { score += 2 * w.split(/\s+/).length; hits.push(w); }
  }
  for (const t of norm(e.title.replace(/\(.*?\)/g, "")).trim().split(" ")) if (t.length > 3 && q.includes(` ${t} `) && !hits.includes(t)) { score += 1; hits.push(t); }
  return { ...e, score, hits };
}).filter((e) => e.score > 0).sort((a, b) => b.score - a.score).slice(0, top);

if (args.includes("--json")) console.log(JSON.stringify(scored.map(({ body, ...e }) => e)));
else if (!scored.length) console.log(`No genre in references/styles.md matches "${query}". Build a new entry from at least three inspected works, in the same format, in brief.md.`);
else console.log(scored.map((e) => `### ${e.body}\n\n(matched: ${e.hits.join(", ")})`).join("\n\n---\n\n"));
process.exit(scored.length ? 0 : 1);
