import { useState, type ReactNode } from 'react';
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
  to?: string;
  onAction?: () => void;
  disabled?: boolean;
  ctaLabel: string;
  mobileActionLabel?: string;
  icon?: ReactNode;
  secondaryAction?: ReactNode;
  /** Optional custom footer content rendered inside the PC glass strip. */
  footerSlot?: ReactNode;
  /** Full-bleed right-anchored inline SVG backdrop (`ModeCardArtwork`). */
  artwork?: ReactNode;
  /** Non-interactive clipped background SVG watermark positioned at the top-right corner. */
  watermark?: ReactNode;
  /** Optional explanatory copy revealed via an independent `(i)` tooltip trigger on PC. */
  infoText?: string;
  /** Controls whether the desktop glass dock renders a button or a clean single-row link. */
  dockStyle?: 'button' | 'link';
  ctaVariant?: ButtonProps['variant'];
  /** Enable always-visible glowing border effect around the card perimeter. */
  glow?: boolean;
  /** Choose subtle white/neutral border glow (default) or multi-color Aceternity glow. */
  glowVariant?: 'white' | 'default';
  /** Resting CSS color for the single-color `GlowingEffect` border. */
  glowColor?: string;
  /** CSS color smoothly applied when the pointer hovers inside the card bounds. */
  hoverGlowColor?: string;
  className?: string;
}

const DEFAULT_STATUS_LABEL: Record<ModeCardStatus, string> = {
  available: 'Đang mở',
  upcoming: 'Sắp diễn ra',
  coming_soon: 'Đang hoàn thiện',
};

/**
 * Reusable Arena game-mode card with right-anchored inline SVG artwork,
 * always-visible subtle white border glow, desktop glass dock, and square mobile tap target.
 */
