import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Code2,
  Cpu,
  KeyRound,
  LogIn,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  User as UserIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/core/auth';
import type { ProblemDifficulty, ProblemSummary } from '@/core/types/api';
import {
  listProblems,
  readBookmarkedProblemIds,
} from '@/features/practice/practiceApi';
import { MagazineLayout } from '@/shared/layouts';
import { Badge, Button, MascotSlot, RollingNumber } from '@/shared/ui';

interface ArenaModeItem {
  tag: string;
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
    tag: 'U003 · SANDBOX',
    tone: 'success',
    title: 'Luyện tập (Practice Dojo)',
    description:
      'Soạn thảo code trên Monaco Editor và chấm tự động qua Docker go-judge.',
    to: '/practice',
    ctaLabel: 'Vào Practice Dojo',
    icon: Code2,
  },
  {
    tag: 'U001 · ELO RANKED',
    tone: 'brand',
    title: 'Đấu trường Solo Ranked 1vs1',
    description:
      'Ghép cặp theo ELO (±100, nới +50/15s), chọn bài thích ứng và cập nhật điểm minh bạch.',
    to: '/matches/1',
    ctaLabel: 'Vào đấu trường 1vs1',
    icon: Swords,
  },
  {
    tag: 'U002 · CR-01',
    tone: 'info',
    title: 'Phòng riêng (Private Room)',
    description:
      'Tạo phòng đấu 1vs1 với Room Code 6 ký tự, mặc định Unranked để thách đấu bạn bè.',
    to: '/rooms',
    ctaLabel: 'Mở phòng riêng',
    icon: KeyRound,
  },
  {
    tag: 'FR-12 · FR-13',
    tone: 'purple',
    title: 'Contest & Leaderboard',
    description:
      'Tổ chức kỳ thi theo khung giờ và theo dõi bảng xếp hạng tổng/contest theo thời gian thực.',
    to: '/contests',
    ctaLabel: 'Xem Contest',
    secondaryTo: '/leaderboard',
    secondaryLabel: 'Leaderboard',
    icon: Trophy,
  },
];

const QUICK_NAV_LINKS = [
  { label: 'Practice Dojo', to: '/practice', icon: Code2 },
  { label: 'Solo Ranked 1v1', to: '/matches/1', icon: Swords },
  { label: 'Phòng riêng', to: '/rooms', icon: KeyRound },
  { label: 'Contests', to: '/contests', icon: Trophy },
  { label: 'Leaderboard', to: '/leaderboard', icon: Sparkles },
  { label: 'Bookmarks', to: '/practice/bookmarks', icon: Bookmark },
  { label: 'Trang giới thiệu', to: '/hero', icon: Sparkles },
] as const;

const DIFFICULTY_TONE: Record<ProblemDifficulty, 'success' | 'warning' | 'danger'> = {
  EASY: 'success',
  MEDIUM: 'warning',
  HARD: 'danger',
};

/**
 * Public Arena landing dashboard powered by full-width 4-breakpoint `MagazineLayout`.
 * Preserves 1-click NFR-08 navigation without fixed max-width side margins.
 */
