import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Code2,
  Cpu,
  KeyRound,
  LogIn,
  ShieldCheck,
  Swords,
  Trophy,
  User as UserIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/core/auth';
import type { ProblemDifficulty, ProblemSummary } from '@/core/types/api';
import {
  getLanguageConfig,
  listActiveDrafts,
} from '@/features/practice/languageTemplates';
import {
  listProblems,
  readBookmarkedProblemIds,
} from '@/features/practice/practiceApi';
import { MagazineLayout } from '@/shared/layouts';
import { Badge, Button, MascotSlot, RollingNumber } from '@/shared/ui';

interface ArenaModeItem {
  tag: string;
  statusLabel: 'Đang mở' | 'Đang hoàn thiện';
  statusTone: 'success' | 'neutral';
  tone: 'success' | 'brand' | 'info' | 'purple';
  title: string;
  description: string;
  to: string;
  ctaLabel: string;
  secondaryTo?: string;
  secondaryLabel?: string;
  icon: typeof Code2;
}

const ARENA_MODES: ArenaModeItem[] = [
  {
    tag: 'PRACTICE',
    statusLabel: 'Đang mở',
    statusTone: 'success',
    tone: 'success',
    title: 'Luyện tập (Practice Dojo)',
    description:
      'Kho bài thuật toán kèm trình soạn thảo Monaco và chấm tự động qua sandbox go-judge.',
    to: '/practice',
    ctaLabel: 'Vào Dojo',
    icon: Code2,
  },
  {
    tag: '1VS1 RANKED',
    statusLabel: 'Đang hoàn thiện',
    statusTone: 'neutral',
    tone: 'brand',
    title: 'Đấu trường Solo Ranked 1vs1',
    description:
      'Ghép cặp theo ELO, chọn bài thích ứng và cập nhật điểm xếp hạng trực tiếp.',
    to: '/matches/1',
    ctaLabel: 'Xem khung chờ',
    icon: Swords,
  },
  {
    tag: 'PRIVATE ROOM',
    statusLabel: 'Đang hoàn thiện',
    statusTone: 'neutral',
    tone: 'info',
    title: 'Phòng riêng (Private Room)',
    description:
      'Tạo phòng đấu 1vs1 bằng mã phòng 6 ký tự (mặc định Unranked) để thi đấu cùng bạn bè.',
    to: '/rooms',
    ctaLabel: 'Xem khung chờ',
    icon: KeyRound,
  },
  {
    tag: 'CONTEST & ELO',
    statusLabel: 'Đang hoàn thiện',
    statusTone: 'neutral',
    tone: 'purple',
    title: 'Contest & Leaderboard',
    description:
      'Tham gia kỳ thi theo khung giờ và theo dõi bảng xếp hạng tổng theo thời gian thực.',
    to: '/contests',
    ctaLabel: 'Contests',
    secondaryTo: '/leaderboard',
    secondaryLabel: 'Leaderboard',
    icon: Trophy,
  },
];

const DIFFICULTY_TONE: Record<ProblemDifficulty, 'success' | 'warning' | 'danger'> = {
  EASY: 'success',
  MEDIUM: 'warning',
  HARD: 'danger',
};

/**
 * Authenticated Arena cockpit powered by full-width 4-breakpoint `MagazineLayout`.
 * Eliminates duplicate topbar navigation, prioritizes in-progress local drafts,
 * and separates live Practice mode from preview stubs.
 */
