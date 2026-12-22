# ERPNext and Frappe UI adoption reference

**Purpose:** Record reusable layout, component, interaction, responsive, and icon patterns found in ERPNext/Frappe for AIMSCAMS Enterprise.

**Reference inspected:** Frappe 16.52.0 and ERPNext 16.51.1 on the isolated `nvr.local` development site. This is a design reference. It does not establish that the React system has been migrated or verified systemwide.

## Adoption boundary

- Reuse the established interaction and density patterns where they fit AIMSCAMS workflows.
- Keep AIMSCAMS branding, Mafanikio logo, product language, blue actions, and colors from `src/tokens.css`.
- Do not copy ERPNext/Frappe branding, application names, product labels, or palette into AIMSCAMS.
- Keep AIMSCAMS owner-approved rules where they are more specific. Examples include 10 rows per page by default, 32px AIMSCAMS action/control sizing, fixed non-draggable dialogs, AIMSCAMS wizard composition, and full route evidence requirements.
- Reuse `lucide-react`, already present in the React app. Do not add a second icon package or ship the Frappe SVG sprite.
- Use the ERPNext reference to improve visual consistency and interaction behavior. It does not authorize changes to financial, permission, or workflow semantics.

## Source and evidence map

Frappe source areas reviewed in the bench include:

- `frappe/public/scss/common/css_variables.scss`
- `frappe/public/scss/common/buttons.scss`
- `frappe/public/scss/common/modal.scss`
- `frappe/public/scss/common/controls.scss`
- `frappe/public/scss/common/icons.scss`
- `frappe/public/scss/element/checkbox.scss`
- `frappe/public/scss/desk/css_variables.scss`
- `frappe/public/scss/desk/variables.scss`
- `frappe/public/scss/desk/form.scss`
- `frappe/public/scss/desk/list.scss`
- `frappe/public/scss/desk/filters.scss`
- `frappe/public/scss/desk/sidebar.scss`
- `frappe/public/scss/desk/navbar.scss`
- `frappe/public/scss/desk/mobile.scss`
- `frappe/public/css/espresso/colors.css`
- `frappe/public/css/espresso/spacing.css`
- `frappe/public/css/espresso/radius.css`
- `frappe/public/css/espresso/typography.css`
- `frappe/public/css/espresso/components/` for button, menu, popover, tabs, tab buttons, tooltip, toast, badge, stepper, alerts, dividers, hover cards, skeletons, spinners, and avatars
- `frappe/public/icons/lucide/icons.svg`

Visible screens checked included the Company list, Company form, Customer list, and Customer quick-entry dialog. The visual checks included desktop and a 390px-wide viewport. The Company list had 17 entries. The Customer list was empty. These observations establish reference behavior only.

## Global visual and sizing language

### Typography

Frappe v16 loads the variable Inter face and defines a system fallback stack beginning with `InterVariable`, `Inter`, Apple system fonts, `Segoe UI`, and `Roboto`. Its base text size is 14px. The shared size scale is 11, 12, 13, 14, 16, 18, 20, 24, 26, 28, 32, 40, 44, 48, 52, 56, and 64px. Its primary weights are 420, 500, 600, 700, and 800.

AIMSCAMS should load the variable Inter font, use that stack and size scale, and map existing utility classes to those sizes. The installed Fontsource face is named `Inter Variable`, so it must precede `InterVariable` in the AIMSCAMS fallback stack. Keep product-specific colors and interaction rules unchanged. Where a route has an explicit legacy font size, migrate it to the nearest approved scale value and check the affected screen at desktop and mobile sizes.

