import * as React from 'react';
import { cn } from '@/shared/lib/cn';

export interface TableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  /** Accessible table caption rendered visually hidden (`sr-only`) for screen readers. */
  caption?: string;
}

/** Responsive data table wrapped in an `overflow-x-auto` surface container. */
export const Table = React.forwardRef<HTMLTableElement, TableProps>(
  ({ className, caption, children, ...props }, ref) => (
    <div className="w-full overflow-x-auto overscroll-x-contain rounded-lg border border-border-subtle bg-surface">
      <table
        ref={ref}
        className={cn('w-full caption-bottom text-sm text-ink-primary', className)}
        {...props}
      >
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        {children}
      </table>
    </div>
  )
);
Table.displayName = 'Table';

/** Table `<thead>` header section. */
export const TableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <thead
    ref={ref}
    className={cn(
      'border-b border-border-subtle bg-subtle text-xs font-medium uppercase tracking-wider text-ink-muted [&_tr]:border-b [&_tr]:border-border-subtle',
      className
    )}
    {...props}
  />
));
TableHeader.displayName = 'TableHeader';

/** Table `<tbody>` rows container. */
export const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tbody ref={ref} className={cn('[&_tr:last-child]:border-0', className)} {...props} />
));
TableBody.displayName = 'TableBody';

/** Table `<tr>` row with hover highlight. */
export const TableRow = React.forwardRef<
  HTMLTableRowElement,
  React.HTMLAttributes<HTMLTableRowElement>
>(({ className, ...props }, ref) => (
  <tr
    ref={ref}
    className={cn(
      'border-b border-border-subtle transition-colors hover:bg-elevated/60 data-[state=selected]:bg-brand-soft',
      className
    )}
    {...props}
  />
));
TableRow.displayName = 'TableRow';

/** Table `<th>` column heading cell (defaults to `scope="col"`). */
export const TableHead = React.forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement>
>(({ className, scope = 'col', ...props }, ref) => (
  <th
    ref={ref}
    scope={scope}
    className={cn(
      'h-10 px-4 text-left align-middle font-medium text-ink-muted [&:has([role=checkbox])]:pr-0',
      className
    )}
    {...props}
  />
));
TableHead.displayName = 'TableHead';

/** Table `<td>` data cell. */
export const TableCell = React.forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <td
    ref={ref}
    className={cn('px-4 py-3 align-middle text-ink-primary [&:has([role=checkbox])]:pr-0', className)}
    {...props}
  />
));
TableCell.displayName = 'TableCell';
