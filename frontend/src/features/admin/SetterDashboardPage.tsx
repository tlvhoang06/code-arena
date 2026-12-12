import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, FilePlus2, Pencil, Send } from 'lucide-react';
import type { PageResponse, ProblemStatus, SetterProblemSummary } from '@/core/types/api';
import { DataListLayout, PageHeader } from '@/shared/layouts';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  LoadingState,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import { useAuth } from '@/core/auth';
import { fetchMyProblems, submitProblemForReview, updateProblemStatus } from './adminApi';
import { formatCompactDateTime, parseApiError } from './adminHelpers';
import { DIFFICULTY_META, STATUS_META } from './problemFormSchema';

type StatusFilterValue = ProblemStatus | 'ALL';

const STATUS_FILTER_OPTIONS: { value: StatusFilterValue; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'DRAFT', label: 'DRAFT' },
  { value: 'PENDING_REVIEW', label: 'PENDING_REVIEW' },
  { value: 'PUBLISHED', label: 'PUBLISHED' },
  { value: 'HIDDEN', label: 'HIDDEN' },
];

/**
 * Problem Setter workspace dashboard (`/setter`).
 */
export function SetterDashboardPage() {
  const { user } = useAuth();
  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>('ALL');
  const [sort, setSort] = useState<string>('updatedAt,desc');
  const [page, setPage] = useState<number>(0);

  const [data, setData] = useState<PageResponse<SetterProblemSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [reviewTarget, setReviewTarget] = useState<SetterProblemSummary | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProblems = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await fetchMyProblems({
        status: statusFilter === 'ALL' ? '' : statusFilter,
        page,
        size: 15,
        sort,
      });
      setData(response);
    } catch (err) {
      const parsed = parseApiError(err, 'Không thể tải danh sách đề bài của bạn.');
      setErrorMessage(parsed.message);
    } finally {
      setLoading(false);
    }
  }, [page, sort, statusFilter]);

  useEffect(() => {
    void loadProblems();
  }, [loadProblems]);

  const handleStatusChange = (nextStatus: StatusFilterValue) => {
    setStatusFilter(nextStatus);
    setPage(0);
  };

  const handleConfirmReview = async () => {
    if (!reviewTarget) {
      return;
    }
    setSubmittingReview(true);
    try {
      if (user?.role === 'ADMIN') {
        await updateProblemStatus(reviewTarget.id, 'PENDING_REVIEW');
      } else {
        await submitProblemForReview(reviewTarget.id);
      }
      toast.success(`Đã gửi duyệt bài "${reviewTarget.title}".`);
      setReviewTarget(null);
      await loadProblems();
    } catch (err) {
      const parsed = parseApiError(err, 'Không thể gửi duyệt đề bài.');
      toast.error(
        parsed.status === 409
          ? 'Bài cần có ít nhất 1 test case hợp lệ mới gửi duyệt được.'
          : parsed.message
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  const renderContent = () => {
    if (loading) {
      return <LoadingState variant="skeleton" rows={5} label="Đang tải danh sách bài toán..." />;
    }

    if (errorMessage) {
      return (
        <ErrorState
          title="Không tải được danh sách bài toán"
          message={errorMessage}
          onRetry={() => void loadProblems()}
        />
      );
    }

    if (!data || data.content.length === 0) {
      return (
        <EmptyState
          title="Chưa có đề bài nào trong bộ lọc này"
          description={
            statusFilter === 'ALL'
              ? 'Bắt đầu tạo đề bài đầu tiên ở trạng thái DRAFT và bổ sung test case.'
              : `Không có bài nào đang ở trạng thái ${statusFilter}.`
          }
          action={
            <Button variant="primary" size="sm" asChild>
              <Link to="/setter/new">
                <FilePlus2 className="size-4" aria-hidden="true" />
                Tạo đề bài mới
              </Link>
            </Button>
          }
        />
      );
    }

    return (
      <div className="rounded-md border border-border-subtle bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Đề bài</TableHead>
              <TableHead>Độ khó / ELO</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="text-right">Test cases</TableHead>
              <TableHead>Cập nhật</TableHead>
              <TableHead className="text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.content.map((problem) => {
              const statusMeta = STATUS_META[problem.status];
              const diffMeta = DIFFICULTY_META[problem.difficulty];

              return (
                <TableRow key={problem.id}>
                  <TableCell>
                    <div className="flex flex-col">
                      <Link
                        to={`/setter/${problem.id}`}
                        className="font-medium text-ink-primary transition-colors hover:text-info"
                      >
                        {problem.title}
                      </Link>
                      <span className="font-mono text-xs text-ink-muted">
                        #{problem.id} · {problem.slug}
                      </span>
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Badge tone={diffMeta.tone} mono>
                        {diffMeta.label}
                      </Badge>
                      <span className="font-mono text-xs text-ink-secondary ca-tabular">
                        {problem.eloDifficulty}
                      </span>
                    </div>
                  </TableCell>

                  <TableCell>
                    <Badge tone={statusMeta.tone} mono>
                      {statusMeta.label}
                    </Badge>
                  </TableCell>

                  <TableCell className="text-right font-mono text-xs text-ink-primary ca-tabular">
                    {problem.testCaseCount}
                  </TableCell>

                  <TableCell className="font-mono text-xs text-ink-muted ca-tabular">
                    {formatCompactDateTime(problem.updatedAt)}
                  </TableCell>

                  <TableCell className="text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <Button variant="outline" size="sm" asChild>
                        <Link to={`/setter/${problem.id}`}>
                          <Pencil className="size-3.5" aria-hidden="true" />
                          Chỉnh sửa
                        </Link>
                      </Button>
                      {problem.status === 'DRAFT' && user && problem.authorId === user.id ? (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setReviewTarget(problem)}
                        >
                          <Send className="size-3.5" aria-hidden="true" />
                          Gửi duyệt
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    );
  };

  return (
    <>
      <DataListLayout
        header={
          <PageHeader
            title="Khu vực Problem Setter"
            description="Quản lý đề bài của bạn, nạp batch test case và gửi bài DRAFT lên hàng đợi kiểm duyệt."
            actions={
              <Button variant="primary" size="sm" asChild>
                <Link to="/setter/new">
                  <FilePlus2 className="size-4" aria-hidden="true" />
                  Tạo đề bài mới
                </Link>
              </Button>
            }
          />
        }
        toolbar={
          <>
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Lọc trạng thái đề bài">
              {STATUS_FILTER_OPTIONS.map((option) => {
                const active = statusFilter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleStatusChange(option.value)}
                    className={cn(
                      'rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors',
                      option.value !== 'ALL' && 'font-mono',
                      active
                        ? 'border-info/50 bg-info/15 text-info'
                        : 'border-transparent text-ink-muted hover:border-border-subtle hover:text-ink-primary'
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <div className="w-48">
              <Select
                value={sort}
                onValueChange={(value) => {
                  setSort(value);
                  setPage(0);
                }}
              >
                <SelectTrigger aria-label="Sắp xếp danh sách">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="updatedAt,desc">Cập nhật mới nhất</SelectItem>
                  <SelectItem value="createdAt,desc">Tạo mới nhất</SelectItem>
                  <SelectItem value="eloDifficulty,asc">ELO tăng dần</SelectItem>
                  <SelectItem value="eloDifficulty,desc">ELO giảm dần</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </>
        }
        content={renderContent()}
        footer={
          data && data.totalElements > 0 ? (
            <>
              <span className="font-mono text-xs text-ink-muted ca-tabular">
                Trang {data.page + 1} / {Math.max(1, data.totalPages)} · Tổng {data.totalElements}{' '}
                đề bài
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={data.page <= 0 || loading}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  Trước
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={data.page + 1 >= data.totalPages || loading}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Sau
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </>
          ) : null
        }
      />

      <Dialog
        open={reviewTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setReviewTarget(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Gửi đề bài lên Admin kiểm duyệt?</DialogTitle>
            <DialogDescription>
              Đề bài <strong className="text-ink-primary">{reviewTarget?.title}</strong> sẽ chuyển
              sang <code className="font-mono">PENDING_REVIEW</code>. Yêu cầu có ít nhất 1 test
              case.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={submittingReview}
              onClick={() => setReviewTarget(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              isLoading={submittingReview}
              onClick={() => void handleConfirmReview()}
            >
              Xác nhận gửi duyệt
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
