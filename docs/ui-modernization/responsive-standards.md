# Responsive standards (Phase 1 foundation)

## Breakpoints (target matrix)
- 320-479, 480-767, 768-1023, 1024-1279, 1280-1439, 1440-1919, 1920-2559, 2560+.
- Verification minimum set: 360x800, 390x844, 768x1024, 1024x768, 1366x768, 1440x900, 1920x1080, 2560x1440.

## Layout rules
- App shell: sidebar + header + main content; no page-level horizontal scroll.
- Only data tables may scroll horizontally inside their own container.
- Desktop filters in responsive grids; tablet wrap; mobile compact expandable panel/drawer.
- Forms: desktop 2-3 cols as appropriate, tablet 2, mobile 1.
- Touch targets: prefer 44px minimum on mobile.

## Component targets (initial)
- Sidebar 216-240px expanded / 56-64px collapsed (current 200/56 preserved until shell phase).
- Header 52-60px (current 48px).
- Inputs/buttons 36-40px target (current 32px preserved).
- Table rows 40-48px target (current 32px preserved).
- Card radius 8-12px, input radius 6-8px (additive tokens only; no forced change).

## Verification
- Browser checks at breakpoints + 200% zoom + orientation change.
- No clipped text/overlap/hidden actions.
