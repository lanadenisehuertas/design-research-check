# Security policy

## Supported versions

Only the latest release on `main` (currently 1.1.1) is supported. Please update to the latest version before reporting a problem.

## Reporting a vulnerability

Please report security issues privately, not in a public issue or pull request.

Use GitHub's private vulnerability reporting: open the repository's **Security** tab and choose **Report a vulnerability**. If that option isn't available, open a public issue that only asks for a private contact, without any details of the vulnerability.

Please include what you found, how to reproduce it, and which version you tested. I'll reply as soon as I can.

## What the plugin ships

- **The skill is Markdown.** The core is `skills/design-research-check/SKILL.md` plus Markdown reference files. The `directory/` edition is Markdown only: the skill, its references and a source list, with no scripts or hooks.
- **Node.js scripts** in `skills/design-research-check/scripts/`. They need Node 20 or later and have no npm dependencies. The agent runs them to do things like capture reference images, take screenshots of pages (with Playwright or your installed Chrome/Edge), measure type and layout, audit a rendered page, and check planned search queries for private words (`scan-outbound.mjs`). They read and write files in the run folder inside your project.
- **A Claude Code hook** in `hooks/hooks.json`. It runs `skills/design-research-check/scripts/meter-hook.mjs` before the tool calls it can stop (subagents, web, browser tools and image files) and in the background after every tool call. It tracks the estimated usage of a live design run and, once the run's budget is spent, blocks costly steps such as subagents and web or image lookups. It does nothing when no run is live, can be turned off with `DRC_BUDGET=off`, and never fails a tool call on its own error.
- **Subagents** in `agents/` (`drc-scout`, `drc-designer`, `drc-checker`), which are Markdown agent definitions.

The plugin has no server, no account and no telemetry. During research, the skill uses your session's own search and browser tools, so search terms and page visits reach those outside services.
