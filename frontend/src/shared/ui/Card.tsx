import * as React from 'react';
import { cn } from '@/shared/lib/cn';

/** Elevated surface container with sharp `--ca-radius-lg` geometry. */
export const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'rounded-lg border border-border-subtle bg-surface text-ink-primary',
        className
      )}
      {...props}
    />
  )
);
Card.displayName = 'Card';

/** Top header section for a Card containing title and description. */
export const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex flex-col gap-1.5 p-5', className)} {...props} />
  )
);
CardHeader.displayName = 'CardHeader';

/** Card heading title styled with high-contrast primary ink. */
export const CardTitle = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'text-base font-semibold leading-snug tracking-tight text-ink-primary text-balance',
        className
      )}
      {...props}
    />
  )
);
CardTitle.displayName = 'CardTitle';

/** Supporting muted subtitle inside CardHeader. */
export const CardDescription = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('text-sm text-ink-muted text-pretty', className)} {...props} />
));
CardDescription.displayName = 'CardDescription';

/** Main body slot of a Card. */
export const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('p-5 pt-0', className)} {...props} />
  )
);
CardContent.displayName = 'CardContent';

/** Bottom action row inside a Card. */
export const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex items-center gap-3 p-5 pt-0', className)} {...props} />
  )
);
CardFooter.displayName = 'CardFooter';
