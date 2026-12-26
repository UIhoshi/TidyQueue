# TidyQueue Design System — Precision Studio v2

## 5-Layer UI Experience Blueprint (`@ui_blueprint`)

1. **Visual World & Art Direction**: **Operate** surface mode in a **Precision Studio** world (Linear × Raycast craft) — crisp alabaster and obsidian surfaces, `1px` architectural hairlines, rational cobalt-blue focus/selection cues, and unmistakable crimson destructive boundaries.
2. **Viewport Storyboard & Pacing**:
   - **Popup (`312px`)**: Brand header + `LOCAL ONLY` pill -> Provider connection status card -> Supported platforms strip -> Primary launch CTA + contextual `Reload tab` recovery button.
   - **Control Center (`.qd-shell`)**: Header with provider badge, `N total` badge, `Rescan` action, and Close -> Non-crowded adaptive toolbar (`Visual | List`, `1–4` density, flex search with clear, compact `Theme` & conditional `Age` selects) -> Scannable 2-line sidebar-load banner -> Utility bar (`Select visible`, `Invert`, `Clear`, `X hidden selected` chip, shortcut hint) -> Precision Grid / List -> Pinned bottom Selection Dock (`N selected / M total` + `Review deletion →`).
3. **Materiality, Backdrop & Asset Plan**: Alabaster (`#F8FAFC`/`#FFFFFF`) in Light, Obsidian (`#0F1115`/`#161920`) in Dark, Midnight Indigo (`#11101C`/`#181628`, `violet` key). Crisp 1.5px stroke inline SVGs; zero external fonts or remote assets.
4. **Motion Medium & Single Focal Moment**: Living UI tactile micro-feedback (`linear()` spring feel, smooth panel open/close, sliding active indicator, count pulse, `:active scale(0.98)`), anchored by **1 signature continuity moment**: the persistent Review → Live Deletion modal morph, collapsing the review summary into a live SVG progress ring + `100% / 75% / 50%` WAAPI upward-advancing queue.
5. **Interactive States & Resilience Map**: Full coverage for `default | loading | empty | error | disabled | hover/press | selected | <=760px | prefers-reduced-motion`, with partial DOM updates preserving scroll position, search focus, and zero CLS; FAB position clamped on `window.resize`.

---

## Color Tokens (WCAG AA >= 4.5:1 Verified)

### Light Theme — Precision Alabaster
| Token / Role | Hex | Usage |
|---|---|---|
| Canvas | `#F8FAFC` | Main `.qd-shell` & popup background |
| Elevated Surface | `#FFFFFF` | `.qd-card`, `.qd-modal`, inputs/selects |
| Control Inset | `#F1F5F9` | Segmented track, secondary button, density track |
| Hairline Border | `#E2E8F0` | Card, header/footer dividers, subtle frames |
| Strong Border | `#CBD5E1` | Input/select borders, secondary button borders |
| Ink Primary | `#0F172A` | Titles, card headings, primary body |
| Ink Secondary | `#475569` | Meta labels, counts, secondary button text |
| Ink Muted | `#526074` | Shortcut hint, eyebrow sub-copy, queue percent |
| Primary Accent (Cobalt) | `#1D4ED8` | Active segment, primary CTA, progress ring/bar (hover `#1E40AF`, `#FFFFFF` text 6.7:1) |
| Selected Surface | `#EFF6FF` | Selected card fill with `#2563EB` border + 3px left accent rail |
| Danger Outline | `#B91C1C` / `#F87171` / `#FEF2F2` | Outline stop/danger action |
| Danger Solid | `#B91C1C` + `#FFFFFF` | Solid destructive confirm CTA (hover `#991B1B`) |
| Sidebar Warning Notice | bg `#FFFBEB`, border `#F59E0B`, rail `#D97706` | Title `#78350F`, body `#92400E` |
| Modal Info Notice | bg `#EFF6FF`, border `#BFDBFE`, text `#1E3A8A` | Review & pacing notice |
| Error Callout | bg `#FEF2F2`, border `#FCA5A5`, text `#991B1B` | Adapter failure notice |
| Queue Sequence Badge | bg `#E2E8F0`, text `#0F172A` | Numbered `ol li b` circles |
| Disabled Primary / Secondary | `#E2E8F0`/`#475569` & `#F1F5F9`/`#475569` | Disabled CTAs |

