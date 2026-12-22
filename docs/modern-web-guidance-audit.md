# CodeArena Frontend — Modern Web Guidance Audit & AI Engineering Spec

> **Purpose:** Machine- and human-readable architectural audit benchmarked against `modern-web-guidance-plugin` (`performance`, `accessibility`, `forms`, `css`, `css-layout`, `responsive-design`, `card`, `color`, `dark-mode`, `responsive-table`), CodeArena's `codearena-ui-guard`, `codearena-ui-intake`, and `ux-math-ergonomics`.
> **Baseline:** Branch `feature/fe-auth-practice` · Commit `167825f` (built on `64891e3`) · Date `2026-12-19`
> **Stack:** React 19 · Vite 6 · Tailwind CSS v4 (`@tailwindcss/vite`) · TypeScript (`target: ES2022`) · Radix UI · Vitest + Testing Library

---

## 1. Decision Priority & Design System Invariants (AI Must Follow)

When modifying or adding frontend UI under `frontend/src/`, AI agents MUST resolve conflicts using this strict precedence hierarchy:

1. **Modern Web Guidance (`npx -y modern-web-guidance@latest`) + Accessibility / WCAG 2.1 AA**
2. **CodeArena Guardrails (`.agents/skills/codearena-ui-guard/SKILL.md`, `.agents/skills/codearena-ui-intake/SKILL.md`)**
3. **Figma Style Lab (`CodeArena Style Lab`, file `g0WEY3CvGyLpz8rwnGRIj3`) & 3-Breakpoint Fluid Grid**
4. **Ad-hoc user sketches or external snippets** (must be normalized via `codearena-ui-intake`)

### Locked Invariants (Do Not Violate)
- **Color Budget (60–30–10 Neutral Charcoal + Restrained Emerald):**
  - Dark canvas `--ca-bg: #101113`, card surface `--ca-surface: #181B1E`, elevated `--ca-bg-elevated: #22262A`, borders `--ca-border-subtle: #2A2E33`, muted text `--ca-text-muted: #8B949E` (`>= 4.5:1`).
  - Light canvas `--ca-bg: #F6F7F9`, subtle `#eef0f3` (**MUST stay literal hex in `html[data-theme="light"]` to match `ui-catalog.json` & `ui-catalog.test.ts`**), card `--ca-surface: #FFFFFF`, borders `--ca-border-subtle: #D6DBE0`, muted text `--ca-text-muted: #5A6470`.
  - Default Accent: Style Lab Emerald (`#69F591` / `#268545` Dark; `#117A37` / `#0B5726` Light). Optional A/B Game-Green (`[data-palette="game"]`) and rollback (`[data-palette="legacy"]`, backed up in `frontend/src/shared/styles/theme.legacy.backup.css`).
  - **Green Density Cap (`<= 3` elements per viewport):** Keep nav links, initials avatars, ELO chips, secondary links, active filter pills, and bookmark icons neutral (`--ca-text-*` / `--ca-bg-elevated`); reserve brand green for primary live focus (`Practice Dojo`, brand mark, primary CTA).
- **Zero-Network UI & Assets:** Zero external `http(s)://` URLs (except XML namespace `http://www.w3.org/2000/svg`), CDN links, or network calls inside `shared/ui/`, `shared/assets/`, and `features/arena/growlio/` (enforced by `ui-catalog.test.ts` and `ArenaLandingPage.test.tsx`).
- **Zero OS Emojis & No Card-in-Card:** Use `lucide-react` or `@/shared/assets`; never wrap rail cards in an outer bordered card (`MagazineLayout` wireframe slots render flat cards directly on canvas).
- **0% Mascot in Active Coding/Duel Views:** Never render `<MascotSlot />` inside `WorkspaceShell` routes (`/practice/solve/:id`, `/matches/:id`, `/contests/:cId/problems/:pId`).
- **Honest Data Only:** Never fabricate `Acceptance %`, streaks, or fake leaderboard ranks. Missing backend APIs must use real substitutes (`ELO`, local non-starter `codearena_draft_v1_*`) or explicit `Preview` / `Đang hoàn thiện` states.

