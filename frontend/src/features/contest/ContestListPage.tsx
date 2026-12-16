import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ContestStatus } from '@/core/types/api';
import { DataListLayout, PageHeader } from '@/shared/layouts';
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/shared/ui';
import { ContestCountdown } from './ContestCountdown';
import { fetchContests, isContestMock } from './contestApi';
import { useNow, useRemoteData } from './contestHooks';
import { PHASE_META, formatDateTime, formatDuration, getContestPhase } from './contestTime';

const PAGE_SIZE = 10;
const TAB_ORDER: ContestStatus[] = ['ACTIVE', 'UPCOMING', 'CLOSED'];

const ACTION_LABELS: Record<ContestStatus, string> = {
  ACTIVE: 'Vào thi',
  UPCOMING: 'Xem và đăng ký',
  CLOSED: 'Xem đề',
};

const EMPTY_MESSAGES: Record<ContestStatus, { title: string; description: string }> = {
  ACTIVE: {
    title: 'Không có kỳ thi nào đang diễn ra',
    description: 'Xem tab "Sắp diễn ra" để đăng ký trước kỳ thi tiếp theo.',
  },
  UPCOMING: {
    title: 'Chưa có lịch thi mới',
    description: 'Kỳ thi mới sẽ xuất hiện ở đây khi ban tổ chức công bố.',
  },
  CLOSED: {
    title: 'Chưa có kỳ thi nào kết thúc',
    description: 'Đề của các kỳ thi đã xong sẽ được lưu lại ở đây.',
  },
};

function parseStatus(value: string | null): ContestStatus {
  return TAB_ORDER.find((status) => status === value) ?? 'ACTIVE';
}

/** Contest browser (`/contests`) with one tab per phase. */
export function ContestListPage() {
  // The tab lives in the URL so "back" from a contest returns to the same tab.
  const [searchParams, setSearchParams] = useSearchParams();
  const status = parseStatus(searchParams.get('status'));
  const [page, setPage] = useState(0);
  const now = useNow();

  const loader = useCallback(
    () => fetchContests({ status, page, size: PAGE_SIZE }),
    [status, page]
  );
  const { data, loading, error, reload } = useRemoteData(
    loader,
    'Không thể tải danh sách kỳ thi.'
  );

  // Refresh once a listed contest has started or ended and belongs to another tab.
  const movedIds = (data?.content ?? [])
    .filter((contest) => getContestPhase(contest, now) !== status)
    .map((contest) => contest.id)
    .join(',');
  useEffect(() => {
    if (movedIds) {
      void reload(true);
    }
  }, [movedIds, reload]);

  const handleTabChange = (value: string) => {
    setPage(0);
    setSearchParams({ status: value }, { replace: true });
  };

  const renderContent = () => {
    if (loading) {
      return <LoadingState variant="skeleton" rows={4} label="Đang tải kỳ thi..." />;
    }
    if (error) {
      return (
        <ErrorState
          title="Không tải được danh sách kỳ thi"
          message={error}
          onRetry={() => void reload()}
        />
      );
    }
    if (!data || data.content.length === 0) {
      return <EmptyState {...EMPTY_MESSAGES[status]} />;
    }
    return (
      <ul className="ed-ledger">
        {data.content.map((contest) => (
          <li key={contest.id} className="ed-row">
            <div className="min-w-0">
              <p className="ed-label">
                {status === 'CLOSED'
                  ? `Kết thúc ${formatDateTime(contest.endTime)}`
                  : `Bắt đầu ${formatDateTime(contest.startTime)}`}
                {` / ${formatDuration(contest)}`}
              </p>
              <h2 className="ed-row-title text-balance">
                <Link to={`/contests/${contest.id}`} className="ed-link">
                  {contest.title}
                </Link>
              </h2>
              <p className="ed-lede">{contest.description}</p>
            </div>
            <div className="flex flex-col items-start justify-center gap-4 md:items-end">
              {status === 'CLOSED' ? null : (
                <ContestCountdown
                  startTime={contest.startTime}
                  endTime={contest.endTime}
                  now={now}
                  size="block"
                  className="md:items-end"
                />
              )}
              <Button
                asChild
                variant={status === 'ACTIVE' ? 'primary' : 'outline'}
                size="md"
              >
                <Link to={`/contests/${contest.id}`}>{ACTION_LABELS[status]}</Link>
              </Button>
            </div>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <div className="py-8">
      <DataListLayout
        content={
          <Tabs
            value={status}
            onValueChange={handleTabChange}
            orientation="vertical"
            className="ed-split"
          >
            <div>
              <div className="ed-bare">
                <PageHeader
                  title="Kỳ thi"
                  description="Đăng ký trước giờ thi, đề tự mở khi đồng hồ về 0."
                />
              </div>
              <TabsList className="ed-tablist">
                {TAB_ORDER.map((tab) => (
                  <TabsTrigger key={tab} value={tab} className="ed-tab">
                    {PHASE_META[tab].label}
                  </TabsTrigger>
                ))}
              </TabsList>
              {isContestMock ? <p className="ed-label ed-label-warn mt-6">Dữ liệu mẫu</p> : null}
            </div>
            <TabsContent value={status} className="ed-panel">
              {renderContent()}
            </TabsContent>
          </Tabs>
        }
        footer={
          data && data.totalPages > 1 ? (
            <>
              <span className="ed-label">
                Trang {data.page + 1}/{data.totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page === 0}
                  onClick={() => setPage(page - 1)}
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  Trước
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page + 1 >= data.totalPages}
                  onClick={() => setPage(page + 1)}
                >
                  Sau
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </>
          ) : null
        }
      />
    </div>
  );
}
