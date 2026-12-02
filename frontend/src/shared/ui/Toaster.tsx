import { Toaster as SonnerToaster, toast, type ToasterProps } from 'sonner';
import { useTheme } from '@/core/theme/ThemeProvider';
import { cn } from '@/shared/lib/cn';

/** Sonner toast viewport synced to CodeArena's active ThemeProvider mode. */
export function Toaster({ toastOptions, ...props }: ToasterProps) {
  const { theme } = useTheme();
  const customClassNames = toastOptions?.classNames;

  return (
    <SonnerToaster
      theme={theme}
      position="bottom-right"
      toastOptions={{
        ...toastOptions,
        classNames: {
          ...customClassNames,
          toast: cn(
            'rounded-md border border-border-muted bg-surface text-ink-primary shadow-lg font-sans',
            customClassNames?.toast
          ),
          title: cn('text-sm font-medium text-ink-primary', customClassNames?.title),
          description: cn('text-xs text-ink-secondary', customClassNames?.description),
          actionButton: cn(
            'bg-brand text-brand-foreground rounded-sm text-xs font-medium',
            customClassNames?.actionButton
          ),
          cancelButton: cn(
            'bg-elevated text-ink-secondary rounded-sm text-xs font-medium',
            customClassNames?.cancelButton
          ),
        },
      }}
      {...props}
    />
  );
}

export { toast };
