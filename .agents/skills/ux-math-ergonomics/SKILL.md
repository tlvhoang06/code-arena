---
name: ux-math-ergonomics
description: Project-agnostic quantitative UX and visual ergonomics rules (8/16/32 spacing, 60-30-10 tinted neutrals, Fitts, Hick-Hyman, Concentric Radius, Typography/Tabular, Mobile <640px, Doherty Threshold, and Code vs. Browser Verification). Use when designing, reviewing, or refactoring web layouts, interactive controls, and design systems.
---

# UX Math & Quantitative Visual Ergonomics (Portable)

Evidence-based HCI, visual rhythm, and ergonomic rules for replacing vague aesthetic intuition with concrete numbers and browser checks. Portable across any React, Vue, Svelte, or HTML/CSS project.

## 1. Fitts's Law (Target Size & Touch vs. Mouse)
> Basis: Paul Fitts (1954), Apple HIG, Material Design. $T = a + b \log_2(1 + D / W)$.

- **Desktop mouse vs. Touch separation:** Keep compact density for pointer/mouse controls (`>= 36px` height), and enforce `>= 44px` interactive targets specifically on touch devices via `@media (pointer: coarse)`, with `>= 8px` gap between adjacent clickable targets.
- **Primary vs. Destructive separation:** Place the highest-frequency primary CTA closest to the user's active focus zone with larger width $W$. Keep destructive actions (`Delete`, `Forfeit`, `Reset`) physically separated, lower visual weight, or gated behind confirmation / hold-to-confirm (`>= 1200ms`).

## 2. Hick-Hyman Law (Decision Load)
> Basis: Hick (1952), Hyman (1953), *Laws of UX*. $T = b \log_2(n + 1)$.

- **One Primary CTA per viewport region:** Never render competing primary-colored buttons in the same section.
- **Control density caps:**
  - Top navigation bar: `<= 7` top-level links.
  - Filter toolbars: `<= 4` visible primary filters (collapse advanced filters into a popover/drawer).
  - Card/row badges: `<= 2–3` badges per item.
  - Critical user flows: `<= 3` clicks from landing to core action.

## 3. Spatial Math: 3-Step Spacing (`8 / 16 / 32`) & Proximity
> Basis: Gestalt Psychology (Wertheimer), *Refactoring UI*, 8pt Grid.

- **Snapped 4/8pt scale (`4, 8, 12, 16, 24, 32, 48`):** Never invent odd intermediate gaps (`13px`, `15px`, etc.).
- **Three spacing values per screen:** Restrict each screen's rhythm to three primary gaps:
  - `tight` = **`8px`** (inside a tightly related group: label + input, icon + label, title + subtitle)
  - `default` = **`16px`** (between sibling elements or cards)
  - `section` = **`32px`** (between major page sections)
- **Proximity replaces dividers:** When `innerGap <= outerGap / 4` (e.g., `8px` inside vs. `32px` between groups), the eye perceives clear separation naturally without adding borders or horizontal dividers.
- **Padding follows type scale:** Pair `14–16px` text/labels with `8–12px` padding; give large `48px` display headings at least `32px` of breathing room.

## 4. Concentric Border Radius Math
> Basis: Apple HIG & optical geometry.

