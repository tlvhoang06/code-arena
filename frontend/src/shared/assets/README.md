# CodeArena Local Frontend Assets (`@/shared/assets`)

Static brand, mascot, rank badge, and contest artwork assets owned by the frontend shell.

## Naming Conventions

| Category | Pattern | Allowed Formats | Notes |
| :--- | :--- | :--- | :--- |
| **Brand** | `brand-<name>.svg` | `.svg` | Brand marks and emblems (e.g., `brand-logo.svg`). |
| **Mascot** | `mascot-<mood>.<ext>` | `.svg`, `.lottie`, `.riv` | `<mood>` must match `MascotSlot` moods: `idle`, `waiting`, `celebrate`, `error`, `empty`. |
| **Rank Badges** | `rank-<tier>.svg` | `.svg` | `<tier>` in kebab-case (e.g., `rank-bronze.svg`, `rank-diamond.svg`). |
| **Contest Banners** | `contest-<slug>.<ext>` | `.webp`, `.svg` | `<slug>` in lowercase kebab-case matching contest identifier or theme. |

## Intake, Licensing & Attribution

1. **License Check:** Only commit assets that are original to the team, CC0/public-domain, or permissively licensed (e.g., MIT/Apache-2.0 with required attribution recorded here). Never commit unlicensed proprietary artwork.
2. **Optimization:** Keep SVG paths clean (`currentColor` or `--ca-*` token friendly where applicable) and compress `.webp` banners for fast load.
3. **Catalog Registration:** Every new asset added here must go through `.agents/skills/codearena-ui-intake/SKILL.md`, be exported from `frontend/src/shared/assets/index.ts`, and be registered under `assets.registeredAssets` in `frontend/src/shared/ui/ui-catalog.json`.