---

## 2. Already Shipped Modern Web Patterns (Preserve & Reuse)

| Area | Implemented Pattern | Where (`frontend/src/...`) |
| --- | --- | --- |
| **Theme & Contrast** | `<meta name="color-scheme" content="dark light">`, OS `prefers-color-scheme` + `change` listener (no FOUC inline script, locks only on manual toggle — `CSS-02`), `color-scheme` CSS property, `@media (forced-colors: active)` incl. `outline: 2px solid Highlight` fallback (`A11Y-07`), centralized `--ca-*-bg` tint tokens, `::selection`, `accent-color` | `index.html`, `core/theme/ThemeProvider.tsx`, `shared/styles/theme.css` |
| **Scroll Stability** | `scrollbar-gutter: stable` on `html`; `@supports not (scrollbar-color: auto)` WebKit scrollbar fallback (`scrollbar-width: auto` reset inside); `overscroll-x-contain` on tables | `shared/styles/theme.css`, `shared/ui/Table.tsx` |
| **3-Breakpoint Fluid Grid** | Desktop `>=1280px` (`220px \| 1fr \| 220px`, `max-w-[1440px]`), Tablet `1024–1279px` (`1fr \| 240px`), Mobile `<1024px` (`1col`); `grid-rows-[auto_1fr]` preventing rail vertical gaps | `shared/layouts/MagazineLayout.tsx` |
| **Container Queries** | `@container/mode-card` (`@min-[180px]/mode-card`) for PC/Mobile ModeCard adaptation; `@container/ca-table` (`@min-[520px]`, `@min-[680px]`) for single-DOM Training Dojo table | `shared/ui/ModeCard.tsx`, `features/arena/ArenaDashboardPage.tsx` |
| **Card Hitbox & Clipping** | `overflow-clip` (avoids scroll-container overhead of `overflow-hidden`) for clipped SVG watermarks; stretched-link `a.ca-card-link::after { inset: 0 }` + `relative z-20` footer controls | `shared/ui/ModeCard.tsx` |
| **Mobile Navigation** | `<DropdownMenu>` `[≡]` hamburger trigger (`sm:hidden`) replacing horizontally clipped mobile `<nav>` | `shared/layouts/AppShell.tsx` |
| **Bundle & Render Perf** | Route lazy-splitting + vendor `manualChunks` (`index-*.js` **`198.80 kB`**, `59.88 kB` gzip; `vendor-react` `264.27 kB`; `vendor-ui` `172.23 kB`; `ArenaHeroPage` `389.17 kB`; `ResizableSplitLayout` `61.69 kB`; `ContestWorkspacePage` decoupled — zero dual-import warning; only offline Monaco `PracticeWorkspacePage` `4,303.66 kB` exceeds `500 kB` — `PERF-01`), explicit avatar `width`/`height` + `decoding="async"` (`PERF-03`), `.ca-cv-auto` (`content-visibility: auto`) on Hero sections | `vite.config.ts`, `core/router/routes.tsx`, `features/contest/ContestWorkspacePage.tsx`, `features/arena/ArenaLandingPage.tsx`, `features/arena/ArenaHeroPage.tsx`, `shared/layouts/AppShell.tsx`, `features/arena/ArenaDashboardPage.tsx`, `features/profile/ProfilePage.tsx`, `features/profile/ProfileShared.tsx`, `shared/styles/theme.css` |
| **Accessibility (`A11Y-01`–`07`)** | Dynamic SPA `document.title` via `RouteTitleSync`; `<main id="main-content" tabIndex={-1}>`; concise `<nav aria-label="Primary">` & `"Quick sections"`; `<Table caption="...">` (`sr-only`) + default `scope="col"` on `<TableHead>`; unique accessible names on repeated `"Giải"` / `"Giải bài"` links; `lang="en"` on `ArenaHeroPage`; `@media (forced-colors: active)` `outline` + `@media (pointer: coarse)` `>= 44px` on compact icon buttons | `core/router/routes.tsx`, `shared/layouts/AppShell.tsx`, `shared/layouts/MagazineLayout.tsx`, `shared/ui/Table.tsx`, `shared/ui/Button.tsx`, `shared/ui/DataRow.tsx`, `shared/ui/ModeCard.tsx`, `shared/styles/theme.css`, `features/arena/ArenaHeroPage.tsx`, `features/arena/ArenaDashboardPage.tsx`, `features/practice/PracticeListPage.tsx`, `features/profile/ProfilePage.tsx`, `features/profile/ProfileShared.tsx` |
| **Forms & IME (`FORM-01`–`04`)** | `<search role="search">` landmarks on Dashboard & Practice toolbars; `enterKeyHint`, `autoCorrect="off"`, `autoCapitalize="none"` on search/auth/room-code inputs (`RoomCodeInput` already uses single `<input>` + CSS segments); focus routing to first invalid field (post-`shakeKey` remount in `AuthPages` & direct ref in `ProfilePage`); `KeyboardEvent.isComposing` guard for Vietnamese Telex/VNI IME on `Enter` | `features/arena/ArenaDashboardPage.tsx`, `features/practice/PracticeListPage.tsx`, `features/practice/SubmissionHistoryPanel.tsx`, `features/auth/AuthPages.tsx`, `features/profile/ProfilePage.tsx`, `shared/ui/RoomCodeInput.tsx` |

