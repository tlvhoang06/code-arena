// Adapted from Lucian UX/UI Prompt #026 · MIT License (c) 2026 Seokwoooo
import * as React from 'react';
import { cn } from '@/shared/lib/cn';

export type RoomCodeStatus = 'idle' | 'checking' | 'valid' | 'error';

export interface RoomCodeInputProps {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (code: string) => void;
  length?: number;
  mode?: 'alphanumeric' | 'numeric';
  status?: RoomCodeStatus;
  message?: string;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}

function sanitizeCode(raw: string, mode: 'alphanumeric' | 'numeric', length: number): string {
  const pattern = mode === 'numeric' ? /[^0-9]/g : /[^a-zA-Z0-9]/g;
  const cleaned = raw.replace(pattern, '');
  return (mode === 'alphanumeric' ? cleaned.toUpperCase() : cleaned).slice(0, length);
}

/**
 * 6-character segmented code input supporting paste, backspace, wave check, and error shake states.
 */
export function RoomCodeInput({
  value,
  onChange,
  onComplete,
  length = 6,
  mode = 'alphanumeric',
  status = 'idle',
  message,
  disabled = false,
  ariaLabel = 'Room code',
  className,
}: RoomCodeInputProps) {
  const [focused, setFocused] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const normalized = sanitizeCode(value, mode, length);
  const activeIndex = Math.min(normalized.length, length - 1);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = sanitizeCode(event.target.value, mode, length);
    onChange(next);
    if (normalized.length < length && next.length === length) {
      onComplete?.(next);
    }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text');
    if (!pasted) return;
    event.preventDefault();
    const next = sanitizeCode(pasted, mode, length);
    onChange(next);
    if (next.length === length) {
      onComplete?.(next);
    }
  };

  const cells = Array.from({ length }, (_, index) => {
    const ch = normalized[index] ?? '';
    const isCurrent = focused && !disabled && index === activeIndex;
    const cellStyle = { '--i': index } as React.CSSProperties;

    return (
      <React.Fragment key={index}>
        {length === 6 && index === 3 ? (
          <span
            aria-hidden="true"
            className="mx-0.5 h-0.5 w-2.5 shrink-0 self-center rounded-sm bg-border-strong"
          />
        ) : null}
        <span
          style={cellStyle}
          aria-hidden="true"
          className={cn(
            'relative grid h-12 w-10 shrink-0 place-items-center overflow-hidden rounded-md border bg-surface font-mono text-xl font-bold text-ink-primary ca-tabular transition-colors sm:h-14 sm:w-11',
            status === 'idle' && 'border-border-muted',
            status === 'checking' && 'ca-otp-checking border-brand',
            status === 'valid' && 'border-success bg-brand-soft text-success',
            status === 'error' && 'border-danger text-danger',
            isCurrent && status === 'idle' && 'border-brand ring-2 ring-brand/25',
            isCurrent && !ch && 'ca-otp-caret'
          )}
        >
          {ch ? (
            <span key={`${index}-${ch}`} className="ca-otp-digit">
              {ch}
            </span>
          ) : null}
        </span>
      </React.Fragment>
    );
  });

  return (
    <div className={cn('inline-flex flex-col items-start gap-2', className)}>
      <div
        onClick={() => inputRef.current?.focus()}
        className={cn(
          'relative inline-flex items-center gap-1.5 select-none',
          status === 'error' && 'ca-otp-shake',
          disabled && 'opacity-50'
        )}
      >
        {cells}
        <input
          ref={inputRef}
          type="text"
          value={normalized}
          onChange={handleChange}
          onPaste={handlePaste}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          inputMode={mode === 'numeric' ? 'numeric' : 'text'}
          enterKeyHint="done"
          autoComplete="one-time-code"
          autoCorrect="off"
          autoCapitalize={mode === 'alphanumeric' ? 'characters' : 'off'}
          spellCheck={false}
          maxLength={length}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-invalid={status === 'error' || undefined}
          className="absolute inset-0 size-full cursor-text border-0 bg-transparent text-transparent opacity-0 caret-transparent focus:outline-none"
        />
      </div>

      {message ? (
        <p
          role={status === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={cn(
            'text-xs font-medium',
            status === 'error' && 'text-danger',
            status === 'valid' && 'text-success',
            (status === 'idle' || status === 'checking') && 'text-ink-muted'
          )}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
