# Implement (phase 8, `redesign` only)

Never run this phase in `research` or `review` mode, or without authorization.

- Apply the selected spec to the existing stack, routes, components and content. Reuse and improve the project's design system and tokens.
- Make structural changes when the mismatch is structural. An accent-color change is not a redesign when the problem is typography, hierarchy, composition or UX.
- Preserve working business logic, forms, integrations, analytics and navigation. Avoid unrelated rewrites and unnecessary dependencies. Do not touch unrelated user edits.
- Need a component the project lacks (data table, dock, toast stack, tab transition, bento grid)? Check the libraries in `references/component-sources.md` first. Free or MIT items only, unless the user says they own a paid licence. Restyle to the project's tokens, keep one signature effect per page at most, and record the source URL and licence in `decision-map.md`.
- Use the user's assets, original work, or assets with reuse rights. Mark unresolved placeholders visibly in code and in the final response.
- Build responsive layouts, semantic structure, keyboard interaction, visible focus, readable contrast, sensible touch targets and reduced-motion behavior.
- Handle hover, focus, active, disabled, loading, empty, error and success states where they apply.
- Use realistic content lengths. Do not hide real content to look cleaner. Do not invent testimonials, customers, metrics or product claims.
- Write `decision-map.md`: important components and visual decisions, each linked to a spec ID (`D<n>`) and reference IDs. It is review documentation, not production UI.
- Run the project's own checks (build, lint, type check, tests) as you go.