export function ModeCard({
  eyebrow,
  title,
  description,
  status,
  statusLabel,
  to,
  onAction,
  disabled = false,
  ctaLabel,
  mobileActionLabel,
  icon,
  secondaryAction,
  footerSlot,
  artwork,
  watermark,
  infoText,
  dockStyle = 'button',
  ctaVariant,
  glow = true,
  glowVariant = 'white',
  glowColor,
  hoverGlowColor,
  className,
}: ModeCardProps) {
  const [infoOpen, setInfoOpen] = useState(false);
  const isAvailable = status === 'available';
  const resolvedLabel = statusLabel ?? DEFAULT_STATUS_LABEL[status];
  const resolvedCtaVariant = ctaVariant ?? (isAvailable ? 'tactile' : 'outline');
  const resolvedGlowColor =
    glowColor ?? (isAvailable ? 'var(--ca-glow-dojo)' : 'var(--ca-glow-white-spot)');

  return (
    <article
      className={cn(
        'group relative h-full min-w-0 aspect-square rounded-lg border text-ink-primary shadow-[var(--ca-shadow-card)] motion-safe:transition-[border-color,transform,box-shadow] motion-safe:duration-200 motion-safe:hover:-translate-y-px sm:aspect-auto sm:min-h-[164px]',
        'has-[.ca-card-link:focus-visible]:ring-2 has-[.ca-card-link:focus-visible]:ring-[var(--ca-focus-ring)] has-[.ca-card-link:focus-visible]:ring-offset-2 has-[.ca-card-link:focus-visible]:ring-offset-[var(--ca-bg-app)]',
        isAvailable
          ? 'border-mode-card-border bg-mode-card'
          : 'border-mode-card-border bg-mode-card hover:border-mode-card-border-hover',
        className
      )}
    >
      {glow ? (
        <GlowingEffect
          variant={glowVariant}
          glow={true}
          alwaysVisible={true}
          glowColor={resolvedGlowColor}
          hoverGlowColor={hoverGlowColor}
          ambientOpacity={isAvailable ? 0.94 : 0.36}
          restingAngle={315}
          spread={56}
          proximity={0}
          inactiveZone={0}
          borderWidth={1}
          insetBorder={false}
          bloom={true}
          disabled={false}
          className="z-30"
        />
      ) : null}

      <div className="relative grid h-full min-w-0 grid-rows-[1fr_auto] overflow-clip rounded-[calc(var(--ca-radius-lg)-1px)]">
      {artwork ? (
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-0 z-0 overflow-hidden',
            isAvailable
              ? 'opacity-100'
              : 'opacity-65 transition-opacity duration-200 group-hover:opacity-85'
          )}
        >
          <div className="h-full w-full origin-right motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out motion-safe:group-hover:scale-105">
            {artwork}
          </div>
        </div>
      ) : (
        <>
          <div
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute inset-0 z-0',
              isAvailable
                ? 'bg-[radial-gradient(115%_85%_at_0%_0%,var(--ca-brand-soft),transparent_58%)]'
                : 'bg-[radial-gradient(115%_85%_at_0%_0%,var(--ca-glow-white-halo),transparent_58%)]'
            )}
          />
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
        </>
      )}

      <div className="relative z-10 flex min-w-0 flex-col justify-between gap-2 p-3 sm:p-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div
            className={cn(
              'flex items-center justify-between gap-2',
              !eyebrow && !(icon && !artwork) && 'sm:hidden'
            )}
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <span
                aria-hidden="true"
                className={cn(
                  'size-2 shrink-0 rounded-full sm:size-1.5',
                  !eyebrow && 'sm:hidden',
                  isAvailable
                    ? 'bg-brand'
                    : status === 'upcoming'
                      ? 'bg-warning'
                      : 'bg-ink-muted'
                )}
              />
              {eyebrow ? (
                <span className="hidden truncate font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted sm:inline">
                  {eyebrow}
                </span>
              ) : null}
            </div>
            {icon && !artwork ? (
              <span
                className={cn(
                  'hidden size-7 shrink-0 items-center justify-center rounded-md border bg-elevated/90 sm:inline-flex',
                  isAvailable
                    ? 'border-brand/30 text-brand'
                    : 'border-border-muted/80 text-ink-secondary'
                )}
              >
                {icon}
              </span>
            ) : null}
          </div>

          <div className="hidden items-center gap-1.5 sm:flex">
            <Badge
              tone={isAvailable ? 'brand' : 'neutral'}
              className="px-2 py-0.5 text-xs"
            >
              {resolvedLabel}
            </Badge>
          </div>

          <h2 className="max-w-[78%] text-sm font-semibold leading-snug tracking-tight text-ink-primary sm:max-w-[72%] sm:text-[15px]">
            {onAction ? (
              <button
                type="button"
                disabled={disabled}
                onClick={onAction}
                className="ca-card-link cursor-pointer text-left outline-none after:absolute after:inset-0 after:content-[''] hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-60"
              >
                {title}
              </button>
            ) : (
              <Link
                to={to ?? '/'}
                className="ca-card-link outline-none after:absolute after:inset-0 after:content-[''] hover:text-ink-primary"
              >
                {title}
              </Link>
            )}
          </h2>
          {description ? (
            <p className="hidden max-w-[78%] text-xs leading-relaxed text-ink-muted sm:line-clamp-1 sm:block">
              {description}
            </p>
          ) : null}
        </div>

        {!artwork ? (
          <span
            aria-hidden="true"
            className={cn(
              'mt-1 inline-flex items-center gap-1 text-xs font-medium sm:hidden',
              isAvailable ? 'text-brand' : 'text-ink-secondary'
            )}
          >
            <span>{mobileActionLabel ?? ctaLabel}</span>
            <ArrowUpRight className="size-3.5 shrink-0" />
          </span>
        ) : null}
      </div>

      <div className="relative z-20 hidden items-center justify-between gap-2 border-t border-mode-card-border/80 bg-[var(--ca-mode-card-glass)] px-3.5 py-2.5 pb-3 backdrop-blur-md sm:flex">
        {footerSlot ? (
          <div className="min-w-0 flex-1">{footerSlot}</div>
        ) : dockStyle === 'link' ? (
          onAction ? (
            <button
              type="button"
              disabled={disabled}
              onClick={(event) => {
                event.stopPropagation();
                onAction();
              }}
              className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded-sm text-xs font-medium text-ink-secondary transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ca-focus-ring)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="truncate">{ctaLabel}</span>
              <ArrowRight
                className="size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          ) : (
            <Link
              to={to ?? '/'}
              onClick={(event) => event.stopPropagation()}
              className="inline-flex min-w-0 items-center gap-1.5 rounded-sm text-xs font-medium text-ink-secondary transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ca-focus-ring)]"
            >
              <span className="truncate">{ctaLabel}</span>
              <ArrowRight
                className="size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          )
        ) : (
          <div className="flex min-w-0 items-center gap-2">
            {onAction ? (
              <Button
                type="button"
                variant={resolvedCtaVariant}
                shape={resolvedCtaVariant === 'pill' ? 'pill' : 'default'}
                size="sm"
                disabled={disabled}
                onClick={(event) => {
                  event.stopPropagation();
                  onAction();
                }}
                className="max-w-full"
              >
                <span>{ctaLabel}</span>
                <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
              </Button>
            ) : (
              <Button
                asChild
                variant={resolvedCtaVariant}
                shape={resolvedCtaVariant === 'pill' ? 'pill' : 'default'}
                size="sm"
                className="max-w-full"
              >
                <Link to={to ?? '/'} onClick={(event) => event.stopPropagation()}>
                  <span>{ctaLabel}</span>
                  <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
                </Link>
              </Button>
            )}
            {secondaryAction}
          </div>
        )}

        {infoText ? (
          <Tooltip open={infoOpen} onOpenChange={setInfoOpen}>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={`Thông tin ${title}`}
                onClick={(event) => {
                  event.stopPropagation();
                  setInfoOpen((prev) => !prev);
                }}
                className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-mode-card-border-hover bg-mode-card/80 text-ink-muted transition-colors hover:border-border-strong hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ca-focus-ring)] [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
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
      </div>
    </article>
  );
}
