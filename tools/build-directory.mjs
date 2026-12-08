#!/usr/bin/env node
// Builds the Markdown-only edition in directory/ for the Claude plugin directory, which refuses
// scripts and hooks from unverified publishers. Usage: node tools/build-directory.mjs
// Hand-written there: SKILL.md, README.md, plugin.json. Everything else is generated from the full skill.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "skills", "design-research-check");
const out = join(root, "directory", "skills", "design-research-check");
const read = (p) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");

// [find, replace] per file. A find that no longer matches stops the build.
const EDITS = {
  "anti-slop.md": [
    ["**[scan via check-system]**", "**[scan]**"],
    ["(easing, durations, line height, removal test): `references/ui-skills.md`", "(easing, durations, line height): `references/craft.md`"],
    [/`detect-slop\.mjs` checks the rules[\s\S]*?once, before anyone sees it\./,
      "Check them by eye, in the source and on\nthe render, before anyone sees it. The marks **[scan]** (visible in source) and **[render]** (visible on the page) say where to look."],
    ["3D and premium motion from `library/` count as the signature, never as decoration (`references/3d-motion.md`).",
      "3D and premium motion count as the signature, never as decoration."],
  ],
  "art-direction.md": [
    [/,? and the gate already warns when every proposal shares a primary font/, ""],
    [/real product\. Measure it \(`inspect-ref[\s\S]*?The gate needs 70 or more\./,
      "real product. Measure its type\n  scale, spacing, grid, image placement and motion, use them as the proposal's numbers, then compare the render with it\n  side by side."],
  ],
  "brief.md": [],
  "component-sources.md": [
    [/screenshot it \(`screenshot\.mjs[^)]*\), look at it, and\n   record it with `annotate-refs\.mjs` \(`"live_page": true`\)\./,
      "screenshot it, look at it, and\n   record what you saw as a live page."],
    ["`check-system.mjs` must still pass. ", ""],
    [" `detect-slop.mjs` will count it.", ""],
    ["the proposal render and `audit-ui.mjs` are still the check.", "the proposal render is still the check."],
    ["`npx -y boardui@latest mcp`", "see its docs"],
    ["`npx transitions-agent` scans and scores a codebase's motion", "an agent tool that scores a codebase's motion"],
    ["`npx shadcn add @skiper-ui/<name>`", "shadcn CLI"],
    ["Its own CLI (`npx vengeance-ui add <name>`)", "Its own CLI"],
    ["`npx shadcn@latest add @bklit/<chart>`", "shadcn registry"],
  ],
  "craft.md": [
    [/`check-type\.mjs` measures the typography part on the render; the rest you check by\nlooking, with `squint\.mjs` and the critique/,
      "You check it by\nlooking, with the squint test and the critique"],
    [/Run `node "\$SKILL_DIR\/scripts\/check-type\.mjs"[^\n]*\nfinal page\. Fix each major finding or justify it in `verification\.md`\./,
      "Check every proposal and the final page. Fix each major problem or justify it in `verification.md`."],
    ["take the reference's measured timings (`inspect-ref.mjs`), not these defaults.", "take the reference's measured timings, not these defaults."],
    ["6. Run `check-type.mjs`, `audit-ui.mjs`, `squint.mjs` on the 1440 render, then the critique.",
      "6. Check type, accessibility and the squint test on the 1440 render, then run the critique."],
  ],
  "critique.md": [
    [/\*\*Squint test\.\*\* `node [^\n]*Open the ringed image\. Is\n/, "**Squint test.** Look at the render small or blurred. Is\n"],
    [/\n## 4\. Presenting the work: the case study[\s\S]*?(?=\n## |$)/, ""],
  ],
  "elements.md": [
    [" (recipe in `references/research.md`)", ""],
    [" `check-run.mjs` enforces the three-work minimum.", ""],
  ],
  "product-patterns.md": [
    ["`scripts/audit-ui.mjs` checks these on the rendered page, so run it on proposals and on the result.",
      "Check these on the rendered page, for proposals and for the result."],
  ],
  "styles.md": [
    [/Find the entry with `node [^\n]*It ranks entries by the words\nin each \*\*Words\*\* line and prints the best two or three in full\. Then:/,
      "Find the entry by searching the **Words** lines for the user's words, and read the best two or three in full. Then:"],
    [", `detect-slop.mjs` counts it", ""],
  ],
  "synthesis.md": [
    ["`scripts/check-claims.mjs --spec --ledger` fails a decision whose cited references were only snippets or text.",
      "A decision whose cited references were only snippets or text does not count."],
  ],
};

mkdirSync(join(out, "references"), { recursive: true });
mkdirSync(join(out, "data"), { recursive: true });
for (const [file, edits] of Object.entries(EDITS)) {
  let text = read(join(src, "references", file));
  for (const [find, replace] of edits) {
    const next = text.replace(find, () => replace);
    if (next === text) throw new Error(`${file}: edit no longer matches: ${find}`);
    text = next;
  }
  // Pointers to references this edition leaves out.
  text = text.replace(/\x60references\/([\w-]+\.md)\x60/g, (m, ref) => (ref in EDITS ? m : "the full edition"));
  writeFileSync(join(out, "references", file), text);
}

const sources = JSON.parse(read(join(src, "data", "sources.json")));
sources._about = sources._about.replace("find-sources.mjs ranks these by the user's words and the matched genre.",
  "Match the user's words and the matched genre against the tags.");
writeFileSync(join(out, "data", "sources.json"), JSON.stringify(sources, null, 2) + "\n");

copyFileSync(join(root, "LICENSE"), join(root, "directory", "LICENSE"));
copyFileSync(join(root, "assets", "icon.png"), join(root, "directory", ".claude-plugin", "icon.png"));

// Fail on anything the directory would refuse.
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const problems = [];
let bytes = 0;
for (const f of walk(join(root, "directory"))) {
  const ext = extname(f);
  if (ext === ".png") continue;
  bytes += statSync(f).size;
  if (![".md", ".json", ""].includes(ext)) problems.push(`${f}: file type`);
  const hit = read(f).match(/\.mjs\b|scripts\/|\$SKILL_DIR|CLAUDE_PLUGIN_ROOT|\bnpx |\bnpm (i|install) |\bcurl |\bnode "/);
  if (hit) problems.push(`${f}: "${hit[0]}"`);
  for (const [, ref] of read(f).matchAll(/references\/([\w-]+\.md)/g)) if (!(ref in EDITS)) problems.push(`${f}: missing references/${ref}`);
}
if (bytes > 500 * 1024) problems.push(`${bytes} bytes of non-image files, over 500 KiB`);
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`directory/ built, ${Math.round(bytes / 1024)} KiB of text`);
