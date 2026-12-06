// Genre atlas lookup shared by style-match.mjs and find-sources.mjs. Pure functions over references/styles.md.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const norm = (s) => ` ${String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;

export function parseStyles(text) {
  return text.split(/^### /m).slice(1).map((block) => {
    const title = block.split("\n")[0].trim();
    const words = (block.match(/^- \*\*Words:\*\* (.+)$/m)?.[1] || "").split(",").map((w) => w.trim()).filter(Boolean);
    const body = block.split(/\n(?=## |---)/)[0].trim();
    return { title, words, body };
  });
}

export function loadStyles() {
  return parseStyles(readFileSync(fileURLToPath(new URL("../../references/styles.md", import.meta.url)), "utf8").replace(/\r\n/g, "\n"));
}

/** Rank genres by the phrases of their **Words** line (and title words) found in the query. */
export function matchStyles(query, { top = 3, entries = loadStyles() } = {}) {
  const q = norm(query);
  return entries.map((e) => {
    let score = 0;
    const hits = [];
    for (const w of e.words) {
      if (q.includes(norm(w))) { score += 2 * w.split(/\s+/).length; hits.push(w); }
    }
    for (const t of norm(e.title.replace(/\(.*?\)/g, "")).trim().split(" ")) if (t.length > 3 && q.includes(` ${t} `) && !hits.includes(t)) { score += 1; hits.push(t); }
    return { ...e, score, hits };
  }).filter((e) => e.score > 0).sort((a, b) => b.score - a.score).slice(0, top);
}

/** Score a tagged item ({tags, avoid?}) against a normalized word string. Multi-word tags weigh more. */
export function scoreTags(item, words) {
  if ((item.avoid ?? []).some((t) => words.includes(norm(t)))) return -1;
  let score = 0;
  for (const t of item.tags ?? []) if (words.includes(norm(t))) score += t.split(/\s+/).length;
  return score;
}
