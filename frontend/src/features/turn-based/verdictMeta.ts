import type { SubmissionVerdict } from '@/core/types/api';
import type { BadgeProps } from '@/shared/ui';
import type { OwnSubmission } from './turnBasedTypes';

export const VERDICT_META: Record<SubmissionVerdict, { label: string; tone: BadgeProps['tone'] }> = {
  ACCEPTED: { label: 'Accepted', tone: 'success' },
  WRONG_ANSWER: { label: 'Wrong Answer', tone: 'danger' },
  TIME_LIMIT_EXCEEDED: { label: 'Time Limit', tone: 'warning' },
  MEMORY_LIMIT_EXCEEDED: { label: 'Memory Limit', tone: 'warning' },
  COMPILATION_ERROR: { label: 'Compile Error', tone: 'danger' },
  RUNTIME_ERROR: { label: 'Runtime Error', tone: 'danger' },
  OUTPUT_LIMIT_EXCEEDED: { label: 'Output Limit', tone: 'warning' },
  SYSTEM_ERROR: { label: 'Lỗi máy chấm', tone: 'neutral' },
};

/** Badge text and tone of a submission, judged or not. */
export function describeSubmission(submission: OwnSubmission): {
  label: string;
  tone: BadgeProps['tone'];
} {
  if (submission.status === 'QUEUED' || submission.status === 'RUNNING') {
    return { label: 'Đang chấm', tone: 'info' };
  }
  if (submission.status === 'SYSTEM_ERROR' || !submission.verdict) {
    return VERDICT_META.SYSTEM_ERROR;
  }
  return VERDICT_META[submission.verdict];
}

/** Toast text once a submission is judged. */
export function judgedMessage(submission: OwnSubmission): string {
  if (submission.status === 'SYSTEM_ERROR' || submission.verdict === 'SYSTEM_ERROR') {
    return 'Máy chấm gặp lỗi, bài này không được tính. Bạn được nộp lại trong lượt này.';
  }
  const label = describeSubmission(submission).label;
  const tests =
    submission.passedTestCases !== null && submission.totalTestCases !== null
      ? ` (${submission.passedTestCases}/${submission.totalTestCases} test)`
      : '';
  return submission.verdict === 'ACCEPTED'
    ? `Accepted${tests}. Bạn đã giải được bài!`
    : `${label}${tests}. Lượt chuyển sang đối thủ.`;
}
