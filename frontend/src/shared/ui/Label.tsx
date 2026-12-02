import * as React from 'react';
import { cn } from '@/shared/lib/cn';

export type LabelProps = React.LabelHTMLAttributes<HTMLLabelElement>;

/** Form field label bound to a control via `htmlFor` or wrapping. */
export const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, ...props }, ref) => (
    <label
      ref={ref}
      className={cn(
        'text-sm font-medium leading-none text-ink-secondary peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
        className
      )}
      {...props}
    />
  )
);

Label.displayName = 'Label';
