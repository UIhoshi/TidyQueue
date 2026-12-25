# Requirements Brief

## Status
- Task classification: Substantial UI redesign and Living UI upgrade
- User approval: approved
- Mockup decision: requested

## Goal and users
- Goal: Redesign TidyQueue's Chrome MV3 extension UI (injected Shadow-DOM control center, review/live deletion modal, floating launcher FAB, and browser action popup) into a cohesive **Warm Editorial Utility** visual system with Living UI micro-interactions, fixing P0/P1 layout and contrast defects while keeping target visibility and destructive-deletion safety paramount.
- Primary users: Desktop Chrome users reviewing and bulk-deleting their own conversations across ChatGPT, Gemini, Copilot, Perplexity, and Kimi.

## Core flow
1. Launch via draggable floating FAB or browser popup (which adapts to system light/dark mode and shows active-tab provider status).
2. Filter and browse conversations using a single-row adaptive toolbar (`Visual | List` segmented control, `1–4` list density, search input, compact `Theme` and `Age` selects, selected count + shortcut hint).
3. Read the preserved prominent 2-line sidebar-load notice directly above the results so lazy-loaded conversations are never overlooked.
4. Select conversations on clean Warm Editorial cards (no duplicate title subtitle, no meaningless grey orb; crisp 2-line titles, subtle index/age metadata, unmistakable selected states, Shift-range and Ctrl/Meta support, partial DOM updates without flicker).
5. Open the persistent Review -> Live Deletion modal where the active target and upcoming 1–3 queue items (100% / 75% / 50% opacity upward advance) remain immediately legible so the user always knows which conversation will be deleted next and can remove, pause, or stop at any time.

## Scope and non-goals
### In scope
- `src/content/content.js`: CSS token system, Warm Editorial Light & Dark + harmonized Violet Night themes, single-row toolbar, refined cards, crisp inline SVG icons, preserved 2-line sidebar-load notice, glass-backed review/live modal, Living UI transitions & partial DOM updates, and FAB polish.
- `src/popup/popup.html`, `src/popup/popup.css`, `src/popup/popup.js`: adaptive light/dark styling + active-tab provider status indicator.
- `DESIGN.md`, `.specify/mockups/`, unit test updates (`test/theme-styles.test.js`, etc.), `PROJECT_MAP.md`, and `CODE_MAP.md`.

### Non-goals
- No changes to provider adapter deletion logic (`conversation-adapter.js`, `gemini-adapter.js`, `copilot-adapter.js`, `perplexity-adapter.js`, `kimi-adapter.js`).
- No new Chrome permissions, `chrome.storage` persistence, analytics, or remote services.
- No changes to `extensionName` (must remain strictly `TidyQueue: AI Chat Bulk Deleter` across all 9 locales).
- No removal or collapsing of the 2-line sidebar-load notice or explicit review confirmation gate.

## Content, brand, and assets
- Visual direction: Warm Editorial Utility — warm ivory paper (`#FAF8F4`) in Light, warm charcoal ink (`#181715`) in Dark, deep pine primary accent (`#145F57`), editorial crimson danger (`#B42339` / `#A61F34`), and harmonized warm plum-ink Violet Night (`#1C1726`).
- Iconography: inline 1.5px stroke SVG icons replacing all Unicode symbols (`▦`, `☷`, `⚠`, `◇`, `⌃`, `×`).
- Typography: existing system sans-serif stack (`Inter, ui-sans-serif, system-ui, sans-serif`) with `tabular-nums` on counters and indices; zero external font or CDN assets.

## Integrations, data, and permissions
- Existing local-only Chrome MV3 `activeTab` extension behavior remains unchanged.
- All selection, density, theme, and queue state stays in memory only.
- All 9 `_locales/*/messages.json` catalogs remain intact and supported.

## Responsive, accessibility, and performance constraints
- WCAG AA >= 4.5:1 contrast for body and interactive text across all 4 themes (`Auto`, `Dark`, `Light`, `Violet Night`).
- Visible `:focus-visible` outlines on all interactive controls; `user-select: none` on shell while preserving selectable search input.
- `prefers-reduced-motion` fallbacks for all transitions and WAAPI queue animations.
- Fixed modal grid height with zero layout shift; responsive narrow-viewport (`<=760px`) wrapping support.

## Acceptance criteria
- Desktop toolbar renders cleanly on a single row without 100%-width stacked selects.
- Light, Dark, Auto, and Violet Night themes are internally coherent with zero leftover dark blocks in Light mode and verified WCAG AA >= 4.5:1 contrast.
- Visual cards eliminate duplicate title text and generic grey orbs while keeping strict 2-line clamping in Visual view and 1-line ellipsis in List view.
- The 2-line sidebar-load notice and Review/Live deletion target visibility remain prominent and unmistakable for preventing accidental deletions.
- `npm test` and `npm run package:check` pass with zero regressions.

## Existing-layout change brief
- Current screenshot path (required only for dissatisfied existing layouts): docs/images/tidyqueue-visual-selection.png
- User dissatisfaction and requested changes: Also referencing `docs/images/tidyqueue-list-view.png`, `docs/images/tidyqueue-review.png`, and `docs/images/tidyqueue-launcher.png`. Fix 4-row toolbar collapse (`select { width: 100% }`), Light-theme dark badge/notice/number remnants, duplicate card titles & grey placeholder orbs, Unicode icons, and hardcoded-dark popup while upgrading to Warm Editorial Utility aesthetic and Living UI feel—strictly preserving the prominent 2-line sidebar-load notice and clear upcoming-deletion target visibility so users can stop or avoid accidental deletions.

## Decision log
- Decision: Option 1 — Full Warm Editorial + Living UI upgrade with Gate 2 mockup approval.
  - Status: user-confirmed
  - Rationale: User selected Option 1 after reviewing the P0/P1 UI audit.
- Decision: Visual Direction C — Warm Editorial Utility.
  - Status: user-confirmed
  - Rationale: User selected Direction C for calm, legible paper-inspired surfaces with deep pine & editorial crimson clarity.
- Decision: Keep existing 2-line sidebar-load notice and high-clarity deletion target visibility.
  - Status: user-confirmed
  - Rationale: User emphasized that users must always clearly see what is about to be deleted next so they can stop or prevent accidental deletions.
- Decision: Retain all 4 theme options (`Auto`, `Dark`, `Light`, `Violet Night`) and keep `extensionName` strictly English.
  - Status: user-confirmed
  - Rationale: Preserves existing user preferences and local project rules.
- Decision: Generate project-local visual mockups in `.specify/mockups/` for Gate 2 approval.
  - Status: user-confirmed
  - Rationale: Required by Gate 2 before editing production UI code.
