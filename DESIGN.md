# TidyQueue Design System — Warm Editorial Utility

## 5-Layer UI Experience Blueprint (`@ui_blueprint`)

1. **Visual World & Art Direction**: **Operate** surface mode in a **Warm Editorial Utility** world — calm archival paper and ink tones that reduce cognitive strain during destructive batch review, paired with crisp editorial borders and unmistakable safety hierarchy.
2. **Viewport Storyboard & Pacing**: Compact single-row control toolbar at the top -> high-contrast 2-line sidebar-load safety notice directly above the workspace -> quiet selection meta bar -> breathable Visual grid or 1–4 density List rows -> pinned footer with live selection count and primary review CTA.
3. **Materiality, Backdrop & Asset Plan**: Warm ivory paper (`#FAF8F4`) and elevated white cards (`#FFFFFF`) in Light; warm charcoal (`#181715`) in Dark; harmonized plum-ink (`#1C1726`) in Violet Night. Crisp 1.5px stroke inline SVGs replace all Unicode symbols; zero external fonts or remote assets.
4. **Motion Medium & Single Focal Moment**: Living UI tactile micro-feedback (`:active scale(0.98)`, subtle card hover elevation, frosted `backdrop-filter: blur(8px)` modal stage) with **1 signature continuity moment**: the persistent Review -> Live Deletion modal's smooth upward 100% / 75% / 50% WAAPI queue rotation and SVG progress ring, keeping target visibility crystal-clear.
5. **Interactive States & Resilience Map**: Full coverage for `default | hover/press | selected | disabled | empty | error | <=760px compact | prefers-reduced-motion`, with partial DOM updates preserving scroll position, search focus, and zero CLS.

---

## Color Tokens (WCAG AA >= 4.5:1 Verified)

### Light Theme — Warm Ivory Paper (Signature Default)
| Token / Role | Hex | Usage |
|---|---|---|
| Canvas | `#FAF8F4` | Main `.qd-shell` background |
| Elevated Surface | `#FFFFFF` | `.qd-card`, `.qd-modal`, inputs/selects |
| Control Inset | `#F1EDE4` | Segmented track, secondary button, density track |
| Hairline Border | `#DDD6C8` | Card, header/footer dividers, subtle frames |
| Strong Border | `#C4BBAE` | Input/select borders, secondary button borders |
| Ink Primary | `#1E1D1A` | Titles, card headings, primary body |
| Ink Secondary | `#545047` | Meta labels, counts, secondary button text |
| Ink Muted | `#686258` | Shortcut hint, eyebrow sub-copy, queue percent |
| Primary Accent (Deep Pine) | `#145F57` | Active segment, primary CTA, progress ring/bar (hover `#0F4C45`, `#FFFFFF` text 7.5:1) |
| Selected Surface | `#EAF4F2` | Selected card fill with `#145F57` border + 3px left accent rail |
| Danger Outline | `#A61F34` / `#D45568` / `#FDF1F3` | Outline stop/danger action |
| Danger Solid | `#B42339` + `#FFFFFF` | Solid destructive confirm CTA |
| Sidebar Warning Notice | bg `#FDF6E7`, border `#D9A74A`, rail `#B7791F` | Title `#5C3B09`, body `#6E4B14` (2-line preserved) |
| Modal Info Notice | bg `#EEF3F2`, border `#C5D8D4`, text `#1F4A44` | Review & pacing notice |
| Error Callout | bg `#FFF1F3`, border `#F3B6C1`, text `#8D263B` | Adapter failure notice |
| Queue Sequence Badge | bg `#EDE7DC`, text `#2B2925` | Numbered `ol li b` circles |
| Disabled Primary | bg `#E5E0D6`, border `#CFC8BA`, text `#5E594F` | Disabled Review CTA |
| Disabled Secondary | bg `#EDE9E0`, border `#D4CEC2`, text `#5E594F` | Disabled secondary action |

### Dark Theme — Warm Charcoal Ink
| Token / Role | Hex | Usage |
|---|---|---|
| Canvas | `#181715` | Main `.qd-shell` background |
| Elevated Surface | `#22201D` | `.qd-card`, `.qd-modal` |
| Control Inset | `#2A2824` | Segmented track, inputs, secondary buttons |
| Hairline / Strong Border | `#383530` / `#4E4A43` | Borders and dividers |
| Ink Primary / Secondary / Muted | `#F4F0E8` / `#C2BCB1` / `#A39C90` | Typography hierarchy |
| Primary Accent | `#1A786D` (`#FFFFFF` text 5.3:1), ring/bar `#2C9B8E` | Active controls & progress |
| Selected Surface | `#1C2F2C` with `#3BB0A2` border | Selected cards |
| Danger Outline / Solid | `#F08A98` border `#D45568` / `#C22D44` + `#FFFFFF` | Destructive controls |
| Sidebar Warning Notice | bg `#2B2316`, border `#9E7328`, rail `#E0A63E` | Title `#FBE6BE`, body `#E3CCA0` |
| Modal Info Notice | bg `#202C2A`, text `#CDE3DF` | Review & pacing notice |

### Violet Night Theme — Warm Plum-Ink Night
| Token / Role | Hex | Usage |
|---|---|---|
| Canvas / Elevated / Inset | `#1C1726` / `#261F34` / `#302742` | Surfaces |
| Border | `#493B63` | Hairline & control borders |
| Ink Primary / Secondary / Muted | `#F5F1FA` / `#D2C8E4` / `#B5A8CE` | Typography hierarchy |
| Accent / Selected | `#634BC0` (`#FFFFFF` text > 6.2:1), selected `#342852` / `#A692F2` | Active controls & selection |
| Sidebar Warning Notice | bg `#2E2438`, border `#B38B4D`, rail `#E5B45B` | Title `#FCEACD`, body `#E2D3C0` |

---

## Typography, Layout & Living UI Rules

- **Font Stack**: `Inter, ui-sans-serif, system-ui, sans-serif`; `font-variant-numeric: tabular-nums` on selection counts, queue progress, and card indices.
- **Single-Row Desktop Toolbar**: `display: flex; align-items: center; gap: 10px; flex-wrap: nowrap` on desktop (`>=900px`), with `flex: 1 1 180px` on `.qd-search` and `width: auto` on `select` controls so Theme and Age dropdowns never stretch to 100% width. Wraps gracefully below `900px`.
- **Editorial Conversation Cards**:
  - Visual mode: removes duplicate title `<p>` and generic grey `.qd-orb`. Displays crisp 2-line `-webkit-line-clamp: 2` title + subtle metadata row (`#01 · Today` / `#02 · 3d ago` or `#02` when age is unknown) + top-right custom checkbox.
  - List mode: 1–4 columns, single-line `text-overflow: ellipsis` title, compact index & checkbox.
- **Review & Live Deletion Modal**:
  - Persistent single DOM tree (`ensureQueueModal()`) with frosted backdrop (`backdrop-filter: blur(8px)`).
  - Prominent **Current Target** slot + **UP NEXT** 3-row queue (`100% / 75% / 50%` opacity, `44px` fixed row height, WAAPI upward rotation) so users always know exactly which conversation is being deleted next and can pause/stop immediately.
- **Living UI & Accessibility**:
  - Partial DOM updates for selection/filter/search state so hover/press transitions and scroll/focus are never interrupted.
  - Full `@media (prefers-reduced-motion: reduce)` fallback disabling positional animations and transitions.
