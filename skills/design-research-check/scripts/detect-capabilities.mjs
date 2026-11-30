#!/usr/bin/env node
// Usage: node detect-capabilities.mjs [--declared caps.json]
// Probes what a script CAN see (node, git, playwright) and merges the capabilities the agent
// declares for host tools it can see (browser, vision, imageGen, render, userImages).
// Prints JSON: { probed, declared, evidence_ceiling, preview_path, unavailable[] }.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { evidenceCeiling, pickPreviewPath, unavailableList } from "./lib/capabilities.mjs";
import { findBrowser } from "./lib/engines.mjs";

function has(cmd, args = ["--version"]) {
  try {
    execFileSync(cmd, args, { stdio: "ignore", timeout: 10000, windowsHide: true });
    return true;
  } catch {
    return false;
  }
}

async function hasPlaywright() {
  try {
    createRequire(join(process.cwd(), "package.json")).resolve("playwright");
    return true;
  } catch {}
  try {
    await import("playwright");
    return true;
  } catch {
    return false;
  }
}

const systemBrowser = () => findBrowser() ?? null;

const args = process.argv.slice(2);
const i = args.indexOf("--declared");
const declared = i >= 0 ? JSON.parse(readFileSync(args[i + 1], "utf8")) : {};

const probed = { node: process.version, git: has("git"), playwright: await hasPlaywright(), system_browser: systemBrowser(), websocket: typeof WebSocket !== "undefined", fetch: typeof fetch === "function" };
// The engine ladder the page scripts will walk (lib/engines.mjs): Playwright, the browser over DevTools (needs
// Node 22+ WebSocket), its headless command line, then a static read of the HTML and CSS that always works.
probed.engines = [probed.playwright && "playwright", probed.system_browser && probed.websocket && "cdp", probed.system_browser && "cli", "static"].filter(Boolean);
// Playwright or a system Chrome/Edge is a render path (scripts/screenshot.mjs) even if the host has no screenshot tool.
// Node's fetch is an image-capture path (scripts/save-image.mjs) when the machine has network access.
const caps = {
  ...declared,
  render: declared.render ?? (probed.playwright || Boolean(probed.system_browser)),
  imageCapture: declared.imageCapture ?? probed.fetch,
};

console.log(
  JSON.stringify(
    {
      probed,
      declared,
      evidence_ceiling: evidenceCeiling(caps),
      preview_path: pickPreviewPath(caps),
      unavailable: unavailableList(caps),
    },
    null,
    2,
  ),
);