| Element | Frappe/ERPNext reference | AIMSCAMS adoption |
|---|---|---|
| Main navbar | 48px high | Keep AIMSCAMS `--appbar-height: 48px`; preserve current brand and profile menu. |
| Font family | Inter variable with system fallbacks | Use the Frappe v16 stack, beginning with `InterVariable`, `Inter`, system UI and `Segoe UI`, then `Roboto` fallbacks. |
| Type scale | 11–64px stepped through 12, 13, 14, 16, 18, 20, 24, 26, 28, 32, 40, 44, 48, 52, and 56px | Define tokens and Tailwind sizes from this scale, then migrate explicit route-level overrides to it. |
| Font weights | 420, 500, 600, 700, 800 | Map normal, medium, semibold, bold, and extra-bold utilities to these values. |
| Page header | 48px target | Keep a single concise title, breadcrumb where useful, and aligned actions. |
| Standard input | 28px in Frappe variables and live forms | AIMSCAMS owner direction is 32px for fields and buttons. Keep 32px as the app-wide contract. |
| Standard button | 28px default; compact icon button also 28px | Keep 32px AIMSCAMS action buttons, with smaller icon controls only where the control is clearly secondary. |
| Base spacing | 4px scale | Continue using the existing 4px-based `--space-*` tokens. |
| Form label | About 14px in the source | Use the existing compact AIMSCAMS form typography and consistent label alignment. |
| Checkbox | 14px desktop, 18px mobile | Keep a clear visible state and use the existing responsive form sizing. |
| List header | 30px source target; live Company header was about 30px | Keep the AIMSCAMS 32px shared header target. |
| List data row | 30px source target; live desktop row measured about 41px due to row content and padding | Normalize AIMSCAMS shared rows to the owner-approved 32px compact target, allowing a documented taller variant where content needs it. |
| Sidebar | 224px expanded, 48px collapsed | Keep the current AIMSCAMS 200px expanded and 56px collapsed tokens unless an owner-approved layout change is made. Preserve the same simple icon/label hierarchy and collapse behavior. |
| Elevation | Mostly flat, subtle separators; no heavy default shadows | Keep surfaces restrained. Use existing AIMSCAMS floating/menu shadows only for overlays that need separation. |
| Motion | Short transitions, around 120–200ms for common controls; sidebar width transition is longer | Keep AIMSCAMS reduced-motion behavior and existing 120/180ms shared motion tokens. |

## Shell, header, sidebar, and navigation

### Header

- Use one compact horizontal header row with the logo at the leading edge and account, branch, and language controls grouped at the trailing edge.
- Keep the header fixed in the shell while main content scrolls.
- Search uses a leading magnifying-glass icon and a compact input. Search suggestions are an anchored popup with keyboard navigation.
- Profile/account control is a menu trigger with a clear name/initials and chevron. Contact details can appear in the menu header. Separate account actions with quiet dividers.
- Keep menu items at least 40px tall where text and icons need comfortable pointer targets. Use a restrained hover and focus background.
- AIMSCAMS mapping: `ShellHeader.tsx`, existing Avatar/Button/DropdownMenu primitives, `lucide-react` icons.

### Sidebar and collapse

- Expanded desktop rail uses a consistent icon column, one-line label, and optional chevron. Child navigation is indented and visually subordinate.
- Active destination must be visually clear. Parent groups reflect an active child. Group expansion is controlled by buttons with `aria-expanded`.
- Collapse hides labels while retaining accessible names and tooltips. Keep the icon set, stroke weight, size, and alignment consistent at every nesting level.
- Sidebar content scrolls independently from the pinned header/footer. Width changes are animated, while labels fade or slide without shifting the icon column.
- At narrow widths, hide the persistent rail and use an off-canvas drawer over a scrim. Closing the drawer returns focus to its trigger. Navigation closes after route selection.
- AIMSCAMS mapping: `ShellLayout.tsx`, `ShellSidebar.tsx`, `ShellHeader.tsx`, `src/dashboard-preview.css`.

## Buttons and action hierarchy

Frappe's common buttons are flat, compact controls with a small radius, no default shadow, and differentiated solid, subtle, outline, and ghost treatment. Espresso button sizes are 24, 28, 32, and 40px. Icon-only controls use the same square footprint as their chosen size. States include hover, pressed, disabled, busy, invalid, and visible keyboard focus.

AIMSCAMS should retain its approved blue primary action and consistent visible labels for page actions. Use the following hierarchy:

1. Primary action: filled AIMSCAMS blue, visible icon and label.
2. Secondary action: neutral surface with a blue border or accent.
3. Tertiary action: quiet or ghost surface for low-priority controls.
4. Destructive action: explicit text label and danger state, never color alone.

