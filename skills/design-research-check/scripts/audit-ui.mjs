#!/usr/bin/env node
// Usage: node audit-ui.mjs --url <file-or-url> [--widths 1440,768,390] [--out audit.json] [--allow-remote]
// Renders the page at each width and checks it against WCAG 2.2 AA basics and layout rules: contrast, horizontal
// overflow, alt text, form labels, control names, heading order, zoom, lang, touch targets, focus outline, reduced
// motion, tiny text. Severity: critical (fix before delivery), major (fix or justify), minor (note).
// Engines, in order (lib/engines.mjs): Playwright, the system Chrome/Edge over DevTools, its headless command line,
// then a static read of the HTML and CSS that checks what needs no render (`complete: false`, with `limits`).
// The JSON names the engine and each fallback with its reason. DRC_ENGINE=playwright|cdp|cli|static forces one.
// Only audit your own pages: the command-line engine turns off web security in a throwaway profile so it can read
// the page, so non-local addresses are refused unless --allow-remote is given. Only http, https and file URLs or
// local paths are accepted.
// screenshot.mjs runs the same audit automatically on local pages.
// Exit 0 = no critical findings, 1 = critical findings, 2 = unavailable, refused or bad usage.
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
  console.error("usage: audit-ui.mjs --url <file-or-url> [--widths 1440,768,390] [--out audit.json] [--allow-remote]");
  process.exit(2);
}
let url;
try { url = toTarget(opt("url")); } catch (e) { fail({ status: "refused", reason: e.message }); }
const widths = opt("widths") ? opt("widths").split(",").map(Number).filter((w) => w >= 200 && w <= 4000) : DEFAULT_AUDIT_WIDTHS;

if (!isLocalUrl(url) && !args.includes("--allow-remote")) {
  fail({ status: "refused", reason: `${new URL(url).hostname} is not a local address. Audit your own pages, or pass --allow-remote.` });
}

try {
  const full = await auditPage({ url, widths });
  if (opt("out")) {
    ensureDir(dirname(resolve(opt("out"))));
    writeOut(resolve(opt("out")), JSON.stringify(full, null, 2));
  }
  console.error(describeLadder(full.engine, full.fallbacks));
  const { pages, ...brief } = full;
  console.log(JSON.stringify(brief, null, 2));
  process.exit(full.passed ? 0 : 1);
} catch (e) {
  fail({ status: "unavailable", reason: String(e.message ?? e), fallbacks: e.fallbacks ?? [], next: "use the host's browser tools, install Playwright, or check by hand and mark the rows not tested" });
}
