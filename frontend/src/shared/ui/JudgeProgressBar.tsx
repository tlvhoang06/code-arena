// Adapted from Lucian UX/UI Prompt #083 · MIT License (c) 2026 Seokwoooo
import * as React from 'react';
import { Check, Loader2, Terminal, XCircle } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Badge } from './Badge';

export type JudgeProgressStatus = 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'SYSTEM_ERROR';

export interface JudgeProgressStep {
  id: string;
  label: string;
  time?: string;
  state: 'running' | 'done' | 'error';
}

export interface JudgeProgressBarProps extends React.HTMLAttributes<HTMLDivElement> {
  status: JudgeProgressStatus;
  verdict?: string | null;
  passed?: number;
  total?: number;
  title?: string;
  subtitle?: string;
  metaText?: string;
  steps?: JudgeProgressStep[];
  action?: React.ReactNode;
}

function getTone(
  status: JudgeProgressStatus,
  verdict?: string | null
): 'warning' | 'info' | 'success' | 'danger' {
  if (status === 'QUEUED') return 'warning';
  if (status === 'RUNNING') return 'info';
  if (status === 'SYSTEM_ERROR') return 'danger';
  if (!verdict || verdict === 'ACCEPTED') return 'success';
  if (verdict === 'TIME_LIMIT_EXCEEDED') return 'warning';
  return 'danger';
}

function getStatusLabel(status: JudgeProgressStatus, verdict?: string | null): string {
  if (status === 'QUEUED') return 'Queued';
  if (status === 'RUNNING') return 'Running';
  if (status === 'SYSTEM_ERROR') return 'System Error';
  return verdict ?? 'Completed';
}

/**
 * Sandbox submission progress widget transitioning smoothly from indeterminate queue bars to determinate test progress.
 */
export function JudgeProgressBar({
  status,
  verdict,
  passed = 0,
  total = 0,
  title = 'go-judge Pipeline',
  subtitle,
  metaText,
  steps,
  action,
  className,
  ...props
}: JudgeProgressBarProps) {
  const tone = getTone(status, verdict);
  const isQueued = status === 'QUEUED';
  const ratio =
    total > 0
      ? Math.max(0, Math.min(1, passed / total))
      : status === 'COMPLETED'
        ? 1
        : 0;
  const percent = Math.round(ratio * 100);

  const fillToneClass =
    tone === 'success'
      ? 'bg-success'
      : tone === 'warning'
        ? 'bg-warning'
        : tone === 'danger'
          ? 'bg-danger'
          : 'bg-info';

  const statusText = getStatusLabel(status, verdict);
  const resolvedMeta =
    metaText ??
    (isQueued
      ? 'Waiting for sandbox worker...'
      : total > 0
        ? `${passed}/${total} test cases`
        : statusText);

  return (
    <div
      className={cn(
        'flex w-full flex-col gap-3 rounded-lg border border-border-muted bg-surface p-4',
        className
      )}
      {...props}
    >
      <div className="flex items-center gap-3">
        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-border-subtle bg-elevated text-ink-secondary">
          <Terminal className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink-primary">{title}</p>
          {subtitle ? (
            <p className="truncate font-mono text-xs text-ink-muted">{subtitle}</p>
          ) : null}
        </div>
        <Badge tone={tone} mono>
          <span
            aria-hidden="true"
            className={cn(
              'inline-block size-1.5 rounded-full bg-current',
              (status === 'QUEUED' || status === 'RUNNING') && 'ca-status-pulse'
            )}
          />
          <span>{statusText}</span>
        </Badge>
      </div>

      <div
        role="progressbar"
        aria-label={title}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={isQueued ? undefined : percent}
        className="relative h-2 w-full overflow-hidden rounded-sm bg-elevated"
      >
        <span
          aria-hidden="true"
          className={cn(
            'ca-queue-seg-a absolute inset-y-0 rounded-sm bg-warning transition-opacity duration-200',
            isQueued ? 'opacity-100' : 'opacity-0'
          )}
        />
        <span
          aria-hidden="true"
          className={cn(
            'ca-queue-seg-b absolute inset-y-0 rounded-sm bg-warning/70 transition-opacity duration-200',
            isQueued ? 'opacity-100' : 'opacity-0'
          )}
        />
        <span
          aria-hidden="true"
          style={{ transform: `scaleX(${ratio})` }}
          className={cn(
            'absolute inset-0 origin-left rounded-sm transition-[transform,opacity,background-color] duration-300 ease-out',
            fillToneClass,
            isQueued ? 'opacity-0' : 'opacity-100'
          )}
        />
      </div>

      <div className="flex items-center justify-between gap-2 text-xs font-medium text-ink-muted ca-tabular">
        <span>{resolvedMeta}</span>
        {!isQueued && total > 0 ? <span className="font-mono">{percent}%</span> : null}
      </div>

      {steps && steps.length > 0 ? (
        <ol
          aria-label="Judge execution log"
          className="flex flex-col gap-1.5 rounded-md border border-border-subtle bg-subtle p-3 text-xs"
        >
          {steps.map((step) => (
            <li
              key={step.id}
              className={cn(
                'ca-log-item flex items-center gap-2',
                step.state === 'done'
                  ? 'text-ink-muted'
                  : step.state === 'error'
                    ? 'text-danger'
                    : 'text-ink-primary'
              )}
            >
              {step.state === 'done' ? (
                <Check className="size-3.5 shrink-0 text-success" aria-hidden="true" />
              ) : step.state === 'error' ? (
                <XCircle className="size-3.5 shrink-0 text-danger" aria-hidden="true" />
              ) : (
                <Loader2 className="size-3.5 shrink-0 animate-spin text-info" aria-hidden="true" />
              )}
              {step.time ? (
                <time className="shrink-0 font-mono text-[11px] text-ink-muted">
                  {step.time}
                </time>
              ) : null}
              <span className="truncate">{step.label}</span>
            </li>
          ))}
        </ol>
      ) : null}

      {action ? <div className="flex justify-end">{action}</div> : null}
    </div>
  );
}