All ordinary AIMSCAMS action buttons stay 32px high. Reserve icon-only buttons for familiar actions, give them an accessible name, and use a consistent square size. Avoid adding shadows to ordinary buttons. Use hover, pressed, disabled, busy, and focus styles that preserve contrast.

**React mapping:** `src/ui/ActionButton.tsx`, `src/components/ui/button.tsx`, `src/ui/ui.css`.

## Forms and field controls

- Align labels and controls into a stable grid. Use a concise field label, required marker, and a control that has a clear border and surface.
- Use consistent control height and inline alignment across text, date, select, and search controls.
- Searchable link/selection controls show the current selection and chevron. The menu opens adjacent to the trigger, matches its width where practical, and flips above when there is insufficient room below.
- Menus scroll within a maximum height and keep the selected option visible. Pointer selection, Enter/Space, arrows, Home/End, and Escape must work. Escape closes the popup and restores focus to the trigger.
- Focus, invalid, disabled, and read-only are separate states. Errors appear near the field and are programmatically associated with it.
- Keep form sections plain and structured. Avoid decorative boxes around every field. Use dividers and section headings only when they improve scanning.
- In narrow layouts, convert two-column forms to one column without changing field order or validation behavior.
- AIMSCAMS form controls are currently specified at 32px. Frappe's default 28px is a density reference, not a reason to override the AIMSCAMS token.

**React mapping:** `PopupSelect.tsx`, `FormPopupSelect.tsx`, shared date controls, `.resource-field`, form styles in `src/ui/ui.css`.

## Checkboxes, radio groups, and switches

- Checkbox state uses a visible checked mark and a distinct unchecked outline. Selection must remain visible against hover and focus backgrounds.
- Checkbox groups use a consistent label baseline and generous enough hit area around the control.
- Disabled state is visibly muted and not interactive. Focus state remains visible in keyboard use.
- Radio controls are grouped semantically with a group label. Menu-like radio options have a clear selected marker.
- Switches communicate on/off with both position and accessible state. Use a separate disabled treatment.
- Frappe source uses approximately 14px desktop checkboxes and 18px on mobile, with a 4px corner radius. The AIMSCAMS control may use a larger hit area while maintaining compact visual alignment.

**React mapping:** `DataGrid` selection checkboxes, existing checkbox/radio components from the shared UI library, and relevant form control CSS. Audit all route-specific form fields before claiming consistency.

## Lists, tables, row actions, and pagination

- List pages keep title and primary actions in a compact page-head row.
- Search and filters sit above the list. Filter, clear, sort, and view controls remain grouped and aligned.
- Use a quiet header surface, clear column labels, subtle row separators, and restrained hover highlighting.
- Keep numeric cells consistently aligned. Status values use compact badges with semantic color and readable text.
- Row actions are grouped at the trailing edge. Use a familiar ellipsis menu instead of a collection of permanently exposed buttons.
- Wide lists scroll within the table container. Do not force page-level horizontal overflow. Keep key identification and actions reachable on small screens.
- Frappe list rows can become compact stacked mobile cards. Preserve the same information hierarchy and row actions in the card layout.
- Pagination remains attached to the list. Show range and total, page-size control, and accessible previous/next navigation. Disabled boundary controls must be clear.
- Frappe defaults include 20, 100, 500, and 2500 in the observed page-size menu. AIMSCAMS remains 10 by default, with its own approved options. Do not copy Frappe's list size defaults.
- AIMSCAMS standard rows target 32px. The Frappe live row was around 41px on the observed Company list because rendered content and padding increase the actual box beyond the 30px source token. Use separate dense and content-height variants only where measured and documented.
- Empty tables preserve headers and the pagination region, with a concise empty state. Long tables must retain correct sort, selection, and pagination semantics.

**React mapping:** `DataGrid.tsx`, `Pagination.tsx`, `FilterBar.tsx`, `PopupSelect.tsx`, route-specific list modules, and `.grid-wrap`/`.data-grid` rules in `src/ui/ui.css`.

## Filters and popovers