---

## 3. Automated `legacy-scan` Audit Results

Command executed on commit `167825f` baseline:
```sh
npx -y modern-web-guidance@latest legacy-scan frontend/src --json
```
- **Coverage:** `108` files scanned across `38` guides (`52` deterministic rules, ~20% of total catalog; `14` test/doc files skipped).
- **Total findings:** `2` (`js/copying-array-methods`):
  1. `frontend/src/features/arena/ArenaDashboardPage.tsx:217` — `[...problems].sort(...)`
  2. `frontend/src/features/profile/EloSparkline.tsx:39` — `[...items].sort(...)`
- **Verification Verdict per Rubric (`dropWhen`):** **DROP BOTH FOR NOW (Keep as-is).**
  - Reason: `frontend/tsconfig.app.json` targets `"target": "ES2022"` and `"lib": ["ES2022", "DOM", "DOM.Iterable"]`. `Array.prototype.toSorted()` is **ES2023** and fails TypeScript check (`tsc -p tsconfig.app.json --noEmit`) unless `tsconfig.app.json` is bumped to `ES2023+` (confirming Node/browser target policy first).

---

## 4. Remaining Deferred Gaps

> **Completed in the latest batch:** `PERF-01`, `PERF-03`, `A11Y-01`–`A11Y-07`, `FORM-01`–`FORM-04`, and `CSS-02` have all been shipped and moved to Section 2.

### Deferred — Accessibility Landmark Pruning

| ID | Gap Found | File(s) Affected | Target Standard (`modern-web-guidance`) | Exact Fix for AI |
| --- | --- | --- | --- | --- |
| **A11Y-08** | Landmark overuse audit: multiple `<section aria-label="...">` elements in `ArenaDashboardPage` create extra `region` landmarks | `features/arena/ArenaDashboardPage.tsx` | `accessibility` §1 Landmarks ("Avoid overusing labeled `<section>` / `region` landmarks") | Keep `aria-label` only where landmark navigation adds real value (`<h1>` / `<h2>` with `aria-labelledby` or plain `<section>` inside `<main>` without promoting every card to `region` — note: check tests querying `getByRole('region', ...)` before changing). |

### Deferred — CSS Architecture & Responsive Mechanics (`css`, `css-layout`)