- **Formula:** $R_{\text{inner}} = \max(R_{\text{outer}} - \text{padding},\ R_{\min})$.
- Reduce nested element radius by container padding (clamped to the system's sharp floor, e.g., `4px`). Never place a large-radius box tightly inside an equal-radius card with thin padding.

## 5. Typography, Font Character & Measure
> Basis: Robert Bringhurst (*The Elements of Typographic Style*).

- **Font character selection:**
  - `Inter`: safe, neutral baseline with strong weights and tabular figures (can read generic on dashboards).
  - `Geist` + `Geist Mono`: tighter, technical feel where UI text pairs naturally with IDs and code.
  - `IBM Plex Sans`: distinct letterforms that hold clarity in dense enterprise tables at small sizes.
  - `Manrope` / `Satoshi`: warmer/geometric options suited to consumer or landing surfaces.
- **Mandatory numeric stability:** Before choosing any UI/data font, verify `font-variant-numeric: tabular-nums` support on table cells, scores, ratings, timers, and deltas so changing values never wobble horizontally.
- **Reading measure:** Constrain long-form prose to **`55ch–75ch`** (`max-w-prose`) at `line-height: 1.5–1.65`; headings use `line-height: 1.15–1.25` and `text-wrap: balance`.

## 6. Color Budget (60-30-10), Neutral Tinting & Contrast
> Basis: 60-30-10 Rule & W3C WCAG 2.1 $(L_1 + 0.05) / (L_2 + 0.05)$.

- **60-30-10 Distribution:**
  - **60%** neutral canvas background.
  - **30%** secondary surfaces (cards, sidebars, subtle headers, muted borders).
  - **10%** primary accent and semantic status highlights (`success`, `warning`, `danger`, `info`).
- **Accent element cap (`<= 3`):** Never place the primary accent color on more than **3 elements** in the same viewport (reserve solid accent fill for the single most important action on screen).
- **Tint your grays (~4% hue):** Mix roughly `~4%` of the accent hue into neutral grays instead of using dead flat gray or clashing cold slate, giving Dark and Light surfaces intentional cohesion.
- **Contrast floors (both Dark & Light):** Normal body text (`< 18px`) **`>= 4.5:1`**; large text (`>= 18px` bold / `>= 24px`) and interactive borders/icons **`>= 3.0:1`**.

## 7. Mobile Ergonomics (`< 640px`)
> Basis: Apple iOS Safari HIG & Mobile Web Best Practices.

- **Table-to-Card reflow (`< 640px`):** Avoid hiding critical columns (status, deadline, score) behind horizontal table scrolling on phones; transform rows into compact stacked cards below `640px`.
- **Single-line numeric figures:** Keep key metrics (`+16`, `-14`, `$1,200`) on one line (`white-space: nowrap`) and scale down display sizes on narrow screens so signs never orphan or wrap alone.
- **Prevent Safari auto-zoom on inputs:** Keep `<input>`, `<textarea>`, and `<select>` font size at **`>= 16px`** on mobile (`text-base md:text-sm`) with appropriate `inputMode` (`numeric`, `email`, `text`).
- **Safe-area bottom bars:** Pad fixed bottom navigation/action bars with `env(safe-area-inset-bottom)` and add matching bottom clearance to page content so the last row is never covered.

## 8. Response Time Math (Doherty Threshold & Nielsen Limits)
> Basis: Doherty & Thadani (IBM 1982), Nielsen Norman Group.

- **`< 100ms` (Instant):** Hover, press, tab switch, copy feedback, input focus transitions (`120–180ms` ease-out; avoid sluggish `500ms+` UI transitions).
- **`100ms–400ms` (Doherty Threshold):** Avoid flashing full-page spinners; keep UI responsive or delay spinner reveal by `~200ms`.
- **`1s–10s` (Waiting):** Show determinate or queue-to-progress bars and layout-matched skeletons.
- **Motion discipline:** Always honor `@media (prefers-reduced-motion: reduce)` by disabling non-essential transforms and decorative loops.

## 9. Two-Stage Audit Protocol (Code Check vs. Browser Web View Check)
Never rely on static code review alone for visual craft. Verify every screen in two stages:

1. **Stage A — Static Code Audit (~70%, deterministic):**
   - Check gap/padding values snap to `8 / 16 / 32` (`4px` grid) without ad-hoc offsets.
   - Count solid primary-accent usages per screen (`<= 3`, `1` primary CTA).
   - Verify `tabular-nums` + `whitespace-nowrap` on live numbers/deltas, `text-base` (`>= 16px`) on mobile inputs, `@media (pointer: coarse)` `>= 44px` targets, and `env(safe-area-inset-bottom)` on fixed bottom bars.
2. **Stage B — Browser Web View Visual Audit (~30%, perceptual):**
   - **8px Grid Overlay:** Inspect rendered view with an `8px` grid overlay so component edges align cleanly.
   - **Blur Test (60-30-10):** Visually blur the rendered screen (`~20px`); confirm 3 calm tonal zones (`60 / 30 / 10`) instead of scattered accent confetti.
   - **Border & Depth Check:** Inspect whether surface contrast separates panels cleanly or borders feel harsh/boxy in Dark & Light modes, and verify `< 640px` mobile reflow with zero horizontal clipping.
