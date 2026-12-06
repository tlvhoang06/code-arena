---
name: ux-math-ergonomics
description: Project-agnostic quantitative UX and visual ergonomics rules (Fitts, Hick-Hyman, 4/8pt Proximity, Concentric Radius, Typographic Measure, WCAG Contrast, 60-30-10 Color Budget, Doherty Threshold). Use when designing, reviewing, or refactoring web layouts, interactive controls, and design systems.
---

# UX Math & Quantitative Visual Ergonomics (Portable)

Evidence-based HCI and design-system mathematics for replacing vague visual intuition with checkable numbers. Portable across React, Vue, Svelte, or vanilla HTML/CSS projects.

## 1. Fitts's Law (Target Size & Distance)
> Basis: Paul Fitts (1954), Apple HIG, Material Design. $T = a + b \log_2(1 + D / W)$.

- **Minimum interactive target:** `>= 36px` height on desktop (`>= 44px` on touch/mobile), with `>= 8px` gap between adjacent clickable targets to prevent misclicks.
- **Primary vs. Destructive separation:** Place the highest-frequency primary CTA closest to the user's active focus zone with larger width $W$. Keep destructive actions (`Delete`, `Forfeit`, `Reset`) physically separated, lower visual weight, or gated behind confirmation / hold-to-confirm (`>= 1200ms`).

## 2. Hick-Hyman Law (Decision Load)
> Basis: Hick (1952), Hyman (1953), *Laws of UX*. $T = b \log_2(n + 1)$.

- **One Primary CTA per viewport region:** Never render 3+ competing primary-colored buttons in the same section.
- **Control density caps:**
  - Top navigation bar: `<= 7` top-level links.
  - Filter toolbars: `<= 4` visible primary filters (collapse advanced filters into a popover/drawer).
  - Card/row badges: `<= 2–3` badges per item.
  - Critical user flows: `<= 3` clicks from landing to core action.

## 3. Spatial Math: 4/8pt Grid & Law of Proximity
> Basis: Gestalt Psychology (Wertheimer), *Refactoring UI*, Material Design.

- **Grid unit:** Keep padding, margin, and gap values on the `4px` base grid (`4, 8, 12, 16, 20, 24, 32, 48px`).
- **Proximity Ratio (`innerGap <= outerGap / 2`):**
  - Spacing **inside** a tightly related group (label + input, icon + text, title + subtitle) must be strictly smaller than spacing **between** sibling groups (`gap-1.5`/`gap-2` inside vs. `gap-4`/`gap-6` between groups; `gap-6`/`gap-8` between page sections).
  - Avoid uniform spacing (`gap-4` everywhere) for both inner elements and outer sections—it flattens visual grouping.

## 4. Concentric Border Radius Math
> Basis: Apple HIG & optical geometry.

- **Formula:** $R_{\text{inner}} = \max(R_{\text{outer}} - \text{padding},\ R_{\min})$.
- When placing a nested panel, input, or highlight inside a container with radius $R_{\text{outer}}$ and padding $p$, reduce the child's radius by $p$ (clamped to the system's minimum sharp radius, e.g., `4px`). Never place a large-radius box tightly inside an equal-radius card with thin padding.

## 5. Typographic Scale, Measure & Optical Alignment
> Basis: Robert Bringhurst (*The Elements of Typographic Style*).

- **Modular scale:** Maintain clear step hierarchy (`1.20x`–`1.25x` ratio: `12px` caption, `14px` body/UI, `16px` subhead, `20px` card title, `24–32px` page title).
- **Reading measure:** Constrain long-form reading text (statements, articles, docs) to **`55ch–75ch`** (`max-w-prose` / `65ch`) with `line-height` **`1.5–1.65`**; headings use tighter `line-height` **`1.15–1.25`** and `text-wrap: balance`.
- **Numeric stability:** Apply `font-variant-numeric: tabular-nums` to all timers, scores, ratings, tables, and live counters so changing digits never jitter horizontally.

## 6. Color Budget (60-30-10) & Contrast Math (WCAG 2.1)
> Basis: W3C WCAG 2.1 relative luminance ratio $(L_1 + 0.05) / (L_2 + 0.05)$.

- **60-30-10 Distribution:**
  - **60%** neutral canvas & structural chrome (app background, subtle bars).
  - **30%** elevated surfaces, hairline borders, and primary/secondary text.
  - **<= 10%** brand accent and semantic status colors (`success`, `warning`, `danger`, `info`). Overusing accent colors destroys visual hierarchy.
- **Contrast floors (verified in both Dark & Light themes):**
  - Normal body text (`< 18px`): **`>= 4.5:1`**
  - Large text (`>= 18px` bold or `>= 24px`) & UI boundaries/icons: **`>= 3.0:1`**

## 7. Response Time Math (Doherty Threshold & Nielsen Limits)
> Basis: Doherty & Thadani (IBM 1982), Nielsen Norman Group.

- **`< 100ms` (Instant):** Hover, press, tab switch, copy feedback, input focus transitions (`120–180ms` ease-out; zero sluggish `500ms+` UI transitions).
- **`100ms–400ms` (Flow / Doherty Threshold):** Avoid flashing full-page spinners; keep UI responsive or delay spinner reveal by `~200ms`.
- **`1s–10s` (Waiting):** Show determinate progress bars, queue-to-progress transitions, or layout-matched skeletons so users retain spatial context.
- **Motion discipline:** Always honor `@media (prefers-reduced-motion: reduce)` by disabling non-essential transforms and decorative loops.
