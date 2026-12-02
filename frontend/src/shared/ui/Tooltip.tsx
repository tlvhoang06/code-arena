import * as React from 'react';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { cn } from '@/shared/lib/cn';

/** Global delay/skip-delay provider required once around Tooltip usages. */
export const TooltipProvider = TooltipPrimitive.Provider;

/** Accessible Radix Tooltip root container. */
export const Tooltip = TooltipPrimitive.Root;

/** Interactive target element that triggers the Tooltip on hover or focus. */
export const TooltipTrigger = TooltipPrimitive.Trigger;

/** Portaled Tooltip callout bubble styled with elevated surface tokens. */
export const TooltipContent = React.forwardRef<
  React.ComponentRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(({ className, sideOffset = 6, ...props }, ref) => (
  <TooltipPrimitive.Portal>
    <TooltipPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      className={cn(
        'z-50 overflow-hidden rounded-sm border border-border-muted bg-elevated px-2.5 py-1.5 text-xs font-medium text-ink-primary shadow-md',
        className
      )}
      {...props}
    />
  </TooltipPrimitive.Portal>
));
TooltipContent.displayName = TooltipPrimitive.Content.displayName;
