---
name: codearena-ui-intake
description: Audit, normalize, test, and register external UI snippets/components, Figma MCP outputs, or mascot/badge assets into CodeArena's shared UI catalog. Trigger when onboarding any new primitive, layout, or local asset into frontend/src/shared/.
---

# CodeArena UI Intake

Standardized 5-step intake pipeline for onboarding Figma designs, community components (`21st.dev`, `Magic UI`, `React Bits`, HTML prototypes), or visual assets (Brand Logos, Mascots, Rank Badges, Contest Banners) into CodeArena cleanly without AI slop or regressions.

## Supported Intake Sources

1. **Figma Link / Node (`Figma MCP`):** Call `figma-design-to-code` skill + `get_design_context`, `get_screenshot`, and `get_variable_defs` for the target Figma node. Map every color, radius, and spacing value to `--ca-*` tokens and reuse existing `@/shared/ui` & `@/shared/layouts` primitives before creating any new composite component.
2. **Local Visual Assets (`@/shared/assets`):** SVG, `.webp`, `.lottie`, or `.riv` artwork dropped into `frontend/src/shared/assets/` (or provided by the user):
   - Follow naming rules in `frontend/src/shared/assets/README.md`:
     - Brand: `brand-<name>.svg` (e.g., `brand-logo.svg`)
     - Mascot: `mascot-<mood>.svg|lottie|riv` (`idle`, `waiting`, `celebrate`, `error`, `empty`)
     - Rank badge: `rank-<tier>.svg` (e.g., `rank-newbie.svg`, `rank-expert.svg`)
     - Contest banner: `contest-<slug>.webp|svg`
   - Export the asset from `frontend/src/shared/assets/index.ts`, register its entry in `assets.registeredAssets` inside `frontend/src/shared/ui/ui-catalog.json` (so `ui-catalog.test.ts` checks disk integrity), and wire/preview it in `UiKitShowcasePage.tsx` (`/dev/ui-kit`) or `MascotSlot.tsx` when applicable.
3. **External UI Snippets / Prototypes (`21st.dev`, `Magic UI`, `React Bits`, `CodeArena_Clean.html`):** Extract only the requested component or layout block, strip inline hex colors/gradients/emojis, and adapt it to CodeArena's tokens.
4. **Screenshot / Verbal Spec:** Clarify placement (`shared/ui/`, `shared/layouts/`, or feature-specific), compose with existing primitives first, and only add shared primitives when reusable across screens.
5. **Markdown UI Blueprints (`*.md` specs, e.g. `docs/personal/blueprints/*.md`):** Read the full visual, geometric, physics, and lifecycle spec from the `.md` file; strip any external image URLs, external webfonts, or heavy runtime animation libs (e.g. GSAP) in favor of pure CSS transitions or native `requestAnimationFrame`; map palettes/fonts to CodeArena `--ca-*` tokens (`Inter` / `JetBrains Mono`); wrap as a reusable fluid React block (`children` slot + configurable props); and follow `ux-math-ergonomics` placement constraints (never mount 60fps cursor canvases inside active `WorkspaceShell` coding/battle views).

## Mandatory 5-Step Intake Pipeline

### Step 1: Check `ui-catalog.json` for Overlap
Read `frontend/src/shared/ui/ui-catalog.json` before writing code:
- Decide whether the incoming item should be:
  - A **new component, layout, or registered asset** entry,
  - A **new variant/prop** on an existing component in `shared/ui/`, or
  - A **replacement** for an existing placeholder (e.g., upgrading `MascotSlot` artwork or `brand-logo.svg`).
- Avoid duplicate primitives serving the same role.

### Step 2: Technical & Design System Audit
Normalize the candidate against CodeArena's engineering and design standards:
- **React 19 + TypeScript `strict`:** Zero `any`, clean prop types, `noUnusedLocals`/`noUnusedParameters` compliance, proper `ref`/DOM prop forwarding where needed.
- **Token Replacement (`--ca-*`):** Strip every hardcoded hex/rgb color, arbitrary shadow, or soft `rounded-2xl`/`rounded-3xl` radius. Map all surfaces, borders, text, brand, semantic colors, and sharp radii (`--ca-radius-sm/md/lg`) to CodeArena's `--ca-*` tokens and `cn()` from `@/shared/lib/cn`.
- **Icons & Assets:** Replace OS emojis or ad-hoc icon packs with `lucide-react` or `@/shared/assets`.
- **Accessibility & Motion:** Verify keyboard navigation, focus-visible rings, ARIA roles/labels, and `prefers-reduced-motion: reduce` support.
- **Zero External Network & Supply-Chain Hygiene:** Strip every external `http://`/`https://` URL, CDN `<link>`/`@import`, tracking pixel, `<script>`, or `fetch()` call from incoming snippets/SVGs. Keep every asset and component 100% self-contained locally (verified by `ui-catalog.test.ts`). Preserve required one-line MIT attribution comments (e.g., Lucian UX/UI Prompt `#ID`) when porting MIT snippets.
- **Dependency Hygiene:** Reject heavy or redundant third-party runtime dependencies when existing `lucide-react`, Radix primitives, `class-variance-authority`, `clsx`, `tailwind-merge`, or CSS can do the job cleanly.

### Step 3: Place Normalized Artifact & Add Vitest Coverage
- Place UI primitives in `frontend/src/shared/ui/`, layouts in `frontend/src/shared/layouts/`, or static assets in `frontend/src/shared/assets/`.
- For new `.tsx` components/layouts: export from `index.ts` and add focused Vitest coverage covering default render, key variants, and accessibility attributes.
- For new assets: export URL/metadata from `frontend/src/shared/assets/index.ts` (and wire `MascotSlot` or dedicated preview if needed).

### Step 4: Register in `ui-catalog.json`, Preview in `/dev/ui-kit` & Verify
- Update `frontend/src/shared/ui/ui-catalog.json`:
  - `components` for `shared/ui/*.tsx` (optionally tag `"tier": "primitive"` or `"tier": "block"` and `"source"` for ported blocks)
  - `layouts` for `shared/layouts/*.tsx`
  - `assets.registeredAssets` for `shared/assets/*`
- Add or confirm a live preview in `frontend/src/core/dev/UiKitShowcasePage.tsx` (`/dev/ui-kit`) when appropriate so non-coders can inspect Dark/Light mode immediately.
- Run the full frontend verification suite:
  ```bash
  npm --prefix frontend run typecheck && npm --prefix frontend run test:ci && npm --prefix frontend run build
  ```

### Step 5: Summarize Adaptations for User Sign-Off
Provide a concise summary in plain Vietnamese/English covering:
1. Overlap decision (new vs. variant vs. replacement).
2. Key adaptations made (tokens `--ca-*`, removed hardcoded styles/dependencies, accessibility).
3. Files created/updated, verification results, and where to preview on `/dev/ui-kit`.
