import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, EyeOff } from 'lucide-react';
import type {
  AdminProblemSummary,
  ProblemDetail,
  ProblemStatus,
  UpdateProblemStatusResponse,
} from '@/core/types/api';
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
import { fetchProblemDetail, updateProblemStatus } from './adminApi';
import { formatCompactDateTime, parseApiError } from './adminHelpers';
import {
  DIFFICULTY_META,
  getAdminModerationActions,
  STATUS_META,
} from './problemFormSchema';

export interface AdminProblemInspectDialogProps {
  problem: AdminProblemSummary | null;
  onClose: () => void;
  onStatusUpdated: (response: UpdateProblemStatusResponse) => void;
}

/**
 * Problem moderation inspection dialog fetching full statement + sample test cases.
 */
export function AdminProblemInspectDialog({
  problem,
  onClose,
  onStatusUpdated,
}: AdminProblemInspectDialogProps) {
  const requestSeqRef = useRef(0);
  const [detail, setDetail] = useState<ProblemDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [pendingDecision, setPendingDecision] = useState<ProblemStatus | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadDetail = useCallback(async (problemId: number) => {
    const reqId = ++requestSeqRef.current;
    setLoading(true);
    setLoadError(null);
    setActionError(null);
    setPendingDecision(null);
    try {
      const data = await fetchProblemDetail(problemId);
      if (requestSeqRef.current !== reqId) {
        return;
      }
      setDetail(data);
    } catch (err) {
      if (requestSeqRef.current !== reqId) {
        return;
      }
      const parsed = parseApiError(err, 'Không thể tải chi tiết bài toán để kiểm duyệt.');
      setLoadError(parsed.message);
    } finally {
      if (requestSeqRef.current === reqId) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (problem) {
      void loadDetail(problem.id);
    } else {
      requestSeqRef.current += 1;
      setDetail(null);
      setLoading(false);
      setPendingDecision(null);
      setLoadError(null);
      setActionError(null);
    }
  }, [problem, loadDetail]);

  const handleConfirmDecision = async () => {
    if (!problem || !pendingDecision) {
      return;
    }
    setSubmitting(true);
    setActionError(null);
    try {
      const res = await updateProblemStatus(problem.id, pendingDecision);
      toast.success(`Đã cập nhật trạng thái "${problem.slug}" sang ${res.status}.`);
      setPendingDecision(null);
      onStatusUpdated(res);
      onClose();
    } catch (err) {
      const parsed = parseApiError(err, 'Không thể cập nhật trạng thái bài toán.');
      setActionError(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  const currentStatus = detail?.status ?? problem?.status ?? 'PENDING_REVIEW';
  const statusMeta = STATUS_META[currentStatus];
  const diffMeta = DIFFICULTY_META[detail?.difficulty ?? problem?.difficulty ?? 'MEDIUM'];
  const sampleCases = detail?.sampleTestCases ?? [];
  const { canPublish, canHide } = getAdminModerationActions(currentStatus);

  return (
    <Dialog
      open={problem !== null}
      onOpenChange={(open) => {
        if (!open && !submitting) {
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusMeta.tone} mono>
              {statusMeta.label}
            </Badge>
            <Badge tone={diffMeta.tone} mono>
              {diffMeta.label}
            </Badge>
            {problem ? (
              <span className="font-mono text-xs text-ink-muted ca-tabular">
                #{problem.id} · {problem.slug}
              </span>
            ) : null}
          </div>
          <DialogTitle>{detail?.title ?? problem?.title ?? 'Kiểm duyệt đề bài'}</DialogTitle>
          <DialogDescription>
            {problem
              ? `Tác giả: ${problem.authorDisplayName} (#${problem.authorId}) · Tổng test: ${problem.testCaseCount} · Tạo lúc ${formatCompactDateTime(problem.createdAt)}`
              : 'Xem xét nội dung đề bài, giới hạn và test mẫu trước khi duyệt phát hành.'}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <LoadingState variant="skeleton" rows={5} label="Đang tải nội dung đề bài..." />
        ) : loadError && problem ? (
          <ErrorState
            title="Lỗi tải chi tiết"
            message={loadError}
            onRetry={() => void loadDetail(problem.id)}
          />
        ) : detail ? (
          <div className="flex flex-col gap-4">
            <dl className="grid grid-cols-3 divide-x divide-border-subtle rounded-sm border border-border-subtle bg-subtle text-center">
              <div className="px-3 py-2">
                <dt className="text-[11px] uppercase tracking-wider text-ink-muted">ELO</dt>
                <dd className="font-mono text-sm font-semibold text-ink-primary ca-tabular">
                  {detail.eloDifficulty}
                </dd>
              </div>
              <div className="px-3 py-2">
                <dt className="text-[11px] uppercase tracking-wider text-ink-muted">Time Limit</dt>
                <dd className="font-mono text-sm font-semibold text-ink-primary ca-tabular">
                  {detail.timeLimitMs} ms
                </dd>
              </div>
              <div className="px-3 py-2">
                <dt className="text-[11px] uppercase tracking-wider text-ink-muted">Memory</dt>
                <dd className="font-mono text-sm font-semibold text-ink-primary ca-tabular">
                  {detail.memoryLimitMb} MB
                </dd>
              </div>
            </dl>

            <section className="flex flex-col gap-2 rounded-sm border border-border-subtle bg-elevated/40 p-3.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Mô tả đề bài
              </h3>
              <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-ink-primary">
                {detail.description}
              </pre>
            </section>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-sm border border-border-subtle bg-subtle p-3">
                <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Input Format
                </h4>
                <p className="whitespace-pre-wrap text-xs text-ink-secondary">
                  {detail.inputFormat || '—'}
                </p>
              </div>
              <div className="rounded-sm border border-border-subtle bg-subtle p-3">
                <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Output Format
                </h4>
                <p className="whitespace-pre-wrap text-xs text-ink-secondary">
                  {detail.outputFormat || '—'}
                </p>
              </div>
            </div>

            {detail.constraintsText ? (
              <div className="rounded-sm border border-border-subtle bg-subtle p-3">
                <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Constraints
                </h4>
                <pre className="whitespace-pre-wrap font-mono text-xs text-ink-primary">
                  {detail.constraintsText}
                </pre>
              </div>
            ) : null}

            <section className="flex flex-col gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Sample Test Cases ({sampleCases.length})
              </h4>
              {sampleCases.length === 0 ? (
                <p className="rounded-sm border border-dashed border-border-muted p-3 text-xs text-ink-muted">
                  Không có sample test case công khai đi kèm.
                </p>
              ) : (
                <div className="divide-y divide-border-subtle rounded-sm border border-border-subtle bg-subtle">
                  {sampleCases.map((tc) => (
                    <div key={tc.id} className="grid grid-cols-1 gap-2 p-2.5 md:grid-cols-2">
                      <div>
                        <span className="text-[11px] font-mono text-ink-muted">
                          #{tc.orderIndex} Input
                        </span>
                        <pre className="mt-1 overflow-auto rounded-sm bg-elevated p-2 font-mono text-xs text-ink-primary">
                          {tc.inputData || '(rỗng)'}
                        </pre>
                      </div>
                      <div>
                        <span className="text-[11px] font-mono text-ink-muted">
                          #{tc.orderIndex} Output
                        </span>
                        <pre className="mt-1 overflow-auto rounded-sm bg-elevated p-2 font-mono text-xs text-ink-primary">
                          {tc.expectedOutput}
                        </pre>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : null}

        {actionError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-sm border border-danger/35 bg-danger/10 px-3 py-2 text-xs text-danger"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{actionError}</span>
          </div>
        ) : null}

        {pendingDecision ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-info/40 bg-info/10 px-3 py-2.5">
            <span className="text-xs text-ink-primary">
              Xác nhận chuyển trạng thái bài sang{' '}
              <strong className="font-mono">{pendingDecision}</strong>?
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={submitting}
                onClick={() => setPendingDecision(null)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                variant={pendingDecision === 'HIDDEN' ? 'danger' : 'primary'}
                size="sm"
                isLoading={submitting}
                onClick={() => void handleConfirmDecision()}
              >
                Xác nhận {pendingDecision}
              </Button>
            </div>
          </div>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" disabled={submitting} onClick={onClose}>
            Đóng
          </Button>
          {canHide ? (
            <Button
              type="button"
              variant="danger"
              disabled={loading || Boolean(loadError) || submitting}
              onClick={() => setPendingDecision('HIDDEN')}
            >
              <EyeOff className="size-4" aria-hidden="true" />
              Từ chối / Ẩn (HIDDEN)
            </Button>
          ) : null}
          {canPublish ? (
            <Button
              type="button"
              variant="primary"
              disabled={loading || Boolean(loadError) || submitting}
              onClick={() => setPendingDecision('PUBLISHED')}
            >
              <CheckCircle2 className="size-4" aria-hidden="true" />
              Duyệt phát hành (PUBLISHED)
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
