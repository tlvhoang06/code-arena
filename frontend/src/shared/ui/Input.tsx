import * as React from 'react';
import { cn } from '@/shared/lib/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
}

/** Single-line text input with semantic tokens and accessible inline validation error display. */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', error, id, 'aria-describedby': ariaDescribedBy, 'aria-invalid': ariaInvalid, ...props }, ref) => {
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
        <input
          ref={ref}
          id={id}
          type={type}
          aria-invalid={error ? true : ariaInvalid}
          aria-describedby={describedBy}
          className={cn(
            'flex h-9 w-full rounded-md border border-border-muted bg-elevated px-3 py-1.5 text-sm text-ink-primary',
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

Input.displayName = 'Input';
