// Adapted from Lucian UX/UI Prompt #098 · MIT License (c) 2026 Seokwoooo
import * as React from 'react';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

export interface RollingNumberProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number | string;
  prefix?: string;
  suffix?: string;
  delta?: number;
  deltaLabel?: string;
  size?: 'sm' | 'md' | 'lg';
  ariaLabel?: string;
}

const SIZE_CLASSES: Record<NonNullable<RollingNumberProps['size']>, string> = {
  sm: 'text-lg leading-7',
  md: 'text-2xl leading-8',
  lg: 'text-4xl leading-[44px]',
};

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

function formatDisplay(value: number | string): string {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Number.isInteger(value) ? value.toLocaleString('en-US') : value.toString();
  }
  return String(value);
}

/**
 * Odometer-style numeric display whose individual digits roll smoothly on ELO, rank, or metric updates.
 */
export function RollingNumber({
  value,
  prefix = '',
  suffix = '',
  delta,
  deltaLabel,
  size = 'md',
  ariaLabel,
  className,
  ...props
}: RollingNumberProps) {
  const formatted = formatDisplay(value);
  const fullText = `${prefix}${formatted}${suffix}`;
  let digitColIndex = 0;

  return (
    <div className={cn('inline-flex flex-wrap items-center gap-2', className)} {...props}>
      <div
        role="img"
        aria-label={ariaLabel ?? fullText}
        className={cn(
          'ca-odometer-mask inline-flex h-[1em] items-start overflow-hidden font-mono font-bold tracking-tight text-ink-primary ca-tabular',
          SIZE_CLASSES[size]
        )}
      >
        {prefix ? <span aria-hidden="true">{prefix}</span> : null}
        {formatted.split('').map((ch, idx) => {
          if (/\d/.test(ch)) {
            const colIndex = digitColIndex;
            digitColIndex += 1;
            const colStyle = {
              '--ca-digit': Number(ch),
              '--ca-col-index': colIndex,
            } as React.CSSProperties;

            return (
              <span
                key={`col-${idx}`}
                aria-hidden="true"
                style={colStyle}
                className="ca-odometer-col inline-flex flex-col"
              >
                {DIGITS.map((digit) => (
                  <span key={digit} className="block h-[1em] leading-[1em]">
                    {digit}
                  </span>
                ))}
              </span>
            );
          }
          return (
            <span key={`sym-${idx}`} aria-hidden="true" className="inline-block leading-[1em]">
              {ch}
            </span>
          );
        })}
        {suffix ? <span aria-hidden="true">{suffix}</span> : null}
      </div>

      {typeof delta === 'number' ? (
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-mono text-xs font-semibold ca-tabular',
            delta > 0 && 'bg-brand-soft text-success',
            delta < 0 && 'bg-danger/15 text-danger',
            delta === 0 && 'bg-elevated text-ink-muted'
          )}
        >
          {delta > 0 ? (
            <TrendingUp className="size-3" aria-hidden="true" />
          ) : delta < 0 ? (
            <TrendingDown className="size-3" aria-hidden="true" />
          ) : (
            <Minus className="size-3" aria-hidden="true" />
          )}
          <span>{delta > 0 ? `+${delta}` : String(delta)}</span>
          {deltaLabel ? <span className="text-ink-muted">{deltaLabel}</span> : null}
        </span>
      ) : null}
    </div>
  );
}
