# Design tokens (Phase 1 foundation)

Source: `src/tokens.css` (authoritative). Existing AIMSCAMS palette/Roboto preserved.

## Colors (existing, preserved)
- Primary/action: `--color-blue` #087bb5, strong `--color-blue-strong` #006da3, focus `--color-focus` #0786c7.
- Surfaces: app `--color-app-bg` #eeeeef, surface `--color-surface` #ffffff, sidebar `--color-sidebar` #e9e9ea.
- Text: `--color-text` #202a35, muted `--color-text-muted` #536170, dim `--color-text-dim` #6b7785.
- Borders: `--color-border` #c9cbd0, strong `--color-border-strong` #aeb2b8.
- Semantic: success #2e7d32, warning #a85c00, danger #b42318.

## Typography (existing, preserved)
- Font: Roboto (`--font-family`).
- Sizes: base 13px, small/micro 12px, title 16px.

## Spacing (additive scale)
- 4/8/12/16/20/24/32/40 via `--space-1..--space-10`.

## Component/layout tokens
- Controls/buttons/rows: 32px; tab 40px; appbar 48px; panel title 38px.
- Sidebar: 200px expanded / 56px collapsed.
- Additive layout targets: content padding desktop 24px/mobile 16px, page max width 1600px.
- Radius: existing `--radius` 2px preserved; additive `--radius-sm/md/lg` available for future phased adoption.

## Notes
- No color/font/route/business-logic changes in this phase.
- Future phases should replace hardcoded spacing/colors with these tokens incrementally.
