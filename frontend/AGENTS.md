# Frontend Agent Rules (`frontend/`)

All AI agents working in `frontend/` must follow this 3-tier priority order strictly without reversing or skipping tiers.

## Mandatory 3-Tier Skill Priority

1. **Tier 1 (Highest Priority — Truthfulness & Reuse):** `.agents/skills/codearena-ui-guard/SKILL.md` + `frontend/src/shared/ui/ui-catalog.json`
   - Always read `frontend/src/shared/ui/ui-catalog.json` before writing JSX, TSX, or CSS.
   - If a layout/component/asset exists in `ui-catalog.json`, reuse it directly (`"UI này có sẵn → sử dụng <Component> từ <importPath>"`).
   - If missing, **STOP** and report what is missing (do not invent unapproved UI components or custom CSS). Only foundation bootstrap or approved `codearena-ui-intake` tasks may add to `shared/ui/` or `shared/layouts/`, and they must register the addition in `ui-catalog.json` in the same task.

2. **Tier 2 (Catalog Expansion Pipeline):** `.agents/skills/codearena-ui-intake/SKILL.md`
   - Use this 5-step audit/normalize/test/register flow whenever onboarding external snippets (`21st.dev`, `Magic UI`, `React Bits`), Figma MCP outputs, approved new primitives, or local mascot/badge assets into `shared/ui/` or `shared/assets/`.

3. **Tier 3 (Baseline UX, Math & Component Craft):** `.agents/skills/ux-math-ergonomics/SKILL.md` + `.agents/skills/web-design-guidelines/SKILL.md` + `.agents/skills/shadcn/SKILL.md`
   - Apply quantitative UX ergonomics (Fitts, Hick, 4/8pt Proximity, Concentric Radius, `60ch` measure, 60-30-10 contrast, Doherty 400ms), accessibility, keyboard focus, and clean Radix + Tailwind v4 composition rules whenever composing pages or normalizing intake components.

## Forbidden Anti-Patterns (Anti-AI-Slop)

- Never hardcode hex/rgb colors; use semantic `--ca-*` CSS tokens only.
- Never use OS emojis (`⚔️`, `⚡`, `❌`, etc.) in UI chrome; use `lucide-react` SVG icons or `@/shared/assets`.
- Never lock screens to narrow fixed widths (e.g. `max-w-[1120px]`); use `AppShell` (`fluid`/`full`/`reading`) or `WorkspaceShell` (`100dvh`).
- Never nest `WorkspaceShell` inside `AppShell` (no double headers).
- Never use purple AI-slop background gradients, soft `rounded-2xl`/`rounded-3xl` radii, nested translucent-bordered `Card` inside `Card`, or >2–3 badges per card/row.
- Never omit `LoadingState`, `EmptyState`, or `ErrorState`, and respect `prefers-reduced-motion`.
- Never embed external URLs (`http://`/`https://`), `<script>`, or `fetch()` calls inside `shared/ui/` or `shared/assets/`.

## Contracts & Ownership

- **API Contract:** Follow `docs/api-contract.md` (`ApiErrorResponse`, `PageResponse<T>`, `is*` boolean fields, RBAC roles `CODER`, `SETTER`, `ORGANIZER`, `ADMIN`).
- **Directory Ownership:** Follow `docs/git-workflow.md` and `frontend/src/features/README.md`. Implement feature pages inside your assigned `frontend/src/features/<module>/` folder; do not modify shared `App.tsx`, `routes.tsx`, `package.json`, or `theme.css` without team coordination.
