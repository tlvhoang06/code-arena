import type { ReactNode } from 'react';
import { Bookmark } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/shared/lib/cn';
import { Badge, type BadgeProps } from './Badge';

export interface DataRowProps {
  indexLabel?: string;
  title: string;
  subtitle?: string;
  to: string;
  difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
  meta?: ReactNode;
  bookmarked?: boolean;
  onToggleBookmark?: () => void;
  bookmarkAriaLabel?: string;
  action?: ReactNode;
  compact?: boolean;
  as?: 'li' | 'div';
  className?: string;
}

const DIFFICULTY_TONE: Record<'EASY' | 'MEDIUM' | 'HARD', NonNullable<BadgeProps['tone']>> = {
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard',
};

/**
 * Flat 1px-divided data row primitive matching CodeArena Style Lab `04 Data Row & Badges`.
 */
export function DataRow({
  indexLabel,
  title,
  subtitle,
  to,
  difficulty,
  meta,
  bookmarked = false,
  onToggleBookmark,
  bookmarkAriaLabel,
  action,
  compact = false,
  as = 'li',
  className,
}: DataRowProps) {
  const Root = as;

  return (
    <Root
      className={cn(
        'flex items-center justify-between gap-2.5 border-b border-border-subtle px-2.5 transition-colors last:border-b-0 hover:bg-surface-hover',
        compact ? 'py-2' : 'py-3',
        className
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        {indexLabel ? (
          <span className="shrink-0 font-mono text-xs ca-tabular text-ink-muted">
            {indexLabel}
          </span>
        ) : null}

        <Link to={to} className="group min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-ink-primary group-hover:underline">
            {title}
          </span>
          {subtitle ? (
            <span className="mt-0.5 block truncate text-[11px] text-ink-muted">{subtitle}</span>
          ) : null}
        </Link>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {meta}
        {difficulty ? (
          <Badge tone={DIFFICULTY_TONE[difficulty]} mono>
            {difficulty}
          </Badge>
        ) : null}
        {onToggleBookmark ? (
          <button
            type="button"
            onClick={onToggleBookmark}
            aria-label={bookmarkAriaLabel ?? (bookmarked ? `Bỏ ghim ${title}` : `Ghim ${title}`)}
            aria-pressed={bookmarked}
            className={cn(
              'inline-flex size-7 items-center justify-center rounded-sm border border-border-subtle transition-colors hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ca-focus-ring)] [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11',
              bookmarked ? 'text-ink-primary' : 'text-ink-muted'
            )}
          >
            <Bookmark className={cn('size-3.5', bookmarked && 'fill-current')} aria-hidden="true" />
          </button>
        ) : null}
        {action}
      </div>
    </Root>
  );
}
