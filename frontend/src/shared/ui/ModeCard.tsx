import type { ReactNode } from 'react';
import { ArrowRight, ArrowUpRight, Info } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/shared/lib/cn';
import { Badge } from './Badge';
import { Button, type ButtonProps } from './Button';
import { GlowingEffect } from './GlowingEffect';
import { Tooltip, TooltipContent, TooltipTrigger } from './Tooltip';

export type ModeCardStatus = 'available' | 'upcoming' | 'coming_soon';

export interface ModeCardProps {
  eyebrow?: string;
  title: string;
  description?: string;
  status: ModeCardStatus;
  statusLabel?: string;
  to: string;
  ctaLabel: string;
  mobileActionLabel?: string;
  icon?: ReactNode;
  secondaryAction?: ReactNode;
  /** Optional custom footer content rendered inside the PC glass strip. */
  footerSlot?: ReactNode;
  /** Non-interactive clipped background SVG watermark positioned at the top-right corner. */
  watermark?: ReactNode;
  /** Optional explanatory copy revealed via an independent `(i)` tooltip trigger on PC. */
  infoText?: string;
  ctaVariant?: ButtonProps['variant'];
  /** Enable always-visible glowing border effect around the card perimeter. */
  glow?: boolean;
  /** Choose subtle white/neutral border glow (default) or multi-color Aceternity glow. */
  glowVariant?: 'white' | 'default';
  className?: string;
}

const DEFAULT_STATUS_LABEL: Record<ModeCardStatus, string> = {
  available: 'Đang mở',
  upcoming: 'Sắp diễn ra',
  coming_soon: 'Đang hoàn thiện',
};

/**
 * Reusable Arena game-mode card adapting natively via `@container/mode-card` between
 * PC (`4:3` Bento with clipped watermark + 8px glass strip) and Mobile (`1:1` full-tile link).
 */
export function ModeCard({
  eyebrow,
  title,
  description,
  status,
  statusLabel,
  to,
  ctaLabel,
  mobileActionLabel,
  icon,
  secondaryAction,
  footerSlot,
  watermark,
  infoText,
  ctaVariant,
  glow = true,
  glowVariant = 'white',
  className,
}: ModeCardProps) {
  const isAvailable = status === 'available';
  const resolvedLabel = statusLabel ?? DEFAULT_STATUS_LABEL[status];
  const resolvedCtaVariant = ctaVariant ?? (isAvailable ? 'pill' : 'outline');

  return (
    <article
      className={cn(
        'group relative grid h-full min-w-0 grid-rows-[1fr_auto] overflow-clip rounded-lg border text-ink-primary shadow-[var(--ca-shadow-card)] motion-safe:transition-[border-color,transform,box-shadow] motion-safe:duration-200 motion-safe:hover:-translate-y-px @container/mode-card',
        description ? 'sm:min-h-[168px]' : 'sm:min-h-[128px]',
        'has-[a.ca-card-link:focus-visible]:ring-2 has-[a.ca-card-link:focus-visible]:ring-[var(--ca-focus-ring)] has-[a.ca-card-link:focus-visible]:ring-offset-2 has-[a.ca-card-link:focus-visible]:ring-offset-[var(--ca-bg-app)]',
        isAvailable
          ? 'border-brand/50 bg-surface hover:border-brand'
          : 'border-border-subtle bg-surface/90 hover:border-border-muted',
        className
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 z-0',
          isAvailable
            ? 'bg-[radial-gradient(115%_85%_at_0%_0%,var(--ca-brand-soft),transparent_58%)]'
            : 'bg-[radial-gradient(115%_85%_at_0%_0%,var(--ca-glow-white-halo),transparent_58%)]'
        )}
      />

      {glow ? (
        <GlowingEffect
          variant={glowVariant}
          glow={true}
          alwaysVisible={true}
          ambientOpacity={isAvailable ? 0.68 : 0.48}
          restingAngle={isAvailable ? 315 : 330}
          spread={44}
          proximity={72}
          inactiveZone={0.01}
          borderWidth={1.5}
          insetBorder={true}
          disabled={false}
          className="z-30"
        />
      ) : null}
      {watermark ? (
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute -right-4 top-2 z-0 select-none motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:scale-[1.04]',
            isAvailable ? 'text-brand/[0.11]' : 'text-ink-muted/[0.10]'
          )}
        >
          {watermark}
        </div>
      ) : null}

      <div className="relative z-10 flex min-w-0 flex-col justify-between gap-2 p-3.5">
        <div className="min-w-0 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <span
                aria-hidden="true"
                className={cn(
                  'size-1.5 shrink-0 rounded-full',
                  isAvailable
                    ? 'bg-brand'
                    : status === 'upcoming'
                      ? 'bg-warning'
                      : 'bg-ink-muted'
                )}
              />
              {eyebrow ? (
                <span className="truncate font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                  {eyebrow}
                </span>
              ) : null}
            </div>
            {icon ? (
              <span
                className={cn(
                  'inline-flex size-6 shrink-0 items-center justify-center rounded-md border bg-elevated/90 @min-[180px]/mode-card:size-7',
                  isAvailable
                    ? 'border-brand/30 text-brand'
                    : 'border-border-muted/80 text-ink-secondary'
                )}
              >
                {icon}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <Badge
              tone="neutral"
              className="px-1.5 py-0 text-[10px] @min-[180px]/mode-card:px-2 @min-[180px]/mode-card:py-0.5 @min-[180px]/mode-card:text-xs"
            >
              {resolvedLabel}
            </Badge>
          </div>

          <h2 className="text-[15px] font-semibold leading-snug tracking-tight text-ink-primary">
            <Link
              to={to}
              className="ca-card-link outline-none after:absolute after:inset-0 after:content-[''] hover:text-ink-primary"
            >
              {title}
            </Link>
          </h2>
          {description ? (
            <p className="hidden text-xs leading-relaxed text-ink-muted @min-[180px]/mode-card:line-clamp-2 @min-[180px]/mode-card:block">
              {description}
            </p>
          ) : null}
        </div>

        <span
          aria-hidden="true"
          className={cn(
            'mt-1 inline-flex items-center gap-1 text-xs font-medium @min-[180px]/mode-card:hidden',
            isAvailable ? 'text-brand' : 'text-ink-secondary'
          )}
        >
          <span>{mobileActionLabel ?? ctaLabel}</span>
          <ArrowUpRight className="size-3.5 shrink-0" />
        </span>
      </div>

      <div className="relative z-20 hidden items-center justify-between gap-2 border-t border-border-subtle/80 bg-[var(--ca-glass-tint)] px-3.5 py-2.5 backdrop-blur-[8px] @min-[180px]/mode-card:flex">
        {footerSlot ? (
          <div className="min-w-0 flex-1">{footerSlot}</div>
        ) : (
          <div className="flex min-w-0 items-center gap-2">
            <Button
              asChild
              variant={resolvedCtaVariant}
              shape={isAvailable ? 'pill' : 'default'}
              size="sm"
              className="max-w-full"
            >
              <Link to={to}>
                <span>{ctaLabel}</span>
                <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
              </Link>
            </Button>
            {secondaryAction}
          </div>
        )}

        {infoText ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={`Thông tin ${title}`}
                className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-border-muted bg-surface/80 text-ink-muted transition-colors hover:border-border-strong hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ca-focus-ring)] [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
              >
                <Info className="size-3.5" aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-56 text-xs">
              {infoText}
            </TooltipContent>
          </Tooltip>
        ) : null}
      </div>
    </article>
  );
}
