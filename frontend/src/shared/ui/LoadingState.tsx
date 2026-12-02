import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

export interface LoadingStateProps extends React.HTMLAttributes<HTMLDivElement> {
  label?: string;
  variant?: 'spinner' | 'skeleton';
  rows?: number;
}

/** Accessible loading indicator supporting spinner and multi-row skeleton modes. */
export function LoadingState({
  label = 'Loading…',
  variant = 'spinner',
  rows = 3,
  className,
  ...props
}: LoadingStateProps) {
  if (variant === 'skeleton') {
    const rowCount = Math.max(1, rows);
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className={cn('flex w-full flex-col gap-2.5', className)}
        {...props}
      >
        <span className="sr-only">{label}</span>
        {Array.from({ length: rowCount }, (_, index) => (
          <div
            key={index}
            aria-hidden="true"
            className={cn(
              'h-4 animate-pulse rounded-md bg-elevated',
              index === rowCount - 1 && rowCount > 1 ? 'w-3/4' : 'w-full'
            )}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn(
        'flex flex-col items-center justify-center gap-3 py-8 text-center',
        className
      )}
      {...props}
    >
      <Loader2 className="size-6 animate-spin text-brand" aria-hidden="true" />
      <span className="text-sm text-ink-muted">{label}</span>
    </div>
  );
}
