import * as React from 'react';
import { cn } from '@/shared/lib/cn';
import { MascotSlot } from './MascotSlot';

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  description?: string;
  action?: React.ReactNode;
  mascot?: React.ReactNode;
}

/** DoD-compliant empty data view pairing a mascot slot with clear next-step guidance. */
export function EmptyState({
  title,
  description,
  action,
  mascot,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border-muted bg-subtle/50 p-8 text-center',
        className
      )}
      {...props}
    >
      {mascot === undefined ? <MascotSlot mood="empty" size="md" /> : mascot}
      <div className="flex flex-col gap-1">
        <h3 className="text-base font-semibold text-ink-primary text-balance">{title}</h3>
        {description ? (
          <p className="max-w-md text-sm text-ink-muted text-pretty">{description}</p>
        ) : null}
      </div>
      {action ? <div className="mt-1 flex items-center justify-center gap-2">{action}</div> : null}
    </div>
  );
}