### Dark Theme — Precision Obsidian
| Token / Role | Hex | Usage |
|---|---|---|
| Canvas / Elevated / Inset | `#0F1115` / `#161920` / `#1E222B` | Surfaces |
| Hairline / Strong Border | `#272C37` / `#363D4D` | Borders and dividers |
| Ink Primary / Secondary / Muted | `#F1F5F9` / `#B8C2D4` / `#8E99AD` | Typography hierarchy |
| Primary Accent | `#2563EB` (`#FFFFFF` text 5.17:1), hover `#1D4ED8` | Active controls & progress |
| Selected Surface | `#152038` with `#3B82F6` border, ink `#93C5FD` | Selected cards |
| Danger Outline / Solid | `#FCA5A5` / `#C81E2B` + `#FFFFFF` (hover `#DC2626`) | Destructive controls |
| Sidebar Warning Notice | bg `#251D11`, border `#92400E`, rail `#F59E0B` | Title `#FDE68A`, body `#E7D4A3` |
| Modal Info Notice | bg `#162033`, border `#283B5E`, text `#BFDBFE` | Review & pacing notice |
| Error Callout | bg `#2A1519`, border `#7F1D1D`, text `#FECACA` | Adapter failure notice |
| Queue Sequence Badge | bg `#272C37`, text `#F1F5F9` | Numbered circles |

### Midnight Indigo Theme (`violet` key)
| Token / Role | Hex | Usage |
|---|---|---|
| Canvas / Elevated / Inset | `#11101C` / `#181628` / `#211E35` | Surfaces |
| Border / Strong Border | `#2E2A4A` / `#413B66` | Hairline & control borders |
| Ink Primary / Secondary / Muted | `#F4F3FF` / `#C8C4E3` / `#9B95BF` | Typography hierarchy |
| Accent / Selected | `#5B46D9` (`#FFFFFF` text > 6.2:1), hover `#4F3CC4`, selected `#231D45` / `#818CF8`, ink `#C4B5FD` | Active controls & selection |
| Danger Outline / Solid | `#FDA4AF` / `#C81E2B` + `#FFFFFF` | Destructive controls |
| Sidebar Warning Notice | bg `#271F2E`, border `#A16207`, rail `#F59E0B` | Title `#FEF3C7`, body `#E7D9B9` |
| Modal Info Notice | bg `#1F1B3A`, border `#3E3669`, text `#DDD6FE` | Review & pacing notice |
| Error Callout | bg `#2D1622`, border `#881337`, text `#FECDD3` | Adapter failure notice |
| Queue Sequence Badge | bg `#2D284A`, text `#F4F3FF` | Numbered circles |

---

## Layout & Component Specs

- **Popup (`312px`)**:
  - Header: Diamond icon + `TIDYQUEUE` + `LOCAL ONLY` pill.
  - Connection status card: Emerald/Cobalt dot + provider name (`ChatGPT · Ready to scan`) or muted `Unsupported tab` state.
  - Supported platform pills (`ChatGPT`, `Gemini`, `Copilot`, `Perplexity`, `Kimi`, `Google`, `Gmail`).
  - Full-width primary CTA (cleanly disabled when unsupported) + contextual `Reload this tab` button if content script is unreachable.
- **Control Center (`.qd-shell`)**:
  - Header: `TIDYQUEUE · LOCAL ONLY`, `Clean Queue`, provider pill, `N total` pill, `Rescan` button (with loading spinner state), Close `×`.
  - Toolbar: `Visual | List` + `1–4` density, flex search input with clear `×` button, compact `Theme` & conditional `Age` selects (auto-disabled with tooltip/hint when no items carry date metadata).
  - Notice & Meta: Preserved 2-line sidebar-load notice; selection bar with `Select visible`, `Invert`, `Clear`, `X hidden selected` warning chip, and `Ctrl / Shift` hint.
  - Bottom Selection Dock: `N selected / M total` + `Review deletion →`.
- **Review & Live Queue Modal**:
  - **Review Mode**: Collapses the `0/N` ring block into a compact horizontal summary strip (`N selected · Nothing is deleted until you confirm`), giving the scrollable `.qd-review-list` ~2× vertical height.
  - **Live Mode**: Morphs in place to show active target card, compact SVG ring + linear bar, theme-harmonized status/error notice, 3-row `100% / 75% / 50%` WAAPI queue, plus `Skip` on failure pause and `Back to list` on stop.
