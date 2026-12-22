import type { ReactNode } from 'react';
import { Group, Panel, Separator } from 'react-resizable-panels';
import { GripHorizontal, GripVertical } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

export interface ResizableSplitLayoutProps {
  /** Split axis passed to react-resizable-panels v4 Group. Defaults to `'horizontal'`. */
  orientation?: 'horizontal' | 'vertical';
  /** Content rendered inside the primary (left or top) resizable panel. */
  primary: ReactNode;
  /** Content rendered inside the secondary (right or bottom) resizable panel. */
  secondary: ReactNode;
  /** Initial percentage size (0-100) for the primary panel. Defaults to `50`. */
  defaultPrimarySize?: number;
  /** Minimum percentage size (0-100) for the primary panel. Defaults to `20`. */
  minPrimarySize?: number;
  /** Whether the primary panel can be collapsed to 0%. Defaults to `false`. */
  collapsiblePrimary?: boolean;
  /** Hides the secondary pane and separator while keeping primary mounted in place. */
  hideSecondary?: boolean;
}

/**
 * Two-pane resizable split layout built on `react-resizable-panels` v4.
 * Keeps `Panel` and `Separator` as direct DOM children of `Group` and applies
 * percentage units explicitly per v4 size-interpretation rules.
 */
export function ResizableSplitLayout({
  orientation = 'horizontal',
  primary,
  secondary,
  defaultPrimarySize = 50,
  minPrimarySize = 20,
  collapsiblePrimary = false,
  hideSecondary = false,
}: ResizableSplitLayoutProps) {
  const clampedDefault = Math.min(90, Math.max(10, defaultPrimarySize));
  const clampedMin = Math.min(clampedDefault, Math.max(5, minPrimarySize));
  const secondaryDefault = 100 - clampedDefault;
  const secondaryMin = Math.min(15, secondaryDefault);
  const isHorizontal = orientation === 'horizontal';

  return (
    <Group
      orientation={orientation}
      className="h-full w-full min-h-0 min-w-0 flex-1"
    >
      <Panel
        defaultSize={hideSecondary ? '100%' : `${clampedDefault}%`}
        minSize={`${clampedMin}%`}
        collapsible={collapsiblePrimary}
        collapsedSize={collapsiblePrimary ? '0%' : undefined}
        className="min-h-0 min-w-0 overflow-auto"
      >
        {primary}
      </Panel>
      {!hideSecondary ? (
        <>
          <Separator
            aria-label={
              isHorizontal ? 'Resize panels horizontally' : 'Resize panels vertically'
            }
            className={cn(
              'relative flex shrink-0 items-center justify-center bg-border-subtle transition-colors',
              'hover:bg-brand/60 data-[separator=active]:bg-brand',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
              isHorizontal ? 'w-1.5 cursor-col-resize' : 'h-1.5 cursor-row-resize'
            )}
          >
            {isHorizontal ? (
              <GripVertical
                className="size-3.5 text-ink-muted pointer-events-none"
                aria-hidden="true"
              />
            ) : (
              <GripHorizontal
                className="size-3.5 text-ink-muted pointer-events-none"
                aria-hidden="true"
              />
            )}
          </Separator>
          <Panel
            defaultSize={`${secondaryDefault}%`}
            minSize={`${secondaryMin}%`}
            className="min-h-0 min-w-0 overflow-auto"
          >
            {secondary}
          </Panel>
        </>
      ) : null}
    </Group>
  );
}
