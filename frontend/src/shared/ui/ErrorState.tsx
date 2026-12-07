import * as React from 'react';
import { RotateCcw } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Button } from './Button';
import { MascotSlot } from './MascotSlot';

export interface ErrorStateProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  message: string;
  onRetry?: () => void;
  action?: React.ReactNode;
  mascot?: React.ReactNode;
}

/** DoD-compliant error recovery view displaying failure details and optional retry action. */
export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  action,
  mascot,
  className,
  ...props
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-lg border border-danger/30 bg-danger/5 p-8 text-center',
        className
      )}
      {...props}
    >
      {mascot === undefined ? <MascotSlot mood="error" size="md" /> : mascot}
      <div className="flex flex-col gap-1">
        <h3 className="text-base font-semibold text-ink-primary text-balance">{title}</h3>
        <p className="max-w-md text-sm text-ink-secondary text-pretty">{message}</p>
      </div>
      {onRetry || action ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {onRetry ? (
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RotateCcw aria-hidden="true" data-icon="inline-start" />
              Retry
            </Button>
          ) : null}
          {action}
        </div>
      ) : null}
    </div>
  );
}