export function ArenaDashboardPage() {
  const { user, status } = useAuth();
  const [bookmarks] = useState<number[]>(() => readBookmarkedProblemIds());
  const [recentProblems, setRecentProblems] = useState<ProblemSummary[]>([]);
  const activeDrafts = useMemo(() => listActiveDrafts(), []);
  const primaryDraft = activeDrafts[0] ?? null;

  useEffect(() => {
    if (status !== 'authenticated') {
      setRecentProblems([]);
      return;
    }

    let active = true;
    void listProblems({ page: 0, size: 4, sort: 'id,asc' })
      .then((res) => {
        if (!active) return;
        setRecentProblems(Array.isArray(res?.content) ? res.content.slice(0, 4) : []);
      })
      .catch(() => {
        if (active) {
          setRecentProblems([]);
        }
      });

    return () => {
      active = false;
    };
  }, [status]);

  const leftRail = (
    <>
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Phiên đấu thủ
          </h2>
          {status === 'authenticated' && user ? (
            <Badge tone="brand">{user.rankTitle}</Badge>
          ) : (
            <Badge tone="neutral">Khách</Badge>
          )}
        </div>

        {status === 'authenticated' && user ? (
          <div className="flex flex-col gap-3 rounded-md border border-border-subtle bg-subtle/60 p-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink-primary">
                {user.displayName}
              </p>
              <p className="truncate font-mono text-xs text-ink-muted">@{user.username}</p>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs text-ink-muted">Chỉ số ELO</span>
              <RollingNumber
                value={user.eloRating}
                size="md"
                ariaLabel={`ELO ${user.eloRating}`}
              />
            </div>
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link to="/profile">
                <UserIcon className="size-3.5" aria-hidden="true" />
                Mở hồ sơ cá nhân
              </Link>
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-md border border-border-subtle bg-subtle/60 p-3">
            <p className="text-xs leading-relaxed text-ink-secondary">
              Đăng nhập để lưu tiến độ luyện tập, xem lịch sử nộp bài và ghép trận ELO.
            </p>
            <div className="flex flex-col gap-2">
              <Button asChild variant="secondary" size="sm">
                <Link to="/login">
                  <LogIn className="size-3.5" aria-hidden="true" />
                  Đăng nhập
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link to="/register">Bắt đầu ngay</Link>
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2.5 border-t border-border-subtle pt-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="truncate text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Bookmarks
          </h2>
          <Link
            to="/practice/bookmarks"
            className="shrink-0 whitespace-nowrap text-xs font-medium text-brand hover:underline"
          >
            Xem tất cả
          </Link>
        </div>

        {bookmarks.length > 0 ? (
          <ul className="flex flex-col gap-1.5">
            {bookmarks.slice(0, 4).map((problemId) => (
              <li key={problemId}>
                <Link
                  to={`/practice/solve/${problemId}`}
                  className="flex items-center justify-between rounded-md border border-border-subtle bg-subtle/50 px-2.5 py-2 text-xs font-medium text-ink-primary transition-colors hover:border-brand/50 hover:bg-elevated"
                >
                  <span className="font-mono ca-tabular">Bài toán #{problemId}</span>
                  <ArrowRight className="size-3.5 text-ink-muted" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs leading-relaxed text-ink-muted">
            Chưa có bài đánh dấu. Mở Practice Dojo để ghim bài toán cần ôn lại.
          </p>
        )}
      </div>
    </>
  );

  const featuredSlot = (
    <div className="flex h-full flex-col justify-between gap-6">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {primaryDraft ? (
            <>
              <Badge tone="warning" mono>
                ĐANG VIẾT DỞ
              </Badge>
              <Badge tone="neutral" mono>
                {getLanguageConfig(primaryDraft.language).label}
              </Badge>
            </>
          ) : (
            <Badge tone="success" mono>
              PRACTICE DOJO · SẴN SÀNG
            </Badge>
          )}
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex flex-col gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl text-balance">
              {primaryDraft
                ? `Quay lại bài toán #${primaryDraft.problemId}`
                : `Chào ${user?.displayName ?? 'Đấu thủ'}, sẵn sàng giải bài?`}
            </h1>
            <p className="max-w-prose text-sm leading-relaxed text-ink-secondary">
              {primaryDraft
                ? 'Phát hiện bản nháp mã nguồn đang lưu cục bộ trên trình duyệt. Mở lại trình soạn thảo để hoàn thiện và nộp bài.'
                : 'Chọn một thử thách từ Practice Dojo để bắt đầu viết code và kiểm tra kết quả trực tiếp.'}
            </p>
          </div>
          <div className="shrink-0">
            <MascotSlot mood={primaryDraft ? 'waiting' : 'idle'} size="lg" />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-border-subtle pt-4">
        {primaryDraft ? (
          <>
            <Button asChild variant="tactile" size="md">
              <Link to={`/practice/solve/${primaryDraft.problemId}`}>
                <Code2 aria-hidden="true" />
                {`Tiếp tục giải #${primaryDraft.problemId}`}
              </Link>
            </Button>
            <Button asChild variant="outline" size="md">
              <Link to="/practice">Kho bài luyện tập</Link>
            </Button>
          </>
        ) : (
          <>
            <Button asChild variant="tactile" size="md">
              <Link to="/practice">
                <Code2 aria-hidden="true" />
                Luyện tập ngay
              </Link>
            </Button>
            <Button asChild variant="outline" size="md">
              <Link to="/practice/bookmarks">Bookmarks ({bookmarks.length})</Link>
            </Button>
          </>
        )}
      </div>
    </div>
  );

  const gridSlot = (
    <section
      aria-label="Các chế độ CodeArena"
      className="grid h-full grid-cols-1 gap-3 sm:grid-cols-2"
    >
      {ARENA_MODES.map((mode) => {
        const Icon = mode.icon;
        const isLive = mode.statusLabel === 'Đang mở';
        return (
          <article
            key={mode.title}
            className={
              isLive
                ? 'min-w-0 flex flex-col justify-between gap-3 rounded-md border border-brand/40 bg-subtle/70 p-3.5 transition-colors hover:border-brand'
                : 'min-w-0 flex flex-col justify-between gap-3 rounded-md border border-border-subtle bg-subtle/35 p-3.5 transition-colors hover:border-border-muted'
            }
          >
            <div className="min-w-0 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <Badge tone={mode.statusTone}>{mode.statusLabel}</Badge>
                <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-sm border border-border-subtle bg-elevated text-ink-secondary">
                  <Icon className="size-3.5" aria-hidden="true" />
                </span>
              </div>
              <h2 className="text-sm font-semibold text-ink-primary">{mode.title}</h2>
              <p className="text-xs leading-relaxed text-ink-muted">{mode.description}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                asChild
                variant={isLive ? 'primary' : 'outline'}
                size="sm"
                className="max-w-full"
              >
                <Link to={mode.to}>
                  <span className="truncate">{mode.ctaLabel}</span>
                  <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
                </Link>
              </Button>
              {mode.secondaryTo && mode.secondaryLabel ? (
                <Button asChild variant="ghost" size="sm">
                  <Link to={mode.secondaryTo}>{mode.secondaryLabel}</Link>
                </Button>
              ) : null}
            </div>
          </article>
        );
      })}
    </section>
  );

  const rightRail = (
    <>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          {recentProblems.length > 0 ? 'Đề bài gợi ý' : 'Quy trình chấm bài'}
        </h2>
        <Link to="/practice" className="text-xs font-medium text-brand hover:underline">
          Practice
        </Link>
      </div>

      {recentProblems.length > 0 ? (
        <ul className="flex flex-col gap-2.5">
          {recentProblems.map((problem) => (
            <li key={problem.id}>
              <Link
                to={`/practice/solve/${problem.id}`}
                className="flex flex-col gap-1.5 rounded-md border border-border-subtle bg-subtle/50 p-3 transition-colors hover:border-brand/50 hover:bg-elevated"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs ca-tabular text-ink-muted">
                    #{problem.id}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Badge tone={DIFFICULTY_TONE[problem.difficulty]}>
                      {problem.difficulty}
                    </Badge>
                    <span className="font-mono text-xs font-semibold ca-tabular text-ink-secondary">
                      {problem.eloDifficulty}
                    </span>
                  </div>
                </div>
                <span className="truncate text-sm font-semibold text-ink-primary">
                  {problem.title}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="flex flex-col gap-2.5 text-xs">
          <li className="flex items-start gap-2.5 rounded-md border border-border-subtle bg-subtle/50 p-3">
            <Cpu className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
            <div>
              <p className="font-semibold text-ink-primary">Monaco Editor ngoại tuyến</p>
              <p className="mt-0.5 leading-relaxed text-ink-muted">
                Tự động lưu nháp mã nguồn theo từng bài và ngôn ngữ trong trình duyệt.
              </p>
            </div>
          </li>
          <li className="flex items-start gap-2.5 rounded-md border border-border-subtle bg-subtle/50 p-3">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
            <div>
              <p className="font-semibold text-ink-primary">Verdict realtime &amp; Lịch sử</p>
              <p className="mt-0.5 leading-relaxed text-ink-muted">
                Cập nhật trạng thái chấm trực tiếp và lưu toàn bộ lịch sử bài nộp.
              </p>
            </div>
          </li>
          <li className="flex items-start gap-2.5 rounded-md border border-border-subtle bg-subtle/50 p-3">
            <Trophy className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            <div>
              <p className="font-semibold text-ink-primary">Minh bạch chỉ số ELO</p>
              <p className="mt-0.5 leading-relaxed text-ink-muted">
                Theo dõi biến động ELO, tỷ lệ thắng/thua/hòa và đối thủ tại trang Hồ sơ.
              </p>
            </div>
          </li>
        </ul>
      )}
    </>
  );

  const footerSlot = (
    <>
      <span>CodeArena · Competitive Coding Platform</span>
      <div className="flex flex-wrap items-center gap-4">
        <Link to="/hero" className="hover:text-ink-primary hover:underline">
          Trang giới thiệu
        </Link>
        <Link to="/practice" className="hover:text-ink-primary hover:underline">
          Practice Dojo
        </Link>
        <Link to="/profile" className="hover:text-ink-primary hover:underline">
          Hồ sơ ELO
        </Link>
        <Link to="/leaderboard" className="hover:text-ink-primary hover:underline">
          Bảng xếp hạng
        </Link>
      </div>
    </>
  );

  return (
    <MagazineLayout
      leftRail={leftRail}
      featuredSlot={featuredSlot}
      gridSlot={gridSlot}
      rightRail={rightRail}
      footerSlot={footerSlot}
    />
  );
}
