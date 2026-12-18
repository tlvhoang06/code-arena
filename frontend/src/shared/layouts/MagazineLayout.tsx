import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

export interface MagazineLayoutProps extends HTMLAttributes<HTMLDivElement> {
  /** Optional status/command banner rendered only when explicitly provided (kept absent inside AppShell to avoid double headers). */
  headerSlot?: ReactNode;
  /** Quick section navigation rail (full-width bar above grid when provided). */
  navSlot?: ReactNode;
  /** Desktop left rail user identity/profile card (`>= 1280px` only; hidden on `< 1280px` where AppShell header shows identity). */
  profileSlot?: ReactNode;
  /** Bookmarks region: Desktop left rail bottom, Tablet right sidebar top, Mobile bottom stack. */
  bookmarksSlot?: ReactNode;
  /** Legacy left rail region preserved for showcase compatibility when `profileSlot`/`bookmarksSlot` are omitted. */
  leftRail?: ReactNode;
  /** Primary focal region occupying `44fr` beside `gridSlot` (`56fr`) on `>= 1024px`. */
  featuredSlot: ReactNode;
  /** Optional 2x2 mode grid placed beside `featuredSlot` on `>= 1024px`. */
  gridSlot?: ReactNode;
  /** Bottom center-stage slot (e.g., Training Dojo table) rendered below `featuredSlot | gridSlot`. */
  mainBottomSlot?: ReactNode;
  /** Right rail region (e.g., Recommended problems and Leaderboard preview). */
  rightRail?: ReactNode;
  /** Compact full-width footer region anchored below the bento grid. */
  footerSlot?: ReactNode;
}

const LEGACY_SURFACE =
  'rounded-lg border border-border-subtle bg-surface p-4 text-ink-primary ' +
  'motion-safe:transition-[border-color,background-color] motion-safe:duration-200';

/**
 * 3-breakpoint fluid dashboard layout (`>=1280px` 3-col, `1024px–1279px` 2-col, `<1024px` 1-col)
 * capped at `1440px` without `clamp()` rail math or nested bordered wrappers.
 */