| ID | Gap Found | File(s) Affected | Target Standard (`modern-web-guidance`) | Exact Fix for AI |
| --- | --- | --- | --- | --- |
| **CSS-01** | Legacy `features/arena/growlio/*` (10 files) use JS `window.innerWidth <= 768` resize listeners and `height: '100vh'` | `features/arena/growlio/*.tsx` | `css-layout` §7 (`dvh`, CSS media/container queries, avoid JS resize layout + `100vh` mobile jump) | Progressively replace `isMobile` JS hooks + `100vh` in `growlio/*` with CSS `@media` / `@container` and `100dvh` when refactoring the Hero landing page. |
| **CSS-03** | Multi-row alignment across sibling ModeCards uses equal-height `grid-rows-[1fr_auto]` inside each card rather than parent `subgrid` | `shared/ui/ModeCard.tsx`, `ArenaDashboardPage.tsx` | `card` & `css-layout` §3 (`grid-template-rows: subgrid`) | If card titles/descriptions grow variable lines across siblings in the same row, convert `gridSlot` to explicit row tracks + `subgrid` (`@supports (grid-template-rows: subgrid)`). |
| **CSS-04** | Global `*` scrollbar styling outside `@layer`; mixed physical/logical CSS properties (`px/py`, `left/right`) | `shared/styles/theme.css`, UI components | `css` §1 & §2 (Logical properties `inline-size`, `padding-inline`; avoid unlayered `*` resets) | Move root scrollbar rules into `:root` / `@layer base` cleanly without `*` universal selector where inherited; prefer logical spacing utilities (`ps-*`, `pe-*`, `ms-*`, `me-*`) in new components. |

### Deferred — Long-List Rendering (`performance`)

| ID | Gap Found | File(s) Affected | Target Standard (`modern-web-guidance`) | Exact Fix for AI |
| --- | --- | --- | --- | --- |
| **PERF-02** | Long table rows in `/practice` and submission history lack `content-visibility: auto` | `PracticeListPage.tsx`, `SubmissionHistoryPanel.tsx` | `performance` CSS Rendering (`content-visibility: auto` + `contain-intrinsic-block-size`) | Apply `.ca-cv-auto` / intrinsic block-size sizing when rendering > 30–50 rows. |

---

## 5. AI Execution Playbook (Instructions for Future Sessions)

Before executing ANY UI edit, integration, or layout resize in future sessions, follow this 5-step protocol:

1. **Always Query `modern-web-guidance` First:**
   ```sh
   npx -y modern-web-guidance@latest search "<2-5 word capability>"
   npx -y modern-web-guidance@latest retrieve "<guide-id>"
   ```
2. **Audit Against Catalog & Tokens:**
   - Read `frontend/src/shared/ui/ui-catalog.json` before creating/modifying JSX.
   - Use `--ca-*` variables ONLY (never hardcode hex, `rgb()`, external URLs, or OS emojis).
   - Never break the `ui-catalog.test.ts` sync check: `html[data-theme="light"] { --ca-bg-subtle: #...; }` in `theme.css` MUST match `catalog.designTokens.surfaces['--ca-bg-subtle'].light`.
3. **Integrating External Components (`21st.dev`, `Magic UI`, `React Bits`, HTML/CSS snippets):**
   - Follow `.agents/skills/codearena-ui-intake/SKILL.md`: check overlap -> strip external URLs/fonts/hardcoded colors/emojis -> map to `--ca-*` + `cn()` -> place in `shared/ui/` or `shared/layouts/` -> export in `index.ts` -> add Vitest test -> register in `ui-catalog.json` -> preview in `/dev/ui-kit`.
4. **Resizing Ratios & Grids Safely:**
   - Keep `MagazineLayout` page breakpoints media-driven (`lg: >=1024px`, `xl: >=1280px`, outer `max-w-[1440px]`), and keep card/table internals container-driven (`@container/mode-card`, `@container/ca-table`) so moving a component between columns automatically adapts without breaking.
   - Never nest bordered `Card` inside `Card`; never exceed `<= 3` primary green accent elements in one viewport.
5. **Mandatory Verification Gate (Must Pass After Final Edit):**
   ```sh
   npm --prefix frontend run typecheck
   npm --prefix frontend run test:ci
   npm --prefix frontend run build
   ```
   Follow up with live Browser QA across `1440×900` (Dark + Light), `1024×768` (Dark), and `390×844` (Dark) checking `scrollWidth <= innerWidth`, overlapping bounding boxes, and `0` console/page errors.
