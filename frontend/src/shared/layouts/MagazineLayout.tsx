import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

export interface MagazineLayoutProps extends HTMLAttributes<HTMLDivElement> {
  /** Optional status/command banner rendered only when explicitly provided (kept absent inside AppShell to avoid double headers). */
  headerSlot?: ReactNode;
  /** Quick section navigation rail (horizontal below 1024px, moves above left rail at >= 1024px). */
  navSlot?: ReactNode;
  /** Left rail region (e.g., active session ELO card and local bookmarks). */
  leftRail?: ReactNode;
  /** Primary focal region occupying 3fr at >= 1024px (e.g., Arena Hero + primary CTA). */
  featuredSlot: ReactNode;
  /** Optional 2x2 mode grid placed beside featuredSlot (2fr) at >= 1024px. */
  gridSlot?: ReactNode;
  /** Right rail region (e.g., suggested challenges or judge specifications). */
  rightRail?: ReactNode;
  /** Compact full-width footer region anchored below the 3-column bento row. */
  footerSlot?: ReactNode;
}

const GRID_AREAS_NO_HEADER =
  "[grid-template-areas:'nav'_'main'_'left'_'right'_'footer'] " +
  "@min-[480px]/ca-magazine:[grid-template-areas:'nav_nav'_'main_right'_'left_right'_'footer_footer'] " +
  "@min-[768px]/ca-magazine:[grid-template-areas:'nav_nav_nav'_'left_main_right'_'footer_footer_footer'] " +
  "@min-[1024px]/ca-magazine:[grid-template-areas:'nav_main_right'_'left_main_right'_'footer_footer_footer']";

const GRID_AREAS_WITH_HEADER =
  "[grid-template-areas:'header'_'nav'_'main'_'left'_'right'_'footer'] " +
  "@min-[480px]/ca-magazine:[grid-template-areas:'header_header'_'nav_nav'_'main_right'_'left_right'_'footer_footer'] " +
  "@min-[768px]/ca-magazine:[grid-template-areas:'header_header_header'_'nav_nav_nav'_'left_main_right'_'footer_footer_footer'] " +
  "@min-[1024px]/ca-magazine:[grid-template-areas:'header_header_header'_'nav_main_right'_'left_main_right'_'footer_footer_footer']";

const BASE_GRID_COLUMNS =
  'grid w-full grid-cols-1 gap-4 ' +
  '@min-[480px]/ca-magazine:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] ' +
  '@min-[768px]/ca-magazine:grid-cols-[var(--ca-mag-rail-left)_minmax(0,1fr)_var(--ca-mag-rail-right)] ' +
  '@min-[1024px]/ca-magazine:grid-cols-[var(--ca-mag-rail-left)_minmax(0,1fr)_var(--ca-mag-rail-right-wide)] ' +
  '@min-[1024px]/ca-magazine:grid-rows-[auto_minmax(0,1fr)_auto] ' +
  'motion-safe:transition-[gap] motion-safe:duration-200';

const REGION_SURFACE =
  'min-w-0 rounded-lg border border-border-subtle bg-surface p-4 text-ink-primary ' +
  'motion-safe:transition-[border-color,background-color] motion-safe:duration-200';

/**
 * Full-width editorial bento layout adapted from the 4-stage `@container` magazine grid.
 * Uses semantic `--ca-*` surfaces without fixed `max-width` side margins so desktop views span 100% cleanly.
 */
export function MagazineLayout({
  headerSlot,
  navSlot,
  leftRail,
  featuredSlot,
  gridSlot,
  rightRail,
  footerSlot,
  className,
  style,
  ...props
}: MagazineLayoutProps) {
  const hasHeader = Boolean(headerSlot);

  return (
    <div
      className={cn('w-full min-w-0 @container/ca-magazine', className)}
      style={{
        ['--ca-mag-rail-left' as string]: 'clamp(210px, 16vw, 280px)',
        ['--ca-mag-rail-right' as string]: 'clamp(220px, 17vw, 300px)',
        ['--ca-mag-rail-right-wide' as string]: 'clamp(250px, 18vw, 320px)',
        ...style,
      }}
      {...props}
    >
      <div
        data-testid="magazine-layout"
        className={cn(
          BASE_GRID_COLUMNS,
          hasHeader ? GRID_AREAS_WITH_HEADER : GRID_AREAS_NO_HEADER
        )}
      >
        {hasHeader ? (
          <div className={cn(REGION_SURFACE, '[grid-area:header]')}>
            {headerSlot}
          </div>
        ) : null}

        {navSlot ? (
          <nav
            aria-label="Arena quick navigation"
            className={cn(
              REGION_SURFACE,
              'flex flex-row flex-wrap items-center gap-2 @min-[1024px]/ca-magazine:flex-col @min-[1024px]/ca-magazine:items-stretch [grid-area:nav]'
            )}
          >
            {navSlot}
          </nav>
        ) : null}

        {leftRail ? (
          <aside
            aria-label="Arena session and bookmarks"
            className={cn(REGION_SURFACE, 'flex flex-col gap-4 [grid-area:left]')}
          >
            {leftRail}
          </aside>
        ) : null}

        <section
          aria-label="Arena spotlight"
          className={cn(
            REGION_SURFACE,
            'p-4 sm:p-5 [grid-area:main]',
            gridSlot
              ? 'flex flex-col gap-4 @min-[1024px]/ca-magazine:grid @min-[1024px]/ca-magazine:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @min-[1024px]/ca-magazine:items-stretch'
              : 'flex flex-col gap-4'
          )}
        >
          <div className="min-w-0 flex flex-col justify-between gap-4">
            {featuredSlot}
          </div>
          {gridSlot ? <div className="min-w-0 flex flex-col">{gridSlot}</div> : null}
        </section>

        {rightRail ? (
          <aside
            aria-label="Arena highlights and specifications"
            className={cn(REGION_SURFACE, 'flex flex-col gap-4 [grid-area:right]')}
          >
            {rightRail}
          </aside>
        ) : null}

        {footerSlot ? (
          <footer
            className={cn(
              REGION_SURFACE,
              'flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-ink-muted [grid-area:footer]'
            )}
          >
            {footerSlot}
          </footer>
        ) : null}
      </div>
    </div>
  );
}
