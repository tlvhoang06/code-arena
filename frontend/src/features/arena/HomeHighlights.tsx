import { useCallback, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/core/auth';
import type { ProblemDifficulty } from '@/core/types/api';
import {
  ContestCountdown,
  PHASE_META,
  fetchContests,
  formatDateTime,
  formatDuration,
  getContestPhase,
  isContestMock,
  useNow,
  useRemoteData,
} from '@/features/contest';
import { Button, EmptyState, ErrorState, LoadingState } from '@/shared/ui';
import { fetchRecentProblems } from './arenaApi';

const CONTESTS_PER_PHASE = 3;

const DIFFICULTY_LABELS: Record<ProblemDifficulty, string> = {
  EASY: 'Dễ',
  MEDIUM: 'Trung bình',
  HARD: 'Khó',
};

/** Upcoming contests and newly published problems on the home page. */
export function HomeHighlights() {
  const { status } = useAuth();

  if (status === 'loading') {
    return <LoadingState variant="skeleton" rows={3} label="Đang tải trang chính..." />;
  }
  // Both lists need a signed-in user (the API rejects guests).
  if (status !== 'authenticated') {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="ed-lede">Đăng nhập để xem cuộc thi sắp đến và bài toán mới xuất bản.</p>
        <Button asChild variant="outline" size="sm">
          <Link to="/login">Đăng nhập để xem</Link>
        </Button>
      </div>
    );
  }
  return (
    <>
      <ContestHighlights />
      <ProblemHighlights />
    </>
  );
}

/** A heading in the narrow left column with its list on the right. */
function HighlightSection({
  title,
  isSample,
  more,
  children,
}: {
  title: string;
  isSample: boolean;
  more: { to: string; label: string };
  children: ReactNode;
}) {
  return (
    <section className="ed-split" aria-label={title}>
      <div className="flex flex-col items-start gap-3">
        <h2 className="ed-row-title">{title}</h2>
        {isSample ? <p className="ed-label ed-label-warn">Dữ liệu mẫu</p> : null}
        <Button asChild variant="outline" size="sm">
          <Link to={more.to}>{more.label}</Link>
        </Button>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function ContestHighlights() {
  const now = useNow();
  const loader = useCallback(async () => {
    const pages = await Promise.all(
      (['ACTIVE', 'UPCOMING'] as const).map((status) =>
        fetchContests({ status, page: 0, size: CONTESTS_PER_PHASE })
      )
    );
    return pages.flatMap((page) => page.content ?? []);
  }, []);
  const { data, loading, error, reload } = useRemoteData(loader, 'Không thể tải cuộc thi.');

  // A contest that ends while the page is open drops off the list.
  const contests = (data ?? []).filter((contest) => getContestPhase(contest, now) !== 'CLOSED');

  const renderContests = () => {
    if (loading) {
      return <LoadingState variant="skeleton" rows={3} label="Đang tải cuộc thi..." />;
    }
    if (error) {
      return (
        <ErrorState
          title="Không tải được cuộc thi"
          message={error}
          onRetry={() => void reload()}
        />
      );
    }
    if (contests.length === 0) {
      return (
        <EmptyState
          title="Chưa có cuộc thi nào sắp đến"
          description="Cuộc thi mới sẽ xuất hiện ở đây khi ban tổ chức công bố."
        />
      );
    }
    return (
      <ul className="ed-ledger">
        {contests.map((contest) => (
          <li key={contest.id} className="ed-row">
            <div className="min-w-0">
              <p className="ed-label">
                {PHASE_META[getContestPhase(contest, now)].label} /{' '}
                {formatDateTime(contest.startTime)} / {formatDuration(contest)}
              </p>
              <h3 className="ed-row-title text-balance">
                <Link to={`/contests/${contest.id}`} className="ed-link">
                  {contest.title}
                </Link>
              </h3>
              <p className="ed-lede">{contest.description}</p>
            </div>
            <ContestCountdown
              startTime={contest.startTime}
              endTime={contest.endTime}
              now={now}
              size="block"
              className="justify-center md:items-end"
            />
          </li>
        ))}
      </ul>
    );
  };

  return (
    <HighlightSection
      title="Cuộc thi"
      isSample={isContestMock}
      more={{ to: '/contests', label: 'Tất cả cuộc thi' }}
    >
      {renderContests()}
    </HighlightSection>
  );
}

function ProblemHighlights() {
  const { isDevMockSession } = useAuth();
  const loader = useCallback(() => fetchRecentProblems(isDevMockSession), [isDevMockSession]);
  const { data, loading, error, reload } = useRemoteData(loader, 'Không thể tải bài toán.');

  const renderProblems = () => {
    if (loading) {
      return <LoadingState variant="skeleton" rows={5} label="Đang tải bài toán..." />;
    }
    if (error) {
      return (
        <ErrorState
          title="Không tải được bài toán"
          message={error}
          onRetry={() => void reload()}
        />
      );
    }
    if (!data || data.length === 0) {
      return (
        <EmptyState
          title="Chưa có bài toán nào được xuất bản"
          description="Bài mới sẽ xuất hiện ở đây sau khi được duyệt."
        />
      );
    }
    return (
      <ul className="ed-ledger">
        {data.map((problem) => (
          <li key={problem.id} className="ed-row ed-row-tight">
            <h3 className="text-xl">
              <Link to={`/practice/solve/${problem.id}`} className="ed-link">
                {problem.title}
              </Link>
            </h3>
            <p className="ed-label md:text-right">
              {DIFFICULTY_LABELS[problem.difficulty]} / ELO {problem.eloDifficulty} /{' '}
              {formatDateTime(problem.createdAt)}
            </p>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <HighlightSection
      title="Bài toán mới"
      isSample={isDevMockSession}
      more={{ to: '/practice', label: 'Tất cả bài toán' }}
    >
      {renderProblems()}
    </HighlightSection>
  );
}
