#!/usr/bin/env node
// Usage: node check-type.mjs --url <file-or-url> [--widths 1440,768,390] [--out type.json] [--allow-remote]
// The typesetter's pass. Renders the page at each width and measures, from the rendered lines: characters per line,
// widows on headings and runts on paragraphs, the rag, body and display leading, scale contrast between h1, h2, h3
// and body, tracking on small capitals, tabular figures in tables and stats, straight quotes, double hyphens, "x" for
// the multiplication sign, three full stops for an ellipsis, and how many families the running text uses.
// It reports craft, not access: there are no critical findings. Fix each major finding or justify it in
// verification.md; minor findings are notes. Rules and the CSS that fixes each: references/craft.md.
// Same engine ladder as audit-ui.mjs, without the static read (line boxes need a render).
// Exit 0 = no major findings, 1 = major findings, 2 = unavailable, refused or bad usage.
import { dirname, resolve } from "node:path";
import { auditPage, isLocalUrl, DEFAULT_AUDIT_WIDTHS } from "./lib/audit.mjs";
import { describeLadder } from "./lib/engines.mjs";
import { installGuard } from "./lib/cleanup.mjs";
import { toTarget, ensureDir, writeOut } from "./lib/safety.mjs";

const fail = (o) => { console.log(JSON.stringify(o)); process.exit(2); };
installGuard({ code: 2, onError: (reason) => console.log(JSON.stringify({ status: "unavailable", reason })) });
const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : d;
};
if (!opt("url")) {
  console.error("usage: check-type.mjs --url <file-or-url> [--widths 1440,768,390] [--out type.json] [--allow-remote]");
  process.exit(2);
}
let url;
try { url = toTarget(opt("url")); } catch (e) { fail({ status: "refused", reason: e.message }); }
const widths = opt("widths") ? opt("widths").split(",").map(Number).filter((w) => w >= 200 && w <= 4000) : DEFAULT_AUDIT_WIDTHS;
if (!isLocalUrl(url) && !args.includes("--allow-remote")) {
  fail({ status: "refused", reason: `${new URL(url).hostname} is not a local address. Check your own pages, or pass --allow-remote.` });
}

let full;
try {
  full = await auditPage({ url, widths, browserFile: "type-browser.js", fn: "drcType", allowStatic: false });
} catch (e) {
  fail({ status: "unavailable", reason: e.message, fallbacks: e.fallbacks });
}
const out = { ...full, passed: full.counts.major === 0, stats: Object.fromEntries(full.pages.map((p) => [p.width, p.stats])) };
delete out.pages;
if (opt("out")) {
  const file = resolve(opt("out"));
  ensureDir(dirname(file));
  writeOut(file, JSON.stringify(out, null, 2) + "\n");
}
console.error(describeLadder(full.engine, full.fallbacks));
for (const f of out.summary) console.error(`${f.severity.padEnd(5)} ${f.id.padEnd(22)} ${f.selector || ""}  ${f.message}`);
for (const [w, s] of Object.entries(out.stats)) console.error(`${w}px: body ${s.body}px, h1 ${Math.round(s.h1 || 0)}px (${s.scale ?? "-"}x), families: ${(s.families || []).join(", ")}`);
console.log(JSON.stringify({ status: "ok", engine: out.engine, passed: out.passed, counts: out.counts, out: opt("out") || null }));
process.exit(out.passed ? 0 : 1);
