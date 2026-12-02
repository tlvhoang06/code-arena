---
name: shadcn
description: Streamlined Radix + Tailwind v4 component craft and accessibility rules tailored to CodeArena's local UI catalog (frontend/src/shared/ui/).
user-invocable: false
---

# CodeArena Component Craft (Radix + Tailwind v4)

Concise baseline rules for composing and customizing CodeArena's owned Radix + Tailwind v4 primitives in `frontend/src/shared/ui/`. Always prioritize `.agents/skills/codearena-ui-guard/SKILL.md` and `frontend/src/shared/ui/ui-catalog.json` first.

## 1. Styling & Tailwind v4 Rules

- **Use CodeArena `--ca-*` semantic tokens only:**
  - Surfaces: `bg-app`, `bg-subtle`, `bg-surface`, `bg-elevated`
  - Text: `text-ink-primary`, `text-ink-secondary`, `text-ink-muted`
  - Borders: `border-border-subtle`, `border-border-muted`, `border-border-strong`
  - Brand & status: `brand`, `brand-hover`, `brand-lip`, `brand-soft`, `brand-foreground`, `success`, `warning`, `danger`, `info`, `purple`
  - Never invent `bg-background`, `text-muted-foreground`, `bg-primary`, hardcoded hex/rgb values, or manual `dark:` color overrides.
- **Sharp geometry:** Use `--ca-radius-sm` (`4px`), `--ca-radius-md` (`6px`), `--ca-radius-lg` (`8px`). Never use `rounded-2xl` or `rounded-3xl` on standard cards, inputs, or buttons.
- **Layout helpers:**
  - Use `flex` / `grid` with `gap-*` instead of `space-x-*` or `space-y-*`.
  - Use `size-*` when width and height match (`size-8` instead of `w-8 h-8`).
  - Use `truncate` shorthand instead of `overflow-hidden text-ellipsis whitespace-nowrap`.
  - Use `cn()` from `@/shared/lib/cn` to merge conditional classes.
  - Pass `className` for spacing/layout positioning, not for overriding internal primitive color/border contracts.

## 2. Radix Composition & Accessibility

- **Keep required parent/child structures intact:**
  - `SelectItem` must be inside `SelectContent` (optionally grouped with `SelectGroup`).
  - `DropdownMenuItem` must be inside `DropdownMenuContent` (optionally grouped with `DropdownMenuGroup`).
  - `TabsTrigger` must be inside `TabsList`; pair with matching `TabsContent` values.
  - `DialogContent` must include `DialogTitle` (use `className="sr-only"` if visually hidden) and `DialogDescription` where appropriate for screen-reader clarity.
  - `Tooltip` / `TooltipTrigger` / `TooltipContent` rely on the root `TooltipProvider`.
- **Custom triggers & links:** Use `asChild` (e.g. `<Button asChild><Link to="/practice">...</Link></Button>`). Do not nest `<button>` inside `<a>` or `<a>` inside `<button>`.
- **Forms:** Bind `Label` (`htmlFor`) to `Input` / `Textarea` / `SelectTrigger` (`id`). Pass `error="..."` directly to `Input` or `Textarea` so `aria-invalid` and inline alerts stay consistent.
- **Card composition:** Use `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`. Never nest a translucent-bordered `Card` inside another `Card`.
- **Icons & loading:** Use `lucide-react` SVG icons with `aria-hidden="true"` inside labeled controls, and use `<Button isLoading>` for async submit states.

## 3. Adding New Primitives

- Never copy raw upstream files directly into `frontend/src/features/*` or run `npx shadcn@latest` blindly.
- Onboard any new primitive, layout, Figma node, or community snippet through `.agents/skills/codearena-ui-intake/SKILL.md` so it is token-normalized, tested, and registered in `frontend/src/shared/ui/ui-catalog.json`.
