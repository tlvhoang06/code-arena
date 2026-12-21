import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
} from 'lucide-react';
import type {
  AdminProblemSummary,
  PageResponse,
  ProblemStatus,
  UpdateProblemStatusResponse,
} from '@/core/types/api';
import { DataListLayout, PageHeader } from '@/shared/layouts';
import { cn } from '@/shared/lib/cn';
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
  Input,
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  toast,
} from '@/shared/ui';
import { fetchAdminProblems, updateProblemStatus } from './adminApi';
import { formatCompactDateTime, parseApiError } from './adminHelpers';
import { AdminProblemInspectDialog } from './AdminProblemInspectDialog';
import { AdminUserLockPanel } from './AdminUserLockPanel';
import {
  DIFFICULTY_META,
  getAdminModerationActions,
  STATUS_META,
} from './problemFormSchema';

type AdminStatusFilter = ProblemStatus | 'ALL';

const ADMIN_STATUS_OPTIONS: { value: AdminStatusFilter; label: string }[] = [
  { value: 'PENDING_REVIEW', label: 'PENDING_REVIEW' },
  { value: 'ALL', label: 'Tất cả' },
  { value: 'DRAFT', label: 'DRAFT' },
  { value: 'PUBLISHED', label: 'PUBLISHED' },
  { value: 'HIDDEN', label: 'HIDDEN' },
];

interface QuickDecisionTarget {
  problem: AdminProblemSummary;
  nextStatus: ProblemStatus;
}

/**
 * Admin moderation & system console (`/admin`).
 */
