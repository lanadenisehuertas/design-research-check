#!/usr/bin/env node
// Usage: node style-match.mjs "<the user's words about the look>" [--top 3] [--json]
// Routes a loose style request ("90s rave flyer", "Swiss but warm", "like a Japanese bookshop") to the genres in
// references/styles.md. Scores each entry by the phrases in its **Words** line and its title found in the request,
// then prints the best entries in full: type, grid, colour, image, motion, what to study, query seeds and the
// costume to avoid. Use the top entry as the structure and, at most, the second as detail (references/styles.md).
// No match: say so, and build a new entry from inspected references in the run's brief.md.
// Exit 0 = at least one match, 1 = no match, 2 = bad usage.
import { matchStyles } from "./lib/styles.mjs";

const args = process.argv.slice(2);
const top = Number(args[args.indexOf("--top") + 1]) || 3;
const query = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--top").join(" ");
if (!query.trim()) {
  console.error('usage: style-match.mjs "<the user\'s words about the look>" [--top 3] [--json]');
  process.exit(2);
}
const scored = matchStyles(query, { top });

if (args.includes("--json")) console.log(JSON.stringify(scored.map(({ body, ...e }) => e)));
else if (!scored.length) console.log(`No genre in references/styles.md matches "${query}". Build a new entry from at least three inspected works, in the same format, in brief.md.`);
else console.log(scored.map((e) => `### ${e.body}\n\n(matched: ${e.hits.join(", ")})`).join("\n\n---\n\n"));
process.exit(scored.length ? 0 : 1);
