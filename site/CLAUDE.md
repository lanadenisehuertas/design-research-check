<!-- design-research-check:start -->
## Design system

This project's look is defined in `design-system.md` (written by a design-research-check run). Before any UI change:

1. Read `design-system.md`. Use its tokens and component rules. Do not add colors or font families outside its `json` tokens block.
2. If a page needs something the file does not cover, extend `design-system.md` in the same change, then use the new token.
3. Keep text contrast at 4.5:1 or more, no horizontal scroll at 390px, labels on every field and a visible focus style.
4. If the design-research-check skill is installed, run its `check-system.mjs design-system.md <source folders>` after UI changes. It lists colors and fonts that drifted from the tokens.
<!-- design-research-check:end -->
