// Lucian UX/UI Prompt #449 · MIT License (c) 2026 Seokwoooo
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

export type PaginationSlot = number | '';

export interface PaginationBarProps {
  /** 1-indexed active page number. */
  page: number;
  /** Total number of pages (minimum 1). */
  totalPages: number;
  /** Callback invoked with the next 1-indexed page number. */
  onPageChange: (nextPage: number) => void;
  /** Disables all pagination controls (e.g. while fetching). */
  disabled?: boolean;
  /** Accessible label for the `<nav>` landmark. */
  ariaLabel?: string;
  className?: string;
}

interface LeavingSlot {
  text: string;
  key: number;
  back: boolean;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Computes pagination slot entries: exact `1..N` for up to 7 pages,
 * or a fixed 7-slot sliding window with `''` ellipsis markers for `N > 7`.
 */
export function computePaginationSlots(page: number, totalPages: number): PaginationSlot[] {
  const safeTotal = Math.max(1, Math.floor(totalPages));
  const safePage = Math.max(1, Math.min(safeTotal, Math.floor(page)));

  if (safeTotal <= 7) {
    return Array.from({ length: safeTotal }, (_, index) => index + 1);
  }
  if (safePage <= 4) {
    return [1, 2, 3, 4, 5, '', safeTotal];
  }
  if (safePage >= safeTotal - 3) {
    return [
      1,
      '',
      safeTotal - 4,
      safeTotal - 3,
      safeTotal - 2,
      safeTotal - 1,
      safeTotal,
    ];
  }
  return [1, '', safePage - 1, safePage, safePage + 1, '', safeTotal];
}

/**
 * Fixed-slot pagination bar with a spring-animated active pill and vertical
 * rolling number transitions adapted from Lucian UX/UI Prompt #449.
 */
export function PaginationBar({
  page,
  totalPages,
  onPageChange,
  disabled = false,
  ariaLabel = 'Phân trang',
  className,
}: PaginationBarProps) {
  const safeTotal = Math.max(1, Math.floor(totalPages));
  const safePage = Math.max(1, Math.min(safeTotal, Math.floor(page)));
  const slots = computePaginationSlots(safePage, safeTotal);
  const activeIndex = Math.max(0, slots.indexOf(safePage));

  const pillRef = useRef<HTMLSpanElement | null>(null);
  const prevStateRef = useRef<{ page: number; slots: PaginationSlot[] }>({
    page: safePage,
    slots,
  });
  const animSeqRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const [leavingByIndex, setLeavingByIndex] = useState<Array<LeavingSlot | null>>(() =>
    slots.map(() => null)
  );
  const [incomingKeyByIndex, setIncomingKeyByIndex] = useState<number[]>(() =>
    slots.map(() => 0)
  );
  const [isBackByIndex, setIsBackByIndex] = useState<boolean[]>(() => slots.map(() => false));
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    const prev = prevStateRef.current;
    const sameLength = prev.slots.length === slots.length;
    const changed = prev.page !== safePage || !sameLength;

    if (changed) {
      const back = safePage < prev.page;
      const reduced = prefersReducedMotion();

      if (pillRef.current && prev.page !== safePage && !reduced) {
        pillRef.current.classList.remove('is-sq');
        void pillRef.current.offsetWidth;
        pillRef.current.classList.add('is-sq');
      }

      if (sameLength && !reduced) {
        const nextLeaving: Array<LeavingSlot | null> = slots.map(() => null);
        const nextIncomingKeys = slots.map((_, index) => incomingKeyByIndex[index] ?? 0);
        const nextBack = slots.map(() => false);
        const changedIndices: number[] = [];

        slots.forEach((slotValue, index) => {
          const oldValue = prev.slots[index];
          if (oldValue !== slotValue) {
            animSeqRef.current += 1;
            const seq = animSeqRef.current;
            nextLeaving[index] = {
              text: oldValue === '' ? '…' : String(oldValue),
              key: seq,
              back,
            };
            nextIncomingKeys[index] = seq;
            nextBack[index] = back;
            changedIndices.push(index);
          }
        });

        if (changedIndices.length > 0) {
          setLeavingByIndex(nextLeaving);
          setIncomingKeyByIndex(nextIncomingKeys);
          setIsBackByIndex(nextBack);

          const timer = window.setTimeout(() => {
            setLeavingByIndex((current) =>
              current.map((entry, idx) =>
                changedIndices.includes(idx) && entry?.key === nextLeaving[idx]?.key ? null : entry
              )
            );
          }, 320);
          timersRef.current.push(timer);
        }
      } else {
        setLeavingByIndex(slots.map(() => null));
        setIncomingKeyByIndex(slots.map(() => 0));
        setIsBackByIndex(slots.map(() => false));
      }
    }

    prevStateRef.current = { page: safePage, slots };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safePage, safeTotal]);

  useEffect(() => {
    return () => {
      for (const timer of timersRef.current) {
        window.clearTimeout(timer);
      }
      timersRef.current = [];
    };
  }, []);

  const goToPage = (target: number) => {
    if (disabled) return;
    const clamped = Math.max(1, Math.min(safeTotal, target));
    if (clamped === safePage) return;
    setAnnouncement(`Trang ${clamped} / ${safeTotal}`);
    onPageChange(clamped);
  };

  const trackStyle = { '--u449-cols': String(slots.length) } as CSSProperties;
  const pillStyle = { '--x': `${activeIndex * 34}px` } as CSSProperties;

  return (
    <div className={cn('u449', className)}>
      <nav className="u449-nav" aria-label={ariaLabel}>
        <button
          type="button"
          className="u449-ar u449-pv"
          aria-label="Trang trước"
          disabled={disabled || safePage <= 1}
          onClick={() => goToPage(safePage - 1)}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>

        <div className="u449-sl" style={trackStyle}>
          <span ref={pillRef} className="u449-pill" style={pillStyle} aria-hidden="true" />
          {slots.map((slotValue, index) => {
            const isDots = slotValue === '';
            const isCurrent = !isDots && slotValue === safePage;
            const leaving = leavingByIndex[index];
            const inKey = incomingKeyByIndex[index] ?? 0;
            const isBack = isBackByIndex[index] ?? false;
            const labelText = isDots ? '…' : String(slotValue);

            return (
              <button
                key={index}
                type="button"
                className={cn(
                  'u449-n',
                  isDots && 'is-dots',
                  isBack && 'is-back'
                )}
                aria-hidden={isDots ? true : undefined}
                tabIndex={isDots ? -1 : 0}
                aria-label={isDots ? undefined : `Trang ${slotValue}`}
                aria-current={isCurrent ? 'page' : undefined}
                disabled={isDots ? true : disabled}
                onClick={() => {
                  if (!isDots) {
                    goToPage(slotValue);
                  }
                }}
              >
                {leaving ? (
                  <span key={`out-${leaving.key}`} className="is-out" aria-hidden="true">
                    {leaving.text}
                  </span>
                ) : null}
                <span key={`in-${inKey}`} className={leaving ? 'is-in' : undefined}>
                  {labelText}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="u449-ar u449-nx"
          aria-label="Trang sau"
          disabled={disabled || safePage >= safeTotal}
          onClick={() => goToPage(safePage + 1)}
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </nav>
      <p className="u449-live" role="status" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
