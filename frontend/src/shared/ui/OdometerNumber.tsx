// Lucian UX/UI Prompt #426 · MIT License (c) 2026 Seokwoooo
import { useCallback, useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { cn } from '@/shared/lib/cn';

export interface OdometerNumberProps {
  value: number | string;
  /** Accessible label for the whole number (defaults to formatted value). */
  ariaLabel?: string;
  /** Height of a single digit row in pixels (defaults to 16px). */
  cellHeight?: number;
  /** Optional suffix displayed beside the rolling digits inside the hover target. */
  suffix?: string;
  suffixClassName?: string;
  className?: string;
}

const DOUBLE_DIGITS = '01234567890123456789'.split('');

const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);

function prefersReducedMotion(): boolean {
  return (
    isJsdom ||
    (typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  );
}

/**
 * Odometer rolling number effect ported from Lucian Prompt #426.
 * Digits roll into view with staggered spring overshoot and roll again on hover.
 */
export function OdometerNumber({
  value,
  ariaLabel,
  cellHeight = 16,
  suffix,
  suffixClassName,
  className,
}: OdometerNumberProps) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const colRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const shownRef = useRef(false);
  const lastHoverAtRef = useRef(0);

  const formatted = useMemo(() => {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return Number.isInteger(value) ? value.toLocaleString('en-US') : String(value);
    }
    return String(value);
  }, [value]);

  const chars = useMemo(() => formatted.split(''), [formatted]);

  const rollColumns = useCallback((from: 'zero' | 'current') => {
    const root = rootRef.current;
    const cols = colRefs.current.filter((node): node is HTMLSpanElement => Boolean(node));
    if (!root || cols.length === 0) return;

    for (const col of cols) {
      const target = Number(col.getAttribute('data-d') ?? '0');
      col.style.transition = 'none';
      col.style.setProperty('--d', String(from === 'zero' ? 0 : target));
    }

    // Force layout flush so the reset position applies before the transition starts.
    void root.offsetWidth;

    for (const col of cols) {
      const target = Number(col.getAttribute('data-d') ?? '0');
      col.style.transition = '';
      col.style.setProperty('--d', String(target + 10));
    }
  }, []);

  const settleImmediately = useCallback(() => {
    const cols = colRefs.current.filter((node): node is HTMLSpanElement => Boolean(node));
    for (const col of cols) {
      const target = Number(col.getAttribute('data-d') ?? '0');
      col.style.transition = 'none';
      col.style.setProperty('--d', String(target + 10));
    }
  }, []);

  useEffect(() => {
    colRefs.current = colRefs.current.slice(0, chars.filter((ch) => /\d/.test(ch)).length);

    if (prefersReducedMotion()) {
      shownRef.current = true;
      settleImmediately();
      return;
    }

    if (shownRef.current) {
      rollColumns('zero');
      return;
    }

    const reveal = () => {
      if (shownRef.current) return;
      shownRef.current = true;
      rollColumns('zero');
    };

    const root = rootRef.current;
    if (typeof IntersectionObserver !== 'undefined' && root) {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            reveal();
            observer.disconnect();
          }
        },
        { threshold: 0.5 }
      );
      observer.observe(root);
      return () => observer.disconnect();
    }

    reveal();
  }, [chars, formatted, rollColumns, settleImmediately]);

  const handlePointerEnter = useCallback(() => {
    if (!shownRef.current || prefersReducedMotion()) return;
    const now = Date.now();
    if (now - lastHoverAtRef.current < 900) return;
    lastHoverAtRef.current = now;
    rollColumns('current');
  }, [rollColumns]);

  let colIndex = 0;

  return (
    <span
      ref={rootRef}
      data-testid="odometer-number"
      aria-label={ariaLabel ?? (suffix ? `${formatted} ${suffix}` : formatted)}
      onPointerEnter={handlePointerEnter}
      style={{ '--u426-h': `${cellHeight}px` } as CSSProperties}
      className={cn('u426-inline', className)}
    >
      <span className="u426-n" aria-hidden="true">
        {chars.map((ch, idx) => {
          if (/\d/.test(ch)) {
            const currentIdx = colIndex;
            colIndex += 1;
            const digit = Number(ch);
            return (
              <span key={`d-${idx}`} className="u426-col">
                <span
                  ref={(node) => {
                    colRefs.current[currentIdx] = node;
                  }}
                  data-d={digit}
                  style={
                    {
                      '--k': currentIdx,
                      '--d': prefersReducedMotion() ? digit + 10 : 0,
                    } as CSSProperties
                  }
                >
                  {DOUBLE_DIGITS.map((d, dIdx) => (
                    <b key={dIdx}>{d}</b>
                  ))}
                </span>
              </span>
            );
          }

          return (
            <i key={`s-${idx}`}>{ch}</i>
          );
        })}
      </span>
      {suffix ? (
        <span aria-hidden="true" className={suffixClassName}>
          {suffix}
        </span>
      ) : null}
    </span>
  );
}