export function AdminConsolePage() {
  const [activeTab, setActiveTab] = useState<string>('moderation');

  const [statusFilter, setStatusFilter] = useState<AdminStatusFilter>('PENDING_REVIEW');
  const [authorIdInput, setAuthorIdInput] = useState<string>('');
  const [appliedAuthorId, setAppliedAuthorId] = useState<number | undefined>(undefined);
  const [authorFilterError, setAuthorFilterError] = useState<string | null>(null);
  const [sort, setSort] = useState<string>('createdAt,asc');
  const [page, setPage] = useState<number>(0);

  const [data, setData] = useState<PageResponse<AdminProblemSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [inspectTarget, setInspectTarget] = useState<AdminProblemSummary | null>(null);
  const [quickTarget, setQuickTarget] = useState<QuickDecisionTarget | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const parseAuthorFilter = useCallback((raw: string): { valid: boolean; value?: number } => {
    const trimmed = raw.trim();
    if (!trimmed) {
      return { valid: true, value: undefined };
    }
    if (/^\d+$/.test(trimmed) && Number(trimmed) > 0) {
      return { valid: true, value: Number(trimmed) };
    }
    return { valid: false };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const parsed = parseAuthorFilter(authorIdInput);
      if (!parsed.valid) {
        setAuthorFilterError('Author ID phải là số nguyên dương.');
        return;
      }
      setAuthorFilterError(null);
      setAppliedAuthorId((prev) => {
        if (prev !== parsed.value) {
          setPage(0);
        }
        return parsed.value;
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [authorIdInput, parseAuthorFilter]);

  const handleAuthorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseAuthorFilter(authorIdInput);
    if (!parsed.valid) {
      setAuthorFilterError('Author ID phải là số nguyên dương.');
      return;
    }
    setAuthorFilterError(null);
    setAppliedAuthorId(parsed.value);
    setPage(0);
  };

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetchAdminProblems({
        status: statusFilter === 'ALL' ? '' : statusFilter,
        authorId: appliedAuthorId,
        page,
        size: 15,
        sort,
      });
      setData(response);
    } catch (err) {
      const parsed = parseApiError(err, 'Không thể tải hàng đợi kiểm duyệt.');
      setErrorMessage(parsed.message);
    } finally {
      setLoading(false);
    }
  }, [appliedAuthorId, page, sort, statusFilter]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const handleStatusFilterChange = (nextStatus: AdminStatusFilter) => {
    setStatusFilter(nextStatus);
    setPage(0);
  };

  const handleStatusUpdated = (_res: UpdateProblemStatusResponse) => {
    void loadQueue();
  };

  const handleConfirmQuickDecision = async () => {
    if (!quickTarget) {
      return;
    }
    setUpdatingStatus(true);
    try {
      const res = await updateProblemStatus(quickTarget.problem.id, quickTarget.nextStatus);
      toast.success(`Đã chuyển "${quickTarget.problem.slug}" sang ${res.status}.`);
      setQuickTarget(null);
      await loadQueue();
    } catch (err) {
      const parsed = parseApiError(err, 'Không thể cập nhật trạng thái bài toán.');
      toast.error(parsed.message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const renderQueueContent = () => {
    if (loading) {
      return (
        <LoadingState
          variant="skeleton"
          rows={5}
          label="Đang tải hàng đợi kiểm duyệt đề bài..."
        />
      );
    }

    if (errorMessage) {
      return (
        <ErrorState
          title="Không tải được hàng đợi kiểm duyệt"
          message={errorMessage}
          onRetry={() => void loadQueue()}
        />
      );
    }

    if (!data || data.content.length === 0) {
      return (
        <EmptyState
          title="Hàng đợi kiểm duyệt đang trống"
          description={
            statusFilter === 'PENDING_REVIEW'
              ? 'Hiện không có đề bài nào đang chờ Admin kiểm duyệt.'
              : `Không tìm thấy bài toán nào khớp bộ lọc ${statusFilter}.`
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
              <TableHead>Tác giả</TableHead>
              <TableHead>Độ khó / ELO</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="text-right">Test</TableHead>
              <TableHead>Gửi lúc</TableHead>
              <TableHead className="text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.content.map((item) => {
              const statusMeta = STATUS_META[item.status];
              const diffMeta = DIFFICULTY_META[item.difficulty];
              const { canPublish, canHide } = getAdminModerationActions(item.status);

              return (
                <TableRow key={item.id}>
                  <TableCell>
                    <div className="flex flex-col">
                      <button
                        type="button"
                        onClick={() => setInspectTarget(item)}
                        className="text-left font-medium text-ink-primary transition-colors hover:text-info"
                      >
                        {item.title}
                      </button>
                      <span className="font-mono text-xs text-ink-muted">
                        #{item.id} · {item.slug}
                      </span>
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="flex flex-col">
                      <span className="text-xs font-medium text-ink-primary">
                        {item.authorDisplayName}
                      </span>
                      <span className="font-mono text-[11px] text-ink-muted ca-tabular">
                        ID #{item.authorId}
                      </span>
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Badge tone={diffMeta.tone} mono>
                        {diffMeta.label}
                      </Badge>
                      <span className="font-mono text-xs text-ink-secondary ca-tabular">
                        {item.eloDifficulty}
                      </span>
                    </div>
                  </TableCell>

                  <TableCell>
                    <Badge tone={statusMeta.tone} mono>
                      {statusMeta.label}
                    </Badge>
                  </TableCell>

                  <TableCell className="text-right font-mono text-xs text-ink-primary ca-tabular">
                    {item.testCaseCount}
                  </TableCell>

                  <TableCell className="font-mono text-xs text-ink-muted ca-tabular">
                    {formatCompactDateTime(item.createdAt)}
                  </TableCell>

                  <TableCell className="text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setInspectTarget(item)}
                      >
                        <Eye className="size-3.5" aria-hidden="true" />
                        Chi tiết
                      </Button>

                      {canPublish ? (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setQuickTarget({ problem: item, nextStatus: 'PUBLISHED' })
                          }
                        >
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          Duyệt
                        </Button>
                      ) : null}

                      {canHide ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`Ẩn bài ${item.title}`}
                          onClick={() =>
                            setQuickTarget({ problem: item, nextStatus: 'HIDDEN' })
                          }
                        >
                          <EyeOff className="size-3.5 text-danger" aria-hidden="true" />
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
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Quản trị hệ thống (Admin)"
        description="Kiểm duyệt đề bài theo hàng đợi FIFO và quản lý trạng thái khóa/mở khóa tài khoản."
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="moderation">Kiểm duyệt bài toán</TabsTrigger>
          <TabsTrigger value="users">Quản trị tài khoản</TabsTrigger>
        </TabsList>

        <TabsContent value="moderation">
          <DataListLayout
            toolbar={
              <>
                <div
                  className="flex flex-wrap items-center gap-1"
                  role="group"
                  aria-label="Lọc trạng thái hàng đợi"
                >
                  {ADMIN_STATUS_OPTIONS.map((option) => {
                    const active = statusFilter === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleStatusFilterChange(option.value)}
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

                <div className="flex flex-wrap items-start gap-2">
                  <form onSubmit={handleAuthorSubmit} className="w-40">
                    <Input
                      aria-label="Lọc theo Author ID"
                      type="text"
                      inputMode="numeric"
                      className="font-mono text-xs ca-tabular"
                      placeholder="Author ID..."
                      value={authorIdInput}
                      error={authorFilterError ?? undefined}
                      onChange={(e) => setAuthorIdInput(e.target.value)}
                    />
                  </form>
                  <div className="w-44">
                    <Select
                      value={sort}
                      onValueChange={(value) => {
                        setSort(value);
                        setPage(0);
                      }}
                    >
                      <SelectTrigger aria-label="Thứ tự hàng đợi">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="createdAt,asc">FIFO (Cũ nhất trước)</SelectItem>
                        <SelectItem value="createdAt,desc">Mới nhất trước</SelectItem>
                        <SelectItem value="updatedAt,desc">Cập nhật gần nhất</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </>
            }
            content={renderQueueContent()}
            footer={
              data && data.totalElements > 0 ? (
                <>
                  <span className="font-mono text-xs text-ink-muted ca-tabular">
                    Trang {data.page + 1} / {Math.max(1, data.totalPages)} · Tổng{' '}
                    {data.totalElements} bài toán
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
        </TabsContent>

        <TabsContent value="users">
          <AdminUserLockPanel />
        </TabsContent>
      </Tabs>

      <AdminProblemInspectDialog
        problem={inspectTarget}
        onClose={() => setInspectTarget(null)}
        onStatusUpdated={handleStatusUpdated}
      />

      <Dialog
        open={quickTarget !== null}
        onOpenChange={(open) => {
          if (!open && !updatingStatus) {
            setQuickTarget(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {quickTarget?.nextStatus === 'PUBLISHED'
                ? 'Phê duyệt phát hành bài toán?'
                : 'Ẩn đề bài khỏi hệ thống?'}
            </DialogTitle>
            <DialogDescription>
              Đề bài <strong className="text-ink-primary">{quickTarget?.problem.title}</strong> sẽ
              chuyển sang trạng thái <code className="font-mono">{quickTarget?.nextStatus}</code>.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={updatingStatus}
              onClick={() => setQuickTarget(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant={quickTarget?.nextStatus === 'HIDDEN' ? 'danger' : 'primary'}
              isLoading={updatingStatus}
              onClick={() => void handleConfirmQuickDecision()}
            >
              Xác nhận {quickTarget?.nextStatus}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
