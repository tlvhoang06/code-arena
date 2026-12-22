---
name: codearena-ui-guard
description: Enforce honest, anti-AI-slop UI development for CodeArena. Trigger on any task that creates, edits, or reviews React UI components, pages, layouts, or styling under frontend/src/.
---

# CodeArena UI Guard

Mandatory gatekeeper for all React UI work under `frontend/src/`. Follow every step in order before writing or approving JSX/CSS.

## Mandatory 3-Step Workflow

### Step 1: Read the Single Source of Truth First
Before writing any JSX, TSX, or CSS, read:
- `frontend/src/shared/ui/ui-catalog.json`

Verify the available `designTokens`, `layouts`, `components`, `assets`, and `forbiddenPatterns`.

### Step 2: Map Every Required UI Element Against `ui-catalog.json`
List every layout shell, primitive component, icon, and mascot/asset needed for the screen or task and check each one against `ui-catalog.json`:

- **Present in `ui-catalog.json`:**
  - State explicitly: `"UI này có sẵn → sử dụng <Component> từ <importPath>"`
  - Import and use that exact component/layout/token directly. Do **not** recreate or wrap it with custom duplicate markup or bespoke CSS.
- **Missing from `ui-catalog.json`:**
  - **STOP — DO NOT INVENT NEW COMPONENTS OR CUSTOM CSS.**
  - **Bootstrap / Intake Exception:** Only when executing an explicitly approved foundation bootstrap task or an approved `codearena-ui-intake` task adding primitives/layouts into `frontend/src/shared/ui/` or `frontend/src/shared/layouts/`, you may create the new primitive/layout and **must** register it in `frontend/src/shared/ui/ui-catalog.json` in the same task.
  - For all feature/screen tasks, stop and report honestly to the user:
    1. What element is missing and why existing catalog items do not cover it.
    2. Offer the 3 sanctioned paths forward:
       - **(a) `codearena-ui-intake`**: User provides an external snippet/component (`21st.dev`, `Magic UI`, `React Bits`, etc.) or asset to onboard via `.agents/skills/codearena-ui-intake/SKILL.md`.
       - **(b) Figma MCP spec**: User provides a Figma design/node via Figma MCP to extract and normalize.
       - **(c) Explicit approval**: User explicitly approves creating a new primitive in `frontend/src/shared/ui/` (and registering it in `ui-catalog.json`).

### Step 3: Mandatory UX & Anti-AI-Slop Checklist
Before finishing any UI change or review, verify every item below:

- **Correct Shell:** Use `AppShell` for browsing/management pages (Dashboard, Practice list, Contests, Leaderboard, Rooms, Profile, Setter, Admin) and `WorkspaceShell` for full-viewport coding/battle pages (Practice solve, 1v1 Match, Turn-based Match, Contest problem solve).
- **No Double Header in Workspace:** Never wrap `WorkspaceShell` inside `AppShell`. `WorkspaceShell` must stay single-header inside `100dvh` without vertical overflow.
- **Fluid Sizing:** Never lock all pages to a narrow fixed width (e.g., `max-width: 1120px`). Ensure layouts remain clean and non-overflowing across `1366×768`, `1440×900`, and `1920×1080`.
- **Required States Handled:** Every data-fetching or interactive view handles `LoadingState`, `EmptyState`, and `ErrorState` cleanly.
- **Clean Battle Workspace:** Keep match/coding workspaces distraction-free; reserve `tactile` 3D button styling for primary CTAs and restrain noisy decorations inside active duels.
- **Sharp Geometry & Token Discipline:** Use semantic `--ca-*` tokens only (no hardcoded hex/rgb values) and sharp radii (`--ca-radius-sm: 4px`, `--ca-radius-md: 6px`, `--ca-radius-lg: 8px`). Never use soft `rounded-2xl` or `rounded-3xl` on cards, inputs, or buttons.
- **Surface Hierarchy & Density:** Never nest a translucent-bordered `Card` inside another `Card`. Keep badge density to a maximum of 2–3 badges per card or table row.
- **Zero OS Emojis & Purple Gradients:** Never use OS emojis (`⚔️`, `⚡`, `❌`, etc.) in UI chrome; use `lucide-react` SVG icons or registered `@/shared/assets` instead. Never use purple AI-slop background gradients (`--ca-purple` is strictly for high-rank or contest badges).
- **Zero External Network in UI/Assets:** Never embed external `http://`/`https://` URLs, CDN fonts/images, `<script>` tags, `fetch()`, `axios`, `XMLHttpRequest`, or `WebSocket` calls inside `frontend/src/shared/ui/` or `frontend/src/shared/assets/`. All shared UI blocks and assets must be 100% self-contained offline.
- **Accessibility & Motion:** Respect `prefers-reduced-motion: reduce`, maintain keyboard focus visibility, and use semantic HTML / Radix ARIA primitives (never hand-roll bespoke CSS modals, dropdowns, or tables).
