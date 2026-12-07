import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { ApiClientError } from '@/core/api/httpClient';
import type { SubmissionDetail, SubmissionVerdict } from '@/core/types/api';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  ErrorState,
  LoadingState,
  toast,
} from '@/shared/ui';
import { getSubmissionDetail } from './practiceApi';

export function getVerdictTone(
  verdict: SubmissionVerdict | null
): 'success' | 'danger' | 'warning' | 'neutral' {
  if (!verdict) return 'neutral';
  if (verdict === 'ACCEPTED') return 'success';
  if (verdict === 'TIME_LIMIT_EXCEEDED' || verdict === 'MEMORY_LIMIT_EXCEEDED') {
    return 'warning';
  }
  return 'danger';
}

export interface SubmissionSourceDialogProps {
  submissionId: number | null;
  onClose: () => void;
}

/**
 * Modal viewer fetching full submission metrics, compiler errors, and source code (`GET /api/submissions/{id}`).
 */
export function SubmissionSourceDialog({
  submissionId,
  onClose,
}: SubmissionSourceDialogProps) {
  const [detail, setDetail] = useState<SubmissionDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (submissionId === null) {
      setDetail(null);
      setErrorMessage(null);
      setCopied(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMessage(null);
    setCopied(false);

    void getSubmissionDetail(submissionId)
      .then((res) => {
        if (!cancelled) {
          setDetail(res);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMessage(
            err instanceof ApiClientError
              ? err.message
              : 'Không thể tải chi tiết bài nộp.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [submissionId]);

  const handleCopy = async () => {
    if (!detail) return;
    try {
      await navigator.clipboard.writeText(detail.sourceCode);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2000);
      toast.success('Đã sao chép mã nguồn vào clipboard.');
    } catch {
      toast.error('Trình duyệt không cho phép sao chép tự động.');
    }
  };

  return (
    <Dialog open={submissionId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            {submissionId !== null ? `Chi tiết bài nộp #${submissionId}` : 'Chi tiết bài nộp'}
          </DialogTitle>
          <DialogDescription>
            Xem lại verdict, thông số thực thi và mã nguồn đã gửi lên sandbox.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <LoadingState variant="skeleton" rows={4} />
        ) : errorMessage ? (
          <ErrorState mascot={null} message={errorMessage} />
        ) : detail ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={getVerdictTone(detail.verdict)}>
                {detail.verdict ?? detail.status}
              </Badge>
              <Badge tone="neutral" mono>
                {detail.language}
              </Badge>
              {detail.executionTimeMs !== null ? (
                <Badge tone="info" mono>
                  {detail.executionTimeMs} ms
                </Badge>
              ) : null}
              {detail.memoryUsedKb !== null ? (
                <Badge tone="info" mono>
                  {detail.memoryUsedKb} KB
                </Badge>
              ) : null}
              {detail.passedTestCases !== null && detail.totalTestCases !== null ? (
                <Badge tone="neutral" mono>
                  {detail.passedTestCases}/{detail.totalTestCases} test cases
                </Badge>
              ) : null}
            </div>

            {detail.compileOutput ? (
              <div className="rounded-md border border-danger/30 bg-danger/10 p-3">
                <div className="mb-1 text-xs font-semibold text-danger">Compile Output</div>
                <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs text-danger">
                  {detail.compileOutput}
                </pre>
              </div>
            ) : null}

            {detail.errorMessage ? (
              <div className="rounded-md border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
                {detail.errorMessage}
              </div>
            ) : null}

            <div className="rounded-md border border-border-muted bg-app p-3">
              <pre className="max-h-80 overflow-auto whitespace-pre font-mono text-xs leading-relaxed text-ink-primary">
                <code>{detail.sourceCode}</code>
              </pre>
            </div>
          </div>
        ) : null}

        <DialogFooter>
          {detail ? (
            <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopy()}>
              {copied ? (
                <>
                  <Check aria-hidden="true" data-icon="inline-start" />
                  Đã sao chép
                </>
              ) : (
                <>
                  <Copy aria-hidden="true" data-icon="inline-start" />
                  Sao chép mã nguồn
                </>
              )}
            </Button>
          ) : null}
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
