import { Check, Circle } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

export interface PasswordStrengthEvaluation {
  level: 0 | 1 | 2 | 3 | 4;
  label: string;
  hasMinLength: boolean;
  hasDigit: boolean;
  hasSymbolOrUpper: boolean;
  isValidForContract: boolean;
}

const STRENGTH_LABELS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: '',
  1: 'Yếu',
  2: 'Trung bình',
  3: 'Khá mạnh',
  4: 'Rất mạnh',
};

/**
 * Evaluates password compliance against `api-contract.md` §3.1 (`>= 8` chars and `>= 1` digit)
 * plus optional complexity hints for the 4-segment visual meter.
 */
export function evaluatePasswordStrength(password: string): PasswordStrengthEvaluation {
  const hasMinLength = password.length >= 8;
  const hasDigit = /\d/.test(password);
  const hasSymbolOrUpper = /[A-Z]/.test(password) && /[^A-Za-z0-9\s]/.test(password);
  const hasBonus = /[A-Z]/.test(password) || /[^A-Za-z0-9\s]/.test(password);

  let level: 0 | 1 | 2 | 3 | 4 = 0;
  if (password.length > 0) {
    const score =
      (hasMinLength ? 1 : 0) +
      (hasDigit ? 1 : 0) +
      (hasBonus ? 1 : 0) +
      (password.length >= 12 || hasSymbolOrUpper ? 1 : 0);
    level = Math.max(1, Math.min(4, score)) as 1 | 2 | 3 | 4;
  }

  return {
    level,
    label: STRENGTH_LABELS[level],
    hasMinLength,
    hasDigit,
    hasSymbolOrUpper: hasBonus,
    isValidForContract: hasMinLength && hasDigit,
  };
}

export interface PasswordStrengthMeterProps {
  password: string;
}

/**
 * Lucian #404-inspired 4-segment password strength meter + `api-contract.md` rule checklist.
 */
export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  const evalResult = evaluatePasswordStrength(password);

  const rules = [
    { label: 'Ít nhất 8 ký tự (bắt buộc)', ok: evalResult.hasMinLength },
    { label: 'Có ít nhất 1 chữ số (bắt buộc)', ok: evalResult.hasDigit },
    { label: 'Chữ hoa hoặc ký tự đặc biệt (khuyến nghị)', ok: evalResult.hasSymbolOrUpper },
  ];

  return (
    <div className="u404-meter flex flex-col gap-3" data-lv={evalResult.level}>
      <div className="flex items-center gap-2">
        <div
          className="u404-bars grid flex-1 grid-cols-4 gap-1.5"
          role="meter"
          aria-label="Độ mạnh mật khẩu"
          aria-valuemin={0}
          aria-valuemax={4}
          aria-valuenow={evalResult.level}
          aria-valuetext={evalResult.label || 'Chưa nhập'}
        >
          {[0, 1, 2, 3].map((segment) => (
            <i
              key={segment}
              className={segment < evalResult.level ? 'is-on' : undefined}
              aria-hidden="true"
            />
          ))}
        </div>
        {evalResult.label ? (
          <span className="w-20 text-right text-xs font-semibold text-ink-secondary">
            {evalResult.label}
          </span>
        ) : null}
      </div>

      <ul className="flex flex-col gap-1.5 text-xs">
        {rules.map((rule) => (
          <li
            key={rule.label}
            className={cn(
              'flex items-center gap-2 transition-colors',
              rule.ok ? 'font-medium text-ink-primary' : 'text-ink-muted'
            )}
          >
            {rule.ok ? (
              <span className="inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-success text-brand-foreground">
                <Check className="size-3 stroke-[2.5]" aria-hidden="true" />
              </span>
            ) : (
              <Circle className="size-4 shrink-0 text-border-strong" aria-hidden="true" />
            )}
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
