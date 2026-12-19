import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Code2, RefreshCw } from 'lucide-react';
import { ApiClientError } from '@/core/api/httpClient';
import type { SubmissionSummary } from '@/core/types/api';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui';
import { listMySubmissions } from './practiceApi';
import { SubmissionSourceDialog, getVerdictTone } from './SubmissionSourceDialog';

export interface SubmissionHistoryPanelProps {
  problemId: number;
  refreshKey?: number;
}

function formatSubmissionTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Displays the authenticated user's submissions in Workspace:
 * - "Bài này": fetches `size=100` and filters client-side by `problemId` (`docs/api-contract.md` has no problemId query param).
 * - "Tất cả bài": server-paginated (`size=20`).
 */
export function SubmissionHistoryPanel({
  problemId,
  refreshKey = 0,
}: SubmissionHistoryPanelProps) {
  const [scope, setScope] = useState<'problem' | 'all'>('problem');
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<SubmissionSummary[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<number | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      if (scope === 'problem') {
        const res = await listMySubmissions({
          page: 0,
          size: 100,
          sort: 'submittedAt,desc',
        });
        setItems(res.content.filter((item) => item.problemId === problemId));
        setTotalPages(1);
        setTotalElements(res.totalElements);
      } else {
        const res = await listMySubmissions({
          page,
          size: 20,
          sort: 'submittedAt,desc',
        });
        setItems(res.content);
        setTotalPages(Math.max(1, res.totalPages));
        setTotalElements(res.totalElements);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : 'Không thể tải lịch sử nộp bài.'
      );
    } finally {
      setLoading(false);
    }
  }, [scope, page, problemId]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory, refreshKey]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant={scope === 'problem' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => {
              setScope('problem');
              setPage(0);
            }}
          >
            Bài này
          </Button>
          <Button
            type="button"
            variant={scope === 'all' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => {
              setScope('all');
              setPage(0);
            }}
          >
            Tất cả bài
          </Button>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => void loadHistory()}
          aria-label="Làm mới lịch sử"
        >
          <RefreshCw aria-hidden="true" data-icon="inline-start" />
          Làm mới
        </Button>
      </div>

      {scope === 'problem' && totalElements > 100 ? (
        <p className="text-xs text-ink-muted">
          Đang lọc theo bài #{problemId} trong 100 lượt nộp gần nhất. Chuyển sang &quot;Tất cả bài&quot; để phân trang toàn bộ lịch sử.
        </p>
      ) : null}

      {loading ? (
        <LoadingState variant="skeleton" rows={4} />
      ) : errorMessage ? (
        <ErrorState
          mascot={null}
          message={errorMessage}
          onRetry={() => void loadHistory()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          mascot={null}
          title="Chưa có lượt nộp bài nào"
          description={
            scope === 'problem'
              ? 'Hãy bấm Nộp bài ở trình soạn thảo để gửi lời giải lên sandbox.'
              : 'Lịch sử nộp bài của bạn sẽ hiển thị tại đây.'
          }
          className="py-6"
        />
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                {scope === 'all' ? <TableHead>Bài</TableHead> : null}
                <TableHead>Ngôn ngữ</TableHead>
                <TableHead>Verdict</TableHead>
                <TableHead className="text-right">Thời gian</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow
                  key={item.id}
                  tabIndex={0}
                  role="button"
                  aria-label={`Xem chi tiết bài nộp #${item.id}`}
                  className="cursor-pointer hover:bg-elevated/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  onClick={() => setSelectedSubmissionId(item.id)}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedSubmissionId(item.id);
                    }
                  }}
                >
                  <TableCell className="font-mono text-xs ca-tabular tabular-nums text-brand">
                    #{item.id}
                  </TableCell>
                  {scope === 'all' ? (
                    <TableCell className="max-w-40 truncate text-xs font-medium text-ink-primary">
                      {item.problemTitle}
                    </TableCell>
                  ) : null}
                  <TableCell>
                    <Badge tone="neutral" mono>
                      {item.language}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge tone={getVerdictTone(item.verdict)}>
                      {item.verdict ?? item.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right text-xs text-ink-muted">
                    <div className="inline-flex items-center gap-2">
                      <span>{formatSubmissionTime(item.submittedAt)}</span>
                      <Code2 className="size-3.5 text-ink-muted" aria-hidden="true" />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {scope === 'all' && totalPages > 1 ? (
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-ink-muted ca-tabular tabular-nums">
                Trang {page + 1} / {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  <ChevronLeft aria-hidden="true" data-icon="inline-start" />
                  Trước
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Sau
                  <ChevronRight aria-hidden="true" data-icon="inline-end" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}

      <SubmissionSourceDialog
        submissionId={selectedSubmissionId}
        onClose={() => setSelectedSubmissionId(null)}
      />
    </div>
  );
}
