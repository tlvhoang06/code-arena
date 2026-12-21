import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import type { ContestDetail, ContestStatus } from '@/core/types/api';
import { PageHeader } from '@/shared/layouts';
import {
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
  toast,
} from '@/shared/ui';
import { ContestCountdown } from './ContestCountdown';
import {
  fetchContest,
  getErrorMessage,
  isContestMock,
  registerContest,
} from './contestApi';
import { useNow, useRemoteData } from './contestHooks';
import { PHASE_META, formatDateTime, formatDuration, getContestPhase } from './contestTime';

/** What the user can do right now, in one sentence. */
function getGuidance(phase: ContestStatus, isRegistered: boolean): string {
  if (phase === 'CLOSED') {
    return 'Kỳ thi đã kết thúc. Bạn vẫn xem được đề nhưng không nộp bài được.';
  }
  if (phase === 'UPCOMING') {
    return isRegistered
      ? 'Bạn đã sẵn sàng. Đề sẽ tự mở khi đồng hồ về 0.'
      : 'Đăng ký trước để xem đề ngay khi kỳ thi mở.';
  }
  return isRegistered
    ? 'Kỳ thi đang diễn ra. Chọn một bài bên dưới để bắt đầu.'
    : 'Kỳ thi đang diễn ra. Đăng ký để xem đề và nộp bài.';
}

/** Contest overview (`/contests/:contestId`): timer, registration and problem list. */
export function ContestDetailPage() {
  const { contestId } = useParams<{ contestId: string }>();
  const now = useNow();
  const [registering, setRegistering] = useState(false);

  const loader = useCallback(() => fetchContest(Number(contestId)), [contestId]);
  const { data: contest, loading, error, reload } = useRemoteData(
    loader,
    'Không thể tải kỳ thi.'
  );

  const phase = contest ? getContestPhase(contest, now) : null;
  // The problem list depends on the phase, so fetch again when the clock crosses one.
  const stalePhase = contest && phase !== contest.status ? phase : null;
  useEffect(() => {
    if (stalePhase) {
      void reload(true);
    }
  }, [stalePhase, reload]);

  if (loading) {
    return (
      <div>
        <LoadingState variant="skeleton" rows={5} label="Đang tải kỳ thi..." />
      </div>
    );
  }
  if (error || !contest || !phase) {
    return (
      <div className="flex flex-col items-center gap-4">
        <ErrorState
          title="Không tải được kỳ thi"
          message={error ?? 'Không có dữ liệu.'}
          onRetry={() => void reload()}
        />
        <Button asChild variant="outline" size="sm">
          <Link to="/contests">Về danh sách kỳ thi</Link>
        </Button>
      </div>
    );
  }

  const handleRegister = async () => {
    setRegistering(true);
    try {
      await registerContest(contest.id);
      toast.success(`Đã đăng ký "${contest.title}".`);
    } catch (registerError) {
      toast.error(getErrorMessage(registerError, 'Không thể đăng ký kỳ thi.'));
    } finally {
      await reload(true);
      setRegistering(false);
    }
  };

  const facts = [
    { label: 'Bắt đầu', value: formatDateTime(contest.startTime) },
    { label: 'Kết thúc', value: formatDateTime(contest.endTime) },
    { label: 'Thời lượng', value: formatDuration(contest) },
    { label: 'Người đăng ký', value: String(contest.participantCount) },
  ];

  return (
    <div className="flex flex-col gap-20 py-8">
      <div className="ed-hero">
        <div className="ed-bare">
          <PageHeader
            title={contest.title}
            description={contest.description}
            breadcrumbs={[{ label: 'Contests', to: '/contests' }, { label: contest.title }]}
          />
        </div>

        <div className="ed-side flex flex-col items-start gap-6">
          <p className="ed-label ed-label-accent">{PHASE_META[phase].label}</p>
          <ContestCountdown
            startTime={contest.startTime}
            endTime={contest.endTime}
            now={now}
            size="hero"
          />
          {contest.isRegistered ? (
            <p className="ed-label ed-label-accent inline-flex items-center gap-2">
              <CheckCircle2 className="size-4" aria-hidden="true" />
              Đã đăng ký
            </p>
          ) : null}
          <p role="status" className="ed-lede">
            {getGuidance(phase, contest.isRegistered)}
          </p>
          {!contest.isRegistered && phase !== 'CLOSED' ? (
            <Button
              type="button"
              variant="primary"
              size="lg"
              isLoading={registering}
              onClick={() => void handleRegister()}
            >
              Đăng ký tham gia
            </Button>
          ) : null}
          <dl className="ed-facts w-full">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt className="ed-label">{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
          {isContestMock ? <p className="ed-label ed-label-warn">Dữ liệu mẫu</p> : null}
        </div>
      </div>

      <ProblemList contest={contest} phase={phase} onReload={() => void reload(true)} />
    </div>
  );
}

function ProblemList({
  contest,
  phase,
  onReload,
}: {
  contest: ContestDetail;
  phase: ContestStatus;
  onReload: () => void;
}) {
  const problems = [...contest.problems].sort((a, b) => a.orderIndex - b.orderIndex);
  const totalPoints = problems.reduce((sum, problem) => sum + problem.maxPoints, 0);

  return (
    <section className="ed-split" aria-labelledby="contest-problems-heading">
      <div className="flex flex-col gap-2">
        <h2 id="contest-problems-heading" className="ed-label">
          Danh sách bài thi
        </h2>
        {problems.length > 0 ? (
          <p className="ed-lede">
            {problems.length} bài, tổng {totalPoints} điểm
          </p>
        ) : null}
      </div>

      {problems.length === 0 ? (
        <EmptyState
          title="Đề đang được khoá"
          description={
            phase === 'UPCOMING'
              ? 'Đề bài sẽ mở khi kỳ thi bắt đầu.'
              : phase === 'ACTIVE' && !contest.isRegistered
                ? 'Đăng ký tham gia để xem đề và nộp bài.'
                : 'Chưa nhận được danh sách bài thi. Hãy thử tải lại.'
          }
          action={
            <Button type="button" variant="outline" size="sm" onClick={onReload}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Tải lại
            </Button>
          }
        />
      ) : (
        <div className="ed-table min-w-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Bài</TableHead>
                <TableHead>Tên bài</TableHead>
                <TableHead className="text-right">Điểm</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {problems.map((problem) => (
                <TableRow key={problem.problemId}>
                  <TableCell className="ed-digits ed-digits-block">{problem.label}</TableCell>
                  <TableCell className="text-xl">{problem.title}</TableCell>
                  <TableCell className="ed-digits text-right">{problem.maxPoints}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      asChild
                      variant={phase === 'ACTIVE' ? 'primary' : 'outline'}
                      size="sm"
                    >
                      <Link to={`/contests/${contest.id}/problems/${problem.problemId}`}>
                        {phase === 'ACTIVE' ? 'Làm bài' : 'Xem bài'}
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}
