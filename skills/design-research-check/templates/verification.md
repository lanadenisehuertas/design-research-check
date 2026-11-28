# Verification

Evidence ceiling: {{ceiling}}. Wording below must not exceed it (`check-claims.mjs` enforces this).

## Routes and viewports (same as baseline plus intermediate widths)
## Criteria
| Criterion | Result (pass/partial/fail/not tested) | Evidence |
|---|---|---|
| Matches selected direction and brief | | |
| Hierarchy, type, spacing, imagery | | |
| Overflow, clipping, wrapping, contrast, cropping (cite `final/<route>.audit.json`) | | |
| Accessibility: labels, alt text, zoom, focus visible, touch targets 44px, reduced motion (cite `final/<route>.audit.json`) | | |
| Critical audit findings fixed, or waived in `waivers.json` with a reason | | |
| Copy uses the fact sheet; rival-name test passed | | |
| Design system: tokens match the code (cite `final/system.json`), pointer written to CLAUDE.md / AGENTS.md | | |
| Navigation and key user tasks | | |
| Keyboard access and focus | | |
| Console errors, broken assets, regressions | | |
| Copy-guard (no copied assets, marks or layouts) | | |
| Baseline generic defaults replaced (list P#) | | |
| Named reference elements visible in the result | | |
| Key task works (e.g. form submit, links, analytics) | | |
| Unrelated user edits intact | | |
| Project checks (build, lint, tests) | | |

A passing build does not prove visual quality. A self-assigned score is not usability validation.

## Correction cycles (max two)
## Unresolved issues and what would resolve them