export function MagazineLayout({
  headerSlot,
  navSlot,
  profileSlot,
  bookmarksSlot,
  leftRail,
  featuredSlot,
  gridSlot,
  mainBottomSlot,
  rightRail,
  footerSlot,
  className,
  style,
  ...props
}: MagazineLayoutProps) {
  const hasHeader = Boolean(headerSlot);
  const hasNav = Boolean(navSlot);
  const isWireframeMode = Boolean(profileSlot || bookmarksSlot || mainBottomSlot);
  const hasSecondColTopItem = Boolean(bookmarksSlot || (!isWireframeMode && leftRail));

  // Deterministic starting row so optional top banners never collide with explicit row placement
  const bodyRow1 =
    hasHeader && hasNav
      ? 'lg:row-start-3 xl:row-start-3'
      : hasHeader || hasNav
        ? 'lg:row-start-2 xl:row-start-2'
        : 'lg:row-start-1 xl:row-start-1';

  const bodyRow2 =
    hasHeader && hasNav
      ? 'lg:row-start-4 xl:row-start-4'
      : hasHeader || hasNav
        ? 'lg:row-start-3 xl:row-start-3'
        : 'lg:row-start-2 xl:row-start-2';

  const desktopRow1 =
    hasHeader && hasNav
      ? 'xl:row-start-3'
      : hasHeader || hasNav
        ? 'xl:row-start-2'
        : 'xl:row-start-1';

  const desktopRow2 =
    hasHeader && hasNav
      ? 'xl:row-start-4'
      : hasHeader || hasNav
        ? 'xl:row-start-3'
        : 'xl:row-start-2';

  const tabletRow1 =
    hasHeader && hasNav
      ? 'lg:row-start-3'
      : hasHeader || hasNav
        ? 'lg:row-start-2'
        : 'lg:row-start-1';

  const tabletRow2 =
    hasHeader && hasNav
      ? 'lg:row-start-4'
      : hasHeader || hasNav
        ? 'lg:row-start-3'
        : 'lg:row-start-2';

  return (
    <div
      className={cn('mx-auto w-full max-w-[1440px] min-w-0', className)}
      style={style}
      {...props}
    >
      <div
        data-testid="magazine-layout"
        className={cn(
          'grid w-full grid-cols-1 items-start gap-3',
          'lg:grid-cols-[minmax(0,1fr)_240px] lg:grid-rows-[auto_1fr] lg:gap-4',
          'xl:grid-cols-[220px_minmax(0,1fr)_220px] xl:grid-rows-[auto_1fr] xl:gap-4'
        )}
      >
        {hasHeader ? (
          <div className={cn('col-span-full min-w-0', LEGACY_SURFACE)}>{headerSlot}</div>
        ) : null}

        {navSlot ? (
          <nav
            aria-label="Arena quick navigation"
            className={cn(
              'col-span-full flex min-w-0 flex-row flex-wrap items-center gap-2',
              LEGACY_SURFACE
            )}
          >
            {navSlot}
          </nav>
        ) : null}

        {profileSlot ? (
          <aside
            aria-label="Phiên đấu thủ"
            className={cn('hidden min-w-0 flex-col gap-4 xl:flex xl:col-start-1', desktopRow1)}
          >
            {profileSlot}
          </aside>
        ) : leftRail ? (
          <aside
            aria-label="Arena session and bookmarks"
            className={cn(
              'min-w-0 flex flex-col gap-4',
              !isWireframeMode && LEGACY_SURFACE,
              'lg:col-start-2',
              tabletRow1,
              'xl:col-start-1 xl:row-span-2',
              desktopRow1
            )}
          >
            {leftRail}
          </aside>
        ) : null}

        <section
          aria-label="Arena spotlight"
          className={cn(
            'min-w-0 flex flex-col gap-3 lg:gap-4 @container/ca-stage',
            !isWireframeMode && LEGACY_SURFACE,
            'lg:col-start-1 lg:row-span-2 xl:col-start-2 xl:row-span-2',
            bodyRow1
          )}
        >
          <div
            className={cn(
              'min-w-0',
              gridSlot
                ? 'grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,44fr)_minmax(0,56fr)] lg:items-stretch lg:gap-4'
                : 'flex flex-col gap-4'
            )}
          >
            <div className="min-w-0 flex flex-col justify-between gap-4">{featuredSlot}</div>
            {gridSlot ? <div className="min-w-0 flex flex-col">{gridSlot}</div> : null}
          </div>

          {mainBottomSlot ? (
            <div className="min-w-0 @container/ca-table">{mainBottomSlot}</div>
          ) : null}
        </section>

        {rightRail ? (
          <aside
            aria-label="Arena highlights and specifications"
            className={cn(
              'min-w-0 flex flex-col gap-3 lg:gap-4',
              !isWireframeMode && LEGACY_SURFACE,
              'xl:col-start-3 xl:row-span-2',
              desktopRow1,
              hasSecondColTopItem
                ? cn('lg:col-start-2', tabletRow2)
                : cn('lg:col-start-2 lg:row-span-2', tabletRow1)
            )}
          >
            {rightRail}
          </aside>
        ) : null}

        {bookmarksSlot ? (
          <section
            aria-label="Bookmarks"
            className={cn(
              'min-w-0 lg:col-start-2',
              tabletRow1,
              'xl:col-start-1',
              desktopRow2,
              !profileSlot && !leftRail && bodyRow2
            )}
          >
            {bookmarksSlot}
          </section>
        ) : null}

        {footerSlot ? (
          <footer className="col-span-full flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface px-4 py-3 text-xs text-ink-muted">
            {footerSlot}
          </footer>
        ) : null}
      </div>
    </div>
  );
}
