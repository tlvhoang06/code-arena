import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/shared/lib/cn';

export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs font-medium leading-tight whitespace-nowrap',
  {
    variants: {
      tone: {
        neutral: 'border-border-muted bg-elevated text-ink-secondary',
        brand: 'border-brand/30 bg-brand-soft text-brand',
        success: 'border-success/30 bg-success/15 text-success',
        warning: 'border-warning/30 bg-warning/15 text-warning',
        danger: 'border-danger/30 bg-danger/15 text-danger',
        info: 'border-info/30 bg-info/15 text-info',
        purple: 'border-purple/30 bg-purple/15 text-purple',
      },
      mono: {
        true: 'font-mono ca-tabular tabular-nums',
        false: '',
      },
    },
    defaultVariants: {
      tone: 'neutral',
      mono: false,
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

/** Compact semantic status badge with optional monospace tabular numeric styling. */
export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, tone, mono, ...props }, ref) => (
    <span ref={ref} className={cn(badgeVariants({ tone, mono }), className)} {...props} />
  )
);

Badge.displayName = 'Badge';
