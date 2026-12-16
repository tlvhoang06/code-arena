import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

export const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-mono font-medium uppercase tracking-[0.08em] select-none touch-manipulation',
    'transition-[transform,box-shadow,background-color,border-color,color,opacity] duration-150',
    // Buttons never change colour: hover, press, focus and "current" draw an outline.
    'outline-offset-2 outline-ink-primary hover:outline-1 focus-visible:outline-2 active:outline-2',
    'aria-[current=page]:font-bold aria-[current=page]:outline-2 aria-pressed:outline-2',
    'disabled:aria-busy:opacity-100',
    'disabled:pointer-events-none disabled:opacity-50 aria-[disabled=true]:pointer-events-none aria-[disabled=true]:opacity-50',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0',
  ].join(' '),
  {
    variants: {
      variant: {
        tactile:
          'bg-brand text-brand-foreground border border-brand shadow-[0_4px_0_0_var(--ca-brand-lip)] active:shadow-none disabled:shadow-none aria-[disabled=true]:shadow-none',
        primary: 'bg-brand text-brand-foreground border border-brand',
        secondary: 'bg-transparent text-ink-primary border border-border-strong',
        outline: 'bg-transparent text-ink-primary border border-border-strong',
        ghost: 'bg-transparent text-ink-primary border border-transparent',
        danger: 'bg-danger text-white border border-danger',
      },
      size: {
        sm: 'h-8 px-3 text-xs [&_svg]:size-3.5',
        md: 'h-9 px-4 text-sm [&_svg]:size-4',
        lg: 'h-11 px-5 text-base [&_svg]:size-4',
        icon: 'size-9 [&_svg]:size-4',
      },
    },
    defaultVariants: {
      variant: 'primary',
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

/** Tactile and standard action button supporting loading state and Radix Slot composition. */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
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
    const classes = cn(buttonVariants({ variant, size }), className);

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
