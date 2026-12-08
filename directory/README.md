# Design Research Check

Fixes the AI-made look. Instead of restyling from memory, Claude studies real design work first, says what it is
taking from each reference, shows two or three directions, builds the one you pick and checks the result.

This is the guidance edition: a skill made of Markdown and one list of sources, with no scripts and no hooks. It uses
whatever browser, search and screenshot tools your Claude session already has. The full edition in the
[source repository](https://github.com/lanadenisehuertas/design-research-check) adds automated capture, audits and
match scoring.

## What to ask

- "Make this page look premium."
- "This feels AI-made. Fix it."
- "Show me directions for this landing page, don't change anything yet."
- "Match this reference." (with a link or screenshot)
- "Check this page for AI-look and accessibility problems."

## What is inside

- A style atlas of 60 genres: what each one is really about, its type, grid, colour and the costume to avoid.
- More than 100 reference sources by theme.
- Component and motion libraries with their licences, and named web effects.
- Anti-slop rules, a critique rubric, art-direction cards and finishing checks.

## Privacy

The plugin has no server, no account, no telemetry and no analytics. Its author receives and keeps no data.

During research the skill asks Claude to use your session's own search and browser tools, so search words and page
visits reach those services: your search provider, Pinterest, Behance, Dribbble, Cosmos, the sources listed in
`data/sources.json` and the live sites it studies. Their own privacy policies apply. The skill tells Claude to keep
client names, private files and unreleased copy out of searches unless you allow it.

Research notes, which can include the public credit names of designers whose work was studied, are saved in your own
project folder and nowhere else.

MIT licence.