- Keep filters above their result list and align controls in a predictable grid. Do not mix unrelated actions into the filter row.
- Show a clear/reset action beside filters when there is room. Keep filter and sort actions available on narrow screens as compact icon buttons with accessible labels.
- Frappe's filter popup is at least about 500px on desktop and fills available width on mobile. AIMSCAMS popovers should instead size to their contents and viewport, avoiding overflow and preserving user context.
- Menus and popovers use a quiet surface, subtle edge, compact row spacing, and a visible current choice. Menu items have keyboard highlight semantics and separators between groups.
- Positioning must account for viewport edges and modal top layers. In dialogs, dropdowns must remain interactive above the dialog body and below the dialog header/footer boundaries.
- AIMSCAMS filters use the existing three-column desktop arrangement, then two and one columns, following `ui-direction.md`.

**React mapping:** `FilterBar.tsx`, `PopupSelect.tsx`, shared menu/popover primitives, and filter rules in `src/ui/ui.css`.

## Dialogs, quick entry, and confirmation popups

- Frappe dialogs use a centered surface with a header, scrollable body, and sticky footer. The quick-entry dialog observed was about 574px wide with a compact header and 28px controls.
- Keep the dialog within the viewport. The body scrolls independently while actions remain visible. On small screens the dialog fills the available width with compact outer padding.
- Dialog open/close should be short and subtle and honor reduced-motion preferences.
- Use an accessible dialog name, move focus into the dialog, keep Tab inside, restore focus on close, and support Escape when the action is safe to cancel.
- Destructive or in-progress actions can disallow Escape/backdrop dismissal. Busy state communicates progress and avoids accidental duplicate action.
- AIMSCAMS direction governs appearance: blue branded wizard/form header, fixed non-draggable dialog, AIMSCAMS copyright and actions in the footer, and existing approved width tokens. Frappe's neutral dialogs are the structural reference only.
- Do not use a popup for a workflow that needs its own route, history, or substantially more screen space.

**React mapping:** `DialogShell.tsx`, `Modal.tsx`, `DialogHeader`, `DialogBody`, `DialogFooter`, and native dialog styles in `src/ui/ui.css`.

## Tabs, menus, badges, toasts, and status

- Use underline tabs for navigation among related views. Active tab uses a restrained 2px underline, and the tab row can scroll horizontally on mobile.
- Use segmented/filled tabs only for mutually exclusive local views, not as a replacement for route navigation.
- Menus expose roles and states, have keyboard navigation and clear group separators, and avoid relying on raw hover alone to show selection.
- Badges are compact and text-bearing. Use the same semantic palette for the same status throughout AIMSCAMS.
- Toasts appear in a consistent viewport region, have a concise message, and remain dismissible where appropriate. Important errors also need an inline or persistent recovery path.
- Skeleton and spinner states use shared dimensions and do not shift content excessively. Loading states must include accessible status announcements where required.

**React mapping:** `PageTabs.tsx`, `src/components/ui/dropdown-menu.tsx`, badge/toast components, and page-level loading/state components.

## Icons

Frappe ships Lucide icons as an SVG sprite. AIMSCAMS already has `lucide-react`, so map icon intent to its named exports and keep a single 16px baseline for shell and standard controls. Use 14–16px for compact chevrons/actions and 18–20px for prominent page actions. Keep stroke width consistent around 1.8–2.0.

| Intent | Lucide React icon candidates |
|---|---|
| Home/dashboard | `House`, `LayoutDashboard` |
| Search | `Search` |
| Filter | `ListFilter`, `Filter` |
| Create/add | `Plus`, `UserPlus` |
| Expand/collapse | `ChevronDown`, `ChevronUp`, `ChevronLeft`, `ChevronRight`, `PanelLeft` |
| More actions | `Ellipsis`, `EllipsisVertical` |
| Close | `X` |
| Refresh/retry | `RefreshCw`, `RotateCcw` |
| Date | `CalendarDays` |
| Confirm/selected | `Check`, `CircleCheck` |
| Warning/error | `TriangleAlert`, `CircleAlert` |
| Institution/branch/company | `Building2`, `Landmark` |
| User/profile | `UserRound`, `UsersRound` |
| Settings | `Settings` |
| Transactions/cash | `ArrowLeftRight`, `Banknote`, `WalletCards` |
| Accounting | `FileText`, `BookOpen`, `ChartNoAxesCombined` |
| Import/export | `Upload`, `Download`, `FileUp`, `FileDown` |
| Message/campaign | `Mail`, `MessageCircle`, `Megaphone` |

