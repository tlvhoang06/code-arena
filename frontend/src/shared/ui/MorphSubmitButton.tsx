// Adapted from Lucian UX/UI Prompt #438 (MIT)
import * as React from 'react';
import { cn } from '@/shared/lib/cn';

export type MorphSubmitState = 'idle' | 'loading' | 'success' | 'error';

export interface MorphSubmitButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Current async lifecycle state driving button morphing and spinner/checkmark display. */
  state?: MorphSubmitState;
  /** Default label displayed when `state === 'idle'`. */
  idleLabel: string;
  /** Accessible status announced while `state === 'loading'`. */
  loadingLabel?: string;
  /** Accessible status announced when `state === 'success'`. */
  successLabel?: string;
  /** Label displayed when `state === 'error'`; falls back to `idleLabel`. */
  errorLabel?: string;
}

/**
 * Interactive morphing submit button that smoothly transitions from an action pill
 * into a circular spinner while submitting, then pulses with a drawn checkmark on completion.
 */
export function MorphSubmitButton({
  state = 'idle',
  idleLabel,
  loadingLabel = 'Đang xử lý...',
  successLabel = 'Hoàn tất',
  errorLabel,
  className,
  disabled,
  type = 'submit',
  ...props
}: MorphSubmitButtonProps) {
  const isBusy = state === 'loading';
  const isSuccess = state === 'success';
  const isError = state === 'error';
  const isDisabled = Boolean(disabled) || isBusy || isSuccess;

  const visibleLabel = isError && errorLabel ? errorLabel : idleLabel;
  const liveAnnouncement = isBusy
    ? loadingLabel
    : isSuccess
      ? successLabel
      : isError
        ? (errorLabel ?? 'Có lỗi xảy ra, vui lòng thử lại')
        : '';

  return (
    <div className="inline-flex flex-col items-center">
      <button
        type={type}
        disabled={isDisabled}
        aria-busy={isBusy ? 'true' : undefined}
        data-state={state}
        className={cn(
          'u438-b inline-flex items-center justify-center font-semibold',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-app',
          className
        )}
        {...props}
      >
        <span className="u438-l">{visibleLabel}</span>
        <i className="u438-sp" aria-hidden="true" />
        <svg className="u438-ck" viewBox="0 0 24 24" aria-hidden="true">
          <path d="m5.5 12.5 4.5 4.5 8.5-9.5" />
        </svg>
        <i className="u438-ring" aria-hidden="true" />
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </span>
    </div>
  );
}
