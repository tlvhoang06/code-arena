import type { ReactNode } from 'react';

export interface DataListLayoutProps {
  /** Optional header block (typically `PageHeader`). */
  header?: ReactNode;
  /** Optional filter/search toolbar rendered above the main data view. */
  toolbar?: ReactNode;
  /** Primary list, table, or card grid content. */
  content: ReactNode;
  /** Optional footer block (typically pagination or summary metadata). */
  footer?: ReactNode;
}

/**
 * Composable vertical layout for data-driven browsing and management screens
 * (problem banks, contest lists, submission history, leaderboards, and admin tables).
 */
export function DataListLayout({
  header,
  toolbar,
  content,
  footer,
}: DataListLayoutProps) {
  return (
    <div className="flex flex-col gap-4">
      {header ? <div>{header}</div> : null}
      {toolbar ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface px-4 py-3">
          {toolbar}
        </div>
      ) : null}
      <div className="min-w-0">{content}</div>
      {footer ? (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {footer}
        </div>
      ) : null}
    </div>
  );
}
