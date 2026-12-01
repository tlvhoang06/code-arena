---
name: codearena-ui-intake
description: Audit, normalize, test, and register external UI snippets/components, Figma MCP outputs, or mascot/badge assets into CodeArena's shared UI catalog. Trigger when onboarding any new primitive, layout, or local asset into frontend/src/shared/.
---

# CodeArena UI Intake

Standardized 5-step intake pipeline for onboarding community components (`21st.dev`, `Magic UI`, `React Bits`, GitHub snippets), Figma MCP outputs, approved new primitives, or visual assets (Mascots, Rank Badges, Contest Banners) into CodeArena without introducing AI slop or regressions.

## Mandatory 5-Step Intake Pipeline

### Step 1: Check `ui-catalog.json` for Overlap
Read `frontend/src/shared/ui/ui-catalog.json` before touching any code:
- Determine whether the incoming item should be:
  - A **new component/layout/asset** entry,
  - A **new variant/prop** on an existing component in `shared/ui/`, or
  - A **replacement** for an existing placeholder (e.g., upgrading `MascotSlot` artwork).
- Avoid duplicate primitives that serve the same role.

### Step 2: Technical & Design System Audit
Normalize the candidate against CodeArena's engineering and design standards:
- **React 19 + TypeScript `strict`:** Ensure zero `any`, clean prop types, `noUnusedLocals`/`noUnusedParameters` compliance, and proper `ref`/DOM prop forwarding where needed.
- **Token Replacement (`--ca-*`):** Strip every hardcoded hex/rgb color, arbitrary shadow, or soft `rounded-2xl`/`rounded-3xl` radius. Map all surfaces, borders, text, brand, semantic colors, and sharp radii (`--ca-radius-sm/md/lg`) to CodeArena's `--ca-*` tokens and `cn()` from `@/shared/lib/cn`.
- **Icons & Assets:** Replace any OS emojis or inline icon packs with `lucide-react` or `@/shared/assets` naming conventions (`mascot-<mood>.svg|lottie|riv`, `rank-<tier>.svg`, `contest-<slug>.webp|svg`).
- **Accessibility & Motion:** Verify keyboard navigation, focus-visible rings, ARIA roles/labels, and `prefers-reduced-motion: reduce` support.
- **Dependency Hygiene:** Reject heavy or redundant third-party runtime dependencies when existing `lucide-react`, Radix primitives, `class-variance-authority`, `clsx`, `tailwind-merge`, or CSS can do the job cleanly.

### Step 3: Place Normalized Artifact & Add Vitest Coverage
- Place normalized UI components in `frontend/src/shared/ui/` (or layouts in `frontend/src/shared/layouts/`, or static assets in `frontend/src/shared/assets/` following `frontend/src/shared/assets/README.md`).
- Add a focused Vitest render/behavior test alongside the component (or verify asset export) covering default rendering, key variants, and accessibility attributes.

### Step 4: Register in `ui-catalog.json` & Verify Build
- Update `frontend/src/shared/ui/ui-catalog.json` with the component/layout/asset metadata (`name`, `importPath`, variants/props, usage rules) and update barrel exports (`index.ts`) if applicable.
- Run the full frontend verification suite:
  ```bash
  cd frontend && npm run typecheck && npm run test:ci && npm run build
  ```
- Confirm zero TypeScript errors, all Vitest checks (including 2-way `ui-catalog.test.ts` once present) pass, and production build succeeds.

### Step 5: Summarize Adaptations for User Sign-Off
Provide a concise summary of:
1. Overlap decision (new vs. variant vs. replacement).
2. Key adaptations made (tokens `--ca-*`, TypeScript types, accessibility, removed dependencies/hardcoded styles).
3. Files created/updated and verification command results for user sign-off.
