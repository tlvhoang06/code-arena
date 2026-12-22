import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

export const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium select-none touch-manipulation',
    'transition-[transform,box-shadow,background-color,border-color,color,opacity] duration-150',
    'outline-none focus-visible:ring-2 focus-visible:ring-[var(--ca-focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ca-bg-app)]',
    'disabled:pointer-events-none disabled:opacity-50 aria-[disabled=true]:pointer-events-none aria-[disabled=true]:opacity-50',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0',
  ].join(' '),
  {
    variants: {
      variant: {
        tactile:
          'bg-brand text-brand-foreground hover:bg-brand-hover shadow-[0_4px_0_0_var(--ca-brand-lip)] active:translate-y-[3px] active:shadow-none disabled:shadow-none aria-[disabled=true]:shadow-none',
        primary: 'bg-brand text-brand-foreground hover:bg-brand-hover',
        pill: 'rounded-full bg-brand text-brand-foreground hover:bg-brand-hover',
        secondary:
          'bg-elevated text-ink-primary border border-border-muted hover:bg-surface-hover hover:border-border-strong',
        outline:
          'bg-transparent text-ink-primary border border-border-muted hover:bg-surface-hover hover:border-border-strong',
        ghost: 'bg-transparent text-ink-secondary hover:bg-surface-hover hover:text-ink-primary',
        danger: 'bg-[var(--ca-danger-bg)] text-[var(--ca-danger-foreground)] hover:opacity-90',
      },
      shape: {
        default: 'rounded-md',
        pill: 'rounded-full',
      },
      size: {
        sm: 'h-8 px-3 text-xs [&_svg]:size-3.5',
        md: 'h-9 px-4 text-sm [&_svg]:size-4',
        lg: 'h-11 px-5 text-base [&_svg]:size-4',
        icon: 'size-9 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 [&_svg]:size-4',
      },
    },
    compoundVariants: [
      {
        variant: 'pill',
        class: 'rounded-full',
      },
    ],
    defaultVariants: {
      variant: 'primary',
      shape: 'default',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  isLoading?: boolean;
  asChild?: boolean;
}

/** Tactile, pill, and standard action button supporting loading state and Radix Slot composition. */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      shape,
      size,
      isLoading = false,
      asChild = false,
      disabled,
      onClick,
      type,
      children,
      ...props
    },
    ref
  ) => {
    const isDisabled = Boolean(disabled || isLoading);
    const classes = cn(buttonVariants({ variant, shape, size }), className);

    if (asChild) {
      const { onClickCapture, onKeyDownCapture, tabIndex, ...slotProps } = props;

      const handleSlotClick: React.MouseEventHandler<HTMLButtonElement> = (event) => {
        if (isDisabled) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        onClickCapture?.(event);
        onClick?.(event);
      };

      const handleSlotKeyDownCapture: React.KeyboardEventHandler<HTMLButtonElement> = (event) => {
        if (isDisabled && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        onKeyDownCapture?.(event);
      };

      return (
        <Slot
          ref={ref}
          className={classes}
          aria-disabled={isDisabled || undefined}
          aria-busy={isLoading || undefined}
          data-disabled={isDisabled ? '' : undefined}
          tabIndex={isDisabled ? -1 : tabIndex}
          onClickCapture={handleSlotClick}
          onKeyDownCapture={handleSlotKeyDownCapture}
          {...slotProps}
        >
          {children}
        </Slot>
      );
    }

    return (
      <button
        ref={ref}
        type={type ?? 'button'}
        disabled={isDisabled}
        aria-busy={isLoading || undefined}
        className={classes}
        onClick={isDisabled ? undefined : onClick}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="animate-spin" aria-hidden="true" data-icon="inline-start" />
        ) : null}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
