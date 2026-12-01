import { Toaster as SonnerToaster, toast, type ToasterProps } from 'sonner';
import { useTheme } from '@/core/theme/ThemeProvider';

/** Sonner toast viewport synced to CodeArena's active ThemeProvider mode. */
export function Toaster({ toastOptions, ...props }: ToasterProps) {
  const { theme } = useTheme();

  return (
    <SonnerToaster
      theme={theme}
      position="bottom-right"
      toastOptions={{
        classNames: {
          toast:
            'rounded-md border border-border-muted bg-surface text-ink-primary shadow-lg font-sans',
          title: 'text-sm font-medium text-ink-primary',
          description: 'text-xs text-ink-secondary',
          actionButton: 'bg-brand text-brand-foreground rounded-sm text-xs font-medium',
          cancelButton: 'bg-elevated text-ink-secondary rounded-sm text-xs font-medium',
        },
        ...toastOptions,
      }}
      {...props}
    />
  );
}

export { toast };
