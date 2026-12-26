# Requirements Brief

## Status
- Task classification: Substantial UI redesign (Precision Studio v2) and usage-logic upgrade
- User approval: approved
- Mockup decision: requested

## Goal and users
- Goal: Redesign TidyQueue's Chrome MV3 extension UI (Toolbar Popup, In-page Shadow-DOM Control Center, Draggable FAB, and Review/Live Deletion Modal) to a modern **Precision Studio** architecture (Linear × Raycast aesthetic) across all 4 themes (`Auto`, `Light`, `Dark`, `Midnight Indigo` [`violet` key]) with Living UI micro-interactions, while implementing 5 core usage-logic improvements.
- Primary users: Desktop Chrome users reviewing and bulk-deleting their own conversations across ChatGPT, Gemini, Google Search AI threads, Gmail Gemini Recents, Copilot, Perplexity, and Kimi.

## Core flow
1. **Toolbar Popup (`src/popup/`)**: Detects active tab provider status (`Supported · Ready` vs `Unsupported` + supported platforms strip), offers a disabled-clean primary CTA on unsupported tabs, and provides a one-click `Reload Tab` recovery action when the content script needs a reload.
2. **FAB & Control Center Launch (`src/content/`)**: Draggable, edge-snapping FAB (clamped on window `resize` so it never drifts off-screen) or Popup opens the Control Center with an immediate loading state and re-entrancy lock so multi-second `prepareList()` scans (e.g., Copilot) cannot trigger duplicate concurrent scans.
3. **Header & Non-Crowded Toolbar**: Header displays provider badge, total scanned count (`N total`), in-panel `Rescan` button, and Close. Adaptive toolbar includes `Visual | List` segmented toggle + `1–4` list density, wide flex search with clear control, compact Theme select, and a conditional Age filter (auto-disabled/hidden with clear explanation when scanned items lack date metadata).
4. **Selection Utility & Safety**: Preserved prominent 2-line sidebar-load notice (provider-aware for Copilot auto-load vs manual scroll/expand providers). Selection bar adds `Invert` alongside `Select visible` and `Clear`, plus a `X hidden selected` warning chip when active search/filter hides selected items. Outside-page clicks protect non-empty selections from accidental wipeout.
5. **Review & Live Queue Modal**: Review mode collapses the `0/N` ring into a compact summary strip to give the scrollable deletion queue ~2× vertical space. Confirming morphs the persistent modal DOM in place to Live mode with compact ring + bar, active target card, theme-harmonized status/error callout, 3-row `100% / 75% / 50%` WAAPI queue, `Skip` on failure pause, `Back to list` on stop, `Delete more` on completion, and smart same-origin post-delete route sync in `QueueSafetyGuard` (preventing false `page-change` pauses when deleting the currently open conversation while still pausing on user navigation or tab switch).

## Scope and non-goals
### In scope
- `src/popup/popup.html`, `src/popup/popup.css`, `src/popup/popup.js`
- `src/content/content.js`, `src/content/queue-controller.js`, `src/content/queue-safety-guard.js`, `src/content/cleanup-session.js`
- `_locales/*/messages.json` (new UI copy keys only; `extensionName` strictly untouched)
- `DESIGN.md`, `.specify/mockups/`, unit tests (`test/`), `PROJECT_MAP.md`, `CODE_MAP.md`

### Non-goals
- No independent Options page or `chrome.storage` persistence.
- No new Chrome permissions (strictly `activeTab` only), no analytics, no remote services.
- No changes to provider adapter deletion DOM contracts unless needed for metadata.
- No translation or modification of `extensionName` (`TidyQueue: AI Chat Bulk Deleter`).
- No removal of the explicit Review confirmation gate or prominent sidebar-load guidance.

## Content, brand, and assets
- Visual direction: **Precision Studio** (Linear × Raycast) — Light Precision Alabaster (`#F8FAFC` / `#FFFFFF`), Dark Precision Obsidian (`#0F1115` / `#161920`), Midnight Indigo (`#11101C` / `#181628`, `violet` key), Cobalt Blue primary accent (`#1D4ED8` / `#2563EB`), Editorial Crimson danger (`#B91C1C` / `#C81E2B`).
- Iconography: Crisp 1.5px stroke inline SVG icons; zero external icon fonts or remote CDN assets.
- Typography: System sans-serif stack (`Inter, ui-sans-serif, system-ui, sans-serif`) with `tabular-nums` on counters, indices, and progress metrics.

## Integrations, data, and permissions
- Chrome Manifest V3 with `activeTab` permission only.
- All state (selection, anchor, density, theme, queue, FAB position) remains strictly ephemeral in memory.
- All 9 `_locales/*/messages.json` catalogs remain complete and validated.

## Responsive, accessibility, and performance constraints
- WCAG AA `>= 4.5:1` contrast verified across all 4 themes (`Auto`, `Light`, `Dark`, `Midnight Indigo`), including disabled states, warning notices, and error callouts.
- Visible `:focus-visible` outlines on all interactive controls; `user-select: none` on shell with editable search input.
- Zero horizontal overflow on narrow viewports (`<=760px`); FAB bounds clamped on `window.resize`.
- `prefers-reduced-motion` fallbacks for all panel transitions, hover/press feedback, and WAAPI queue animations.
- Partial DOM updates preserving scroll position, search focus, and zero layout shift (CLS).

## Acceptance criteria
- Popup cleanly shows Ready / Unsupported / Reload states with supported platform strip and disabled primary CTA on unsupported tabs.
- Desktop Control Center toolbar renders without crowding; Header displays provider badge, total count, and in-panel `Rescan` button.
- Age filter disables/hides gracefully with explanation when no scanned items have date metadata.
- `Invert` selection and `X hidden selected` indicator work accurately across filtered views; outside clicks do not silently discard non-empty selections.
- Opening/scanning shows loading feedback and prevents concurrent re-entrant scans.
- Queue modal supports `Skip` on failure pause, `Back to list` on stop, expanded review list height, and smart same-origin post-delete route sync without false `page-change` pauses.
- WCAG AA contrast tests, `npm test`, and `npm run package:check` pass with zero regressions.

## Existing-layout change brief
- Current screenshot path (required only for dissatisfied existing layouts): docs/images/tidyqueue-visual-selection.png
- User dissatisfaction and requested changes: User requested switching away from the older Warm Editorial / v1.1–v1.2 design to a modern **Precision Studio** architecture across both Popup and Control Center/Modal, plus fixing the 5 usability/logic gaps (conditional age filter, Invert + hidden-selected indicator, open loading + re-entrancy lock, Skip/Back-to-list queue recovery, outside-click protection + smart post-delete route sync).

## Decision log
- Decision: Option A — Optimize existing Toolbar Popup + In-page Control Center / Modal / FAB + 5 usage-logic improvements with zero extra permissions or storage.
  - Status: user-confirmed
  - Rationale: Keeps TidyQueue's strict `activeTab`-only zero-persistence privacy guarantee intact while upgrading both foreground and popup UX.
- Decision: Option B -> Option A — Switch from Warm Editorial to Precision Studio (Linear × Raycast aesthetic) across all 4 theme options.
  - Status: user-confirmed
  - Rationale: User requested transitioning to a cleaner, modern precision-tool visual architecture.
- Decision: Generate 3 project-local Gate 2 mockups in `.specify/mockups/` for user approval before production coding.
  - Status: user-confirmed
  - Rationale: Required by Gate 2 before editing `src/` or `_locales/`.
