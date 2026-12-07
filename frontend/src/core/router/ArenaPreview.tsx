import { ArrowLeft, CheckCircle2, Code2, Home, Moon, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTheme } from '@/core/theme/ThemeProvider';
import { PageHeader, ResizableSplitLayout, WorkspaceShell } from '@/shared/layouts';
import {
  Badge,
  Button,
  Card,
  CardContent,
  MascotSlot,
} from '@/shared/ui';

export type ArenaPreviewWireframeKind = 'match' | 'lobby' | 'contest' | 'leaderboard' | 'console';

export interface ArenaPreviewProps {
  /** Preview presentation shell: standard AppShell section vs full-viewport WorkspaceShell. */
  variant?: 'page' | 'workspace';
  title: string;
  description: string;
  sectionTitle?: string;
  /** Up to 3 short bullet highlights describing what this mode will deliver. */
  highlights: readonly string[];
  wireframe?: ArenaPreviewWireframeKind;
  /** Optional workspace header fields when `variant === 'workspace'`. */
  modeLabel?: string;
  centerLabel?: string;
  backTo?: string;
  backLabel?: string;
}

function StaticWireframe({ kind }: { kind: ArenaPreviewWireframeKind }) {
  return (
    <div
      data-testid="arena-preview-wireframe"
      aria-hidden="true"
      className="rounded-lg border border-border-subtle bg-subtle/60 p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-border-subtle pb-2">
        <div className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-danger/70" />
          <span className="size-2 rounded-full bg-warning/70" />
          <span className="size-2 rounded-full bg-success/70" />
        </div>
        <span className="h-2 w-20 rounded-sm bg-border-muted/60" />
      </div>

      {kind === 'match' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-2 rounded-md border border-border-subtle bg-surface p-3">
            <div className="flex items-center justify-between">
              <span className="h-2.5 w-20 rounded-sm bg-brand/40" />
              <span className="h-2.5 w-10 rounded-sm bg-info/40" />
            </div>
            <div className="h-2 w-full rounded-sm bg-border-subtle" />
            <div className="h-2 w-4/5 rounded-sm bg-border-subtle" />
            <div className="h-12 w-full rounded-sm border border-dashed border-border-muted bg-app/60" />
          </div>
          <div className="space-y-2 rounded-md border border-border-subtle bg-surface p-3">
            <div className="flex items-center justify-between">
              <span className="h-2.5 w-16 rounded-sm bg-border-strong/50" />
              <span className="h-2.5 w-12 rounded-sm bg-success/40" />
            </div>
            <div className="h-16 w-full rounded-sm bg-app/70 p-2">
              <svg viewBox="0 0 120 40" className="h-full w-full">
                <polyline
                  points="4,30 28,22 52,26 78,12 114,8"
                  fill="none"
                  stroke="var(--ca-brand)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>
        </div>
      ) : kind === 'leaderboard' ? (
        <div className="space-y-2">
          {[88, 72, 60, 48].map((w, idx) => (
            <div
              key={w}
              className="flex items-center justify-between gap-3 rounded-md border border-border-subtle bg-surface px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <span className="grid size-5 place-items-center rounded-sm bg-brand-soft font-mono text-[10px] font-bold text-brand">
                  {idx + 1}
                </span>
                <span className="h-2.5 rounded-sm bg-border-strong/50" style={{ width: `${w}px` }} />
              </div>
              <span className="h-2.5 w-12 rounded-sm bg-brand/40" />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-2">
            <div className="h-10 rounded-md border border-border-subtle bg-surface p-2">
              <div className="h-2 w-10 rounded-sm bg-brand/45" />
              <div className="mt-1.5 h-2 w-14 rounded-sm bg-border-subtle" />
            </div>
            <div className="h-10 rounded-md border border-border-subtle bg-surface p-2">
              <div className="h-2 w-12 rounded-sm bg-info/45" />
              <div className="mt-1.5 h-2 w-10 rounded-sm bg-border-subtle" />
            </div>
            <div className="h-10 rounded-md border border-border-subtle bg-surface p-2">
              <div className="h-2 w-8 rounded-sm bg-warning/45" />
              <div className="mt-1.5 h-2 w-12 rounded-sm bg-border-subtle" />
            </div>
          </div>
          <div className="h-14 rounded-md border border-dashed border-border-muted bg-surface/80 p-2.5">
            <div className="h-2 w-3/5 rounded-sm bg-border-muted" />
            <div className="mt-2 h-2 w-2/5 rounded-sm bg-border-subtle" />
          </div>
        </div>
      )}
    </div>
  );
}

function PreviewCore({
  title,
  description,
  highlights,
  wireframe = 'lobby',
  hideWireframe = false,
}: Pick<ArenaPreviewProps, 'title' | 'description' | 'highlights' | 'wireframe'> & {
  hideWireframe?: boolean;
}) {
  const cappedHighlights = highlights.slice(0, 3);

  return (
    <div
      data-testid="arena-preview"
      className={
        hideWireframe
          ? 'flex flex-col gap-4'
          : 'grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center'
      }
    >
      <div className={hideWireframe ? 'flex flex-col gap-4' : 'flex flex-col gap-4 lg:col-span-6'}>
        <div className="flex items-center gap-3">
          <MascotSlot mood="waiting" size="md" />
          <div className="flex flex-col gap-1">
            <Badge tone="brand" mono className="w-fit">
              Đang hoàn thiện
            </Badge>
            <h2 className="text-lg font-bold tracking-tight text-ink-primary">{title}</h2>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-ink-secondary">{description}</p>

        {cappedHighlights.length > 0 ? (
          <ul className="flex flex-col gap-2 text-sm text-ink-secondary">
            {cappedHighlights.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0 text-brand"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button asChild variant="tactile" size="sm">
            <Link to="/practice">
              <Code2 aria-hidden="true" data-icon="inline-start" />
              Về Practice Dojo
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/">
              <Home aria-hidden="true" data-icon="inline-start" />
              Về Dashboard
            </Link>
          </Button>
        </div>
      </div>

      {!hideWireframe ? (
        <div className="lg:col-span-6">
          <StaticWireframe kind={wireframe} />
        </div>
      ) : null}
    </div>
  );
}

/**
 * Unified zero-dead-end preview template shared across upcoming Arena modules and workspaces.
 */
export function ArenaPreview({
  variant = 'page',
  title,
  description,
  sectionTitle,
  highlights,
  wireframe = 'lobby',
  modeLabel = 'PREVIEW',
  centerLabel = 'Đang hoàn thiện',
  backTo = '/',
  backLabel = 'Arena',
}: ArenaPreviewProps) {
  const { theme, toggleTheme } = useTheme();

  if (variant === 'workspace') {
    return (
      <WorkspaceShell
        leftSlot={
          <>
            <Button asChild variant="ghost" size="sm">
              <Link to={backTo}>
                <ArrowLeft aria-hidden="true" />
                {backLabel}
              </Link>
            </Button>
            <Badge tone="brand" mono>
              {modeLabel}
            </Badge>
            <span className="truncate text-sm font-semibold text-ink-primary">{title}</span>
          </>
        }
        centerSlot={
          <Badge tone="neutral" mono>
            {centerLabel}
          </Badge>
        }
        rightSlot={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={toggleTheme}
          >
            {theme === 'dark' ? (
              <Sun className="size-4" aria-hidden="true" />
            ) : (
              <Moon className="size-4" aria-hidden="true" />
            )}
          </Button>
        }
      >
        <ResizableSplitLayout
          orientation="horizontal"
          defaultPrimarySize={55}
          minPrimarySize={30}
          primary={
            <div className="flex h-full items-center overflow-y-auto bg-surface p-6">
              <div className="w-full">
                <PreviewCore
                  title={title}
                  description={description}
                  highlights={highlights}
                  wireframe={wireframe}
                  hideWireframe
                />
              </div>
            </div>
          }
          secondary={
            <div className="flex h-full flex-col justify-center gap-4 bg-subtle/50 p-6">
              <Badge tone="neutral" mono className="w-fit">
                Bản nháp giao diện đấu trường
              </Badge>
              <StaticWireframe kind={wireframe} />
            </div>
          }
        />
      </WorkspaceShell>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={title}
        description={description}
        breadcrumbs={[
          { label: 'Arena', to: '/' },
          { label: sectionTitle ?? title },
        ]}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/">
              <ArrowLeft aria-hidden="true" data-icon="inline-start" />
              Về Dashboard
            </Link>
          </Button>
        }
      />

      <Card>
        <CardContent className="p-6">
          <PreviewCore
            title={title}
            description={description}
            highlights={highlights}
            wireframe={wireframe}
          />
        </CardContent>
      </Card>
    </div>
  );
}
