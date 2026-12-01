import * as React from 'react';
import { cn } from '@/shared/lib/cn';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: string;
}

/** Multi-line textarea input with semantic tokens and accessible inline validation error display. */
export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, id, 'aria-describedby': ariaDescribedBy, 'aria-invalid': ariaInvalid, ...props }, ref) => {
    const generatedId = React.useId();
    const errorId = error ? `${id ?? generatedId}-error` : undefined;
    const describedBy = [ariaDescribedBy, errorId].filter(Boolean).join(' ') || undefined;
    const isInvalid =
      Boolean(error) ||
      ariaInvalid === true ||
      ariaInvalid === 'true' ||
      ariaInvalid === 'grammar' ||
      ariaInvalid === 'spelling';

    return (
      <div className="flex w-full flex-col gap-1.5">
        <textarea
          ref={ref}
          id={id}
          aria-invalid={error ? true : ariaInvalid}
          aria-describedby={describedBy}
          className={cn(
            'flex min-h-[88px] w-full rounded-md border border-border-muted bg-elevated px-3 py-2 text-sm text-ink-primary',
            'placeholder:text-ink-muted transition-[border-color,box-shadow] duration-150',
            'outline-none focus-visible:ring-2 focus-visible:ring-[var(--ca-brand)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ca-bg-app)]',
            'disabled:cursor-not-allowed disabled:opacity-50',
            isInvalid && 'border-danger focus-visible:ring-[var(--ca-danger)]',
            className
          )}
          {...props}
        />
        {error ? (
          <p id={errorId} role="alert" className="text-xs text-danger">
            {error}
          </p>
        ) : null}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';