Use icon-only buttons only for common actions. Each must have `aria-label` and a tooltip where discovery matters. Avoid emojis, mixed icon libraries, filled icons next to outline icons, and per-module changes in size or stroke weight.

## Responsive behavior

| View | Expected treatment |
|---|---|
| Desktop | Persistent expanded sidebar, horizontal page header, aligned actions, multi-column filters and forms, table with internal overflow when needed. |
| Tablet | Sidebar can collapse to icons; filter/form columns reduce; table remains internally scrollable; menus reposition within viewport. |
| Mobile | Sidebar becomes an off-canvas drawer; form fields stack; tabs scroll; filters remain accessible; lists use compact cards or an intentional scroll container; dialogs use nearly full width; pagination remains operable without page overflow. |

The inspected Company form displayed a single-column layout on a 390px viewport, while the shell rails were hidden and the title/save controls remained usable. The Customer list compressed actions and filters and used mobile-friendly list presentation. The document body did not gain horizontal overflow at that viewport. Re-check each AIMSCAMS route at its required breakpoints before passing a route.

## Accessibility and interaction contract

- Use semantic buttons, links, labels, table headers, dialog roles, and navigation landmarks.
- Maintain visible keyboard focus, logical tab order, accessible names for icon-only controls, and selected/expanded/disabled state attributes.
- Support Arrow keys, Home/End, Enter/Space, and Escape for custom popups as appropriate.
- Preserve focus when opening and closing menus and dialogs.
- Honor `prefers-reduced-motion`.
- Keep contrast sufficient in normal, hover, focus, selected, error, disabled, and status states.
- Do not communicate status by color alone.
- A visual reference does not establish workflow correctness, authorization, or backend behavior.

## Existing AIMSCAMS implementation map and follow-up

| Area | Current shared implementation | Follow-up when adopting the reference |
|---|---|---|
| Tokens | `src/tokens.css` | Retain AIMSCAMS palette and 32px control contract. Resolve per-component overrides only after checking route usage. |
| Shell | `ShellLayout.tsx`, `ShellHeader.tsx`, `ShellSidebar.tsx`, `src/dashboard-preview.css` | Compare desktop/tablet/mobile collapse, active navigation, keyboard focus, and overlay behavior. |
| Buttons | `ActionButton.tsx`, shared button primitive | Normalize variant, icon spacing, disabled/busy, focus, and 32px height across call sites. |
| Forms/selects | Shared field styles, `PopupSelect.tsx`, date controls | Audit route-specific native inputs/selects and align them to shared controls without changing validation. |
| Filters | `FilterBar.tsx`, route-specific filter bars | Inventory one-off bars and migrate them to consistent spacing and responsive columns. |
| Tables | `DataGrid.tsx`, route-specific report/list tables | Inventory every route family, preserving hierarchy and report-specific semantics. Normalize row/header sizes and responsive behavior. |
| Pagination | `Pagination.tsx` | Keep 10 default and verify count, page changes, empty state, and page-size menu on every applicable route. |
| Dialogs | `DialogShell.tsx`, `Modal.tsx`, native dialogs | Inventory all native and custom dialogs and migrate only where the workflow is preserved. |
| Tabs/menus | `PageTabs.tsx`, shared DropdownMenu | Check keyboard patterns and responsive overflow across modules. |
| Icons | `lucide-react` | Consolidate duplicate/alternate icons and record any deliberate domain-specific exceptions. |

## Work status and gate

- Reference style and source map: documented here.
- Existing shared React components: inventoried at a high level, not fully audited route by route.
- Component-by-component migration across all modules/routes: not yet completed.
- Systemwide visual, interaction, accessibility, and responsive acceptance: not established by this document.
- Current Phase 1 or any other phase: do not change status based on this reference alone. Follow `AGENTS.md` and record current route evidence separately.