export function ArenaDashboardPage() {
  const { user, status } = useAuth();
  const [bookmarks] = useState<number[]>(() => readBookmarkedProblemIds());
  const [recentProblems, setRecentProblems] = useState<ProblemSummary[]>([]);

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

  const navSlot = (
    <>
      <div className="hidden text-xs font-semibold uppercase tracking-wider text-ink-muted @min-[1024px]/ca-magazine:block">
        Điều hướng nhanh
      </div>
      <div className="flex flex-wrap items-center gap-1.5 @min-[1024px]/ca-magazine:flex-col @min-[1024px]/ca-magazine:items-stretch">
        {QUICK_NAV_LINKS.map((item) => {
          const Icon = item.icon;
          return (
            <Button
              key={item.to}
              asChild
              variant="ghost"
              size="sm"
              className="justify-start gap-2 text-ink-secondary hover:text-ink-primary"
            >
              <Link to={item.to}>
                <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </Link>
            </Button>
          );
        })}
      </div>
    </>
  );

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
                <Link to="/register">Đăng ký tài khoản</Link>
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
          <Badge tone="brand" mono>
            NFR-08 · 1-CLICK
          </Badge>
          <Badge tone="neutral" mono>
            go-judge Sandbox
          </Badge>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex flex-col gap-2">
            <h1 className="text-3xl font-bold tracking-tight text-ink-primary sm:text-4xl text-balance">
              CodeArena
            </h1>
            <p className="text-sm font-medium text-ink-secondary">
              Competitive Online Judge Platform · Nhóm 10 (NMCNPM_3)
            </p>
            <p className="max-w-prose text-sm leading-relaxed text-ink-muted">
              Sẵn sàng bước vào đấu trường lập trình thời gian thực: soạn thảo code với Monaco cục bộ, chấm tự động qua Docker go-judge và theo dõi ELO minh bạch.
            </p>
          </div>
          <div className="shrink-0">
            <MascotSlot mood="idle" size="lg" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button asChild variant="tactile" size="md">
            <Link to="/practice">
              <Code2 aria-hidden="true" />
              Luyện tập ngay
            </Link>
          </Button>
          <Button asChild variant="outline" size="md">
            <Link to="/rooms">
              <KeyRound aria-hidden="true" />
              Phòng riêng
            </Link>
          </Button>
          <Button asChild variant="ghost" size="md">
            <Link to="/matches/1">
              <Swords aria-hidden="true" />
              Đấu 1vs1
            </Link>
          </Button>
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-3 border-t border-border-subtle pt-4 sm:grid-cols-3">
        <div className="rounded-md border border-border-subtle bg-subtle/50 px-3 py-2.5">
          <dt className="text-xs text-ink-muted">Ngôn ngữ chấm</dt>
          <dd className="mt-1 font-mono text-xs font-semibold text-ink-primary">
            C++17 · Java 17 · Python 3
          </dd>
        </div>
        <div className="rounded-md border border-border-subtle bg-subtle/50 px-3 py-2.5">
          <dt className="text-xs text-ink-muted">Giới hạn mã nguồn</dt>
          <dd className="mt-1 font-mono text-xs font-semibold ca-tabular text-ink-primary">
            65,536 bytes UTF-8
          </dd>
        </div>
        <div className="rounded-md border border-border-subtle bg-subtle/50 px-3 py-2.5">
          <dt className="text-xs text-ink-muted">Ghép trận Ranked</dt>
          <dd className="mt-1 font-mono text-xs font-semibold ca-tabular text-ink-primary">
            ELO ±100 · +50/15s
          </dd>
        </div>
      </dl>
    </div>
  );

  const gridSlot = (
    <section
      aria-label="Các chế độ CodeArena"
      className="grid h-full grid-cols-1 gap-3 sm:grid-cols-2"
    >
      {ARENA_MODES.map((mode) => {
        const Icon = mode.icon;
        return (
          <article
            key={mode.title}
            className="flex flex-col justify-between gap-3 rounded-md border border-border-subtle bg-subtle/50 p-3.5 transition-colors hover:border-border-strong"
          >
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <Badge tone={mode.tone} mono className="min-w-0 truncate">
                  {mode.tag}
                </Badge>
                <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-sm border border-border-subtle bg-elevated text-ink-secondary">
                  <Icon className="size-3.5" aria-hidden="true" />
                </span>
              </div>
              <h2 className="text-sm font-semibold text-ink-primary">{mode.title}</h2>
              <p className="text-xs leading-relaxed text-ink-muted">{mode.description}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button asChild variant="secondary" size="sm">
                <Link to={mode.to}>
                  <span>{mode.ctaLabel}</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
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
                Đóng gói cục bộ không phụ thuộc CDN, tự động lưu nháp theo từng bài và ngôn ngữ.
              </p>
            </div>
          </li>
          <li className="flex items-start gap-2.5 rounded-md border border-border-subtle bg-subtle/50 p-3">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
            <div>
              <p className="font-semibold text-ink-primary">Verdict realtime &amp; Lịch sử</p>
              <p className="mt-0.5 leading-relaxed text-ink-muted">
                Nhận trạng thái QUEUED → RUNNING → COMPLETED qua STOMP kết hợp fallback polling.
              </p>
            </div>
          </li>
          <li className="flex items-start gap-2.5 rounded-md border border-border-subtle bg-subtle/50 p-3">
            <Trophy className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            <div>
              <p className="font-semibold text-ink-primary">Minh bạch chỉ số ELO</p>
              <p className="mt-0.5 leading-relaxed text-ink-muted">
                Theo dõi lịch sử biến động ELO, tỷ lệ thắng/thua/hòa và đối thủ ở trang Profile.
              </p>
            </div>
          </li>
        </ul>
      )}
    </>
  );

  const footerSlot = (
    <>
      <span>CodeArena · Competitive Online Judge · Nhóm 10 (NMCNPM_3)</span>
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
      navSlot={navSlot}
      leftRail={leftRail}
      featuredSlot={featuredSlot}
      gridSlot={gridSlot}
      rightRail={rightRail}
      footerSlot={footerSlot}
    />
  );
}
