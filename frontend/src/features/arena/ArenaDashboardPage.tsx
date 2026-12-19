import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  ChevronDown,
  Code2,
  Flame,
  KeyRound,
  LogIn,
  Search,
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
  writeBookmarkedProblemIds,
} from '@/features/practice/practiceApi';
import { RankBadge } from '@/features/profile/RankBadge';
import { MagazineLayout } from '@/shared/layouts';
import { cn } from '@/shared/lib/cn';
import {
  Badge,
  Button,
  DataRow,
  Input,
  LoadingState,
  MascotSlot,
  ModeCard,
  RollingNumber,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui';

interface ArenaModeItem {
  eyebrow: string;
  status: 'available' | 'coming_soon';
  statusLabel: 'Đang mở' | 'Đang hoàn thiện';
  title: string;
  mobileActionLabel: string;
  description: string;
  infoText: string;
  to: string;
  ctaLabel: string;
  secondaryTo?: string;
  secondaryLabel?: string;
  icon: typeof Code2;
}

const ARENA_MODES: ArenaModeItem[] = [
  {
    eyebrow: '01 / PRACTICE',
    status: 'available',
    statusLabel: 'Đang mở',
    title: 'Practice Dojo',
    mobileActionLabel: 'Vào Dojo',
    description: 'Kho bài thuật toán kèm Monaco Editor và chấm go-judge.',
    infoText:
      'Chế độ đã sẵn sàng: mở bài tập, tự động lưu nháp mã nguồn cục bộ và nộp bài chấm sandbox realtime.',
    to: '/practice',
    ctaLabel: 'Vào Dojo',
    icon: Code2,
  },
  {
    eyebrow: '02 / 1VS1',
    status: 'coming_soon',
    statusLabel: 'Đang hoàn thiện',
    title: 'Solo Ranked 1vs1',
    mobileActionLabel: 'Xem trước',
    description: 'Ghép cặp theo ELO và cập nhật điểm xếp hạng trực tiếp.',
    infoText:
      'Đang hoàn thiện luồng ghép trận thời gian thực. Bấm để xem khung chờ tương tác Preview.',
    to: '/matches/1',
    ctaLabel: 'Xem trước',
    icon: Swords,
  },
  {
    eyebrow: '03 / ROOM',
    status: 'coming_soon',
    statusLabel: 'Đang hoàn thiện',
    title: 'Private Room',
    mobileActionLabel: 'Xem trước',
    description: 'Tạo phòng đấu 1vs1 bằng mã phòng 6 ký tự cùng bạn bè.',
    infoText:
      'Đang hoàn thiện phòng đấu riêng 6 ký tự (mặc định Unranked). Bấm để xem khung chờ Preview.',
    to: '/rooms',
    ctaLabel: 'Xem trước',
    icon: KeyRound,
  },
  {
    eyebrow: '04 / EVENT',
    status: 'coming_soon',
    statusLabel: 'Đang hoàn thiện',
    title: 'Contests & Rankings',
    mobileActionLabel: 'Xem trước',
    description: 'Kỳ thi theo khung giờ và bảng xếp hạng tổng thời gian thực.',
    infoText:
      'Khu vực Contest và Bảng xếp hạng mùa giải đang kết nối dữ liệu backend.',
    to: '/contests',
    ctaLabel: 'Xem trước',
    icon: Trophy,
  },
];

const DIFFICULTY_TONE: Record<ProblemDifficulty, 'easy' | 'medium' | 'hard'> = {
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard',
};

const DIFFICULTY_FILTERS: Array<{ value: 'ALL' | ProblemDifficulty; label: string }> = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'EASY', label: 'Easy' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HARD', label: 'Hard' },
];

function getInitials(displayName: string, username: string): string {
  const source = displayName.trim() || username.trim() || '?';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function getPrimaryTag(tags: string): string {
  const first = tags
    .split(',')
    .map((item) => item.trim())
    .find(Boolean);
  return first ?? 'Thuật toán';
}

/**
 * Authenticated Arena cockpit built on the 3-breakpoint fluid `MagazineLayout` grid.
 * Uses 100% real user/problem/draft/bookmark data and honest preview states.
 */
export function ArenaDashboardPage() {
  const { user, status } = useAuth();
  const [bookmarks, setBookmarks] = useState<number[]>(() => readBookmarkedProblemIds());
  const [problems, setProblems] = useState<ProblemSummary[]>([]);
  const [problemsLoading, setProblemsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<'ALL' | ProblemDifficulty>('ALL');
  const [mobileBookmarksOpen, setMobileBookmarksOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const activeDrafts = useMemo(() => listActiveDrafts(), []);
  const primaryDraft = activeDrafts[0] ?? null;

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.avatarUrl]);

  useEffect(() => {
    if (status !== 'authenticated') {
      setProblems([]);
      setProblemsLoading(false);
      return;
    }

    let active = true;
    setProblemsLoading(true);
    void listProblems({ page: 0, size: 8, sort: 'id,asc' })
      .then((res) => {
        if (!active) return;
        setProblems(Array.isArray(res?.content) ? res.content : []);
      })
      .catch(() => {
        if (active) {
          setProblems([]);
        }
      })
      .finally(() => {
        if (active) {
          setProblemsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [status]);

  const bookmarkSet = useMemo(() => new Set(bookmarks), [bookmarks]);

  const toggleBookmark = useCallback((problemId: number) => {
    setBookmarks((prev) => {
      const next = prev.includes(problemId)
        ? prev.filter((id) => id !== problemId)
        : [...prev, problemId];
      writeBookmarkedProblemIds(next);
      return next;
    });
  }, []);

  const problemById = useMemo(
    () => new Map(problems.map((problem) => [problem.id, problem])),
    [problems]
  );

  const recommendedProblems = useMemo(() => {
    const targetElo = user?.eloRating ?? 1200;
    return [...problems]
      .sort(
        (a, b) =>
          Math.abs(a.eloDifficulty - targetElo) - Math.abs(b.eloDifficulty - targetElo) ||
          a.id - b.id
      )
      .slice(0, 4);
  }, [problems, user?.eloRating]);

  const filteredProblems = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return problems
      .filter((problem) => {
        if (difficultyFilter !== 'ALL' && problem.difficulty !== difficultyFilter) {
          return false;
        }
        if (!normalizedQuery) {
          return true;
        }
        return (
          problem.title.toLowerCase().includes(normalizedQuery) ||
          problem.tags.toLowerCase().includes(normalizedQuery) ||
          String(problem.id).includes(normalizedQuery)
        );
      })
      .slice(0, 5);
  }, [difficultyFilter, problems, searchQuery]);

  const profileSlot = (
    <div className="flex flex-col gap-3 rounded-lg border border-border-subtle bg-surface p-4 text-ink-primary">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Phiên đấu thủ
        </h2>
        {status === 'authenticated' && user ? (
          <RankBadge rankTitle={user.rankTitle} />
        ) : (
          <Badge tone="neutral">Khách</Badge>
        )}
      </div>

      {status === 'authenticated' && user ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            {user.avatarUrl && user.avatarUrl.trim().length > 0 && !avatarFailed ? (
              <img
                src={user.avatarUrl}
                alt={user.displayName}
                width={36}
                height={36}
                decoding="async"
                onError={() => setAvatarFailed(true)}
                className="size-9 shrink-0 rounded-md border border-border-muted object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-md border border-border-muted bg-elevated text-xs font-bold text-ink-primary"
              >
                {getInitials(user.displayName, user.username)}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink-primary">
                {user.displayName}
              </p>
              <p className="truncate font-mono text-xs text-ink-muted">@{user.username}</p>
            </div>
          </div>

          <div className="flex flex-col gap-1 border-t border-border-subtle pt-2.5">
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
        <div className="flex flex-col gap-3">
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
  );

  const bookmarksSlot = (
    <div className="flex flex-col rounded-lg border border-border-subtle bg-surface p-4 text-ink-primary">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMobileBookmarksOpen((prev) => !prev)}
          aria-expanded={mobileBookmarksOpen}
          aria-controls="dashboard-bookmarks-list"
          className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left lg:pointer-events-none"
        >
          <span className="truncate text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Bookmarks ({bookmarks.length})
          </span>
          <ChevronDown
            className={cn(
              'size-4 shrink-0 text-ink-muted transition-transform duration-150 lg:hidden',
              mobileBookmarksOpen && 'rotate-180'
            )}
            aria-hidden="true"
          />
        </button>
        <Link
          to="/practice/bookmarks"
          className="shrink-0 whitespace-nowrap text-xs font-medium text-ink-secondary hover:text-ink-primary hover:underline"
        >
          Xem tất cả
        </Link>
      </div>

      <div
        id="dashboard-bookmarks-list"
        className={cn(
          'flex-col gap-2 pt-3',
          mobileBookmarksOpen ? 'flex' : 'hidden lg:flex'
        )}
      >
        {bookmarks.length > 0 ? (
          <ul className="flex flex-col">
            {bookmarks.slice(0, 4).map((problemId) => {
              const linked = problemById.get(problemId);
              return (
                <DataRow
                  key={problemId}
                  compact
                  title={linked ? linked.title : `Bài toán #${problemId}`}
                  subtitle={`#${problemId}${linked ? ` · ${linked.eloDifficulty} ELO` : ''}`}
                  to={`/practice/solve/${problemId}`}
                  difficulty={linked?.difficulty}
                  bookmarked={true}
                  onToggleBookmark={() => toggleBookmark(problemId)}
                  bookmarkAriaLabel={`Bỏ ghim bài #${problemId}`}
                />
              );
            })}
          </ul>
        ) : (
          <p className="text-xs leading-relaxed text-ink-muted">
            Chưa có bài đánh dấu. Mở Practice Dojo để ghim bài toán cần ôn lại.
          </p>
        )}
      </div>
    </div>
  );

  const featuredSlot = (
    <div className="flex h-full flex-col justify-between gap-4 rounded-lg border border-border-subtle bg-surface p-4 text-ink-primary sm:p-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-ink-primary sm:text-2xl text-balance">
          {primaryDraft
            ? `Quay lại bài toán #${primaryDraft.problemId}`
            : `Chào ${user?.displayName ?? 'Đấu thủ'}!`}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          {primaryDraft
            ? 'Bản nháp mã nguồn đang lưu cục bộ trên trình duyệt.'
            : 'Sẵn sàng cho lần nộp bài tiếp theo?'}
        </p>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-3 py-3">
        <MascotSlot mood={primaryDraft ? 'waiting' : 'idle'} size="lg" />

        {primaryDraft ? (
          <div className="inline-flex items-center gap-2 rounded-full border border-border-subtle bg-subtle px-3 py-1 text-xs font-medium text-ink-secondary">
            <Badge tone="warning" mono>
              ĐANG VIẾT DỞ
            </Badge>
            <span className="font-mono">{getLanguageConfig(primaryDraft.language).label}</span>
          </div>
        ) : user ? (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-subtle px-3 py-1 text-xs font-medium text-ink-secondary">
            <Flame className="size-3.5 text-ink-muted" aria-hidden="true" />
            <span className="ca-tabular">
              {user.eloRating} ELO · {user.rankTitle}
            </span>
          </div>
        ) : null}
      </div>

      <Link
        to={primaryDraft ? `/practice/solve/${primaryDraft.problemId}` : '/practice'}
        className="group flex items-center justify-between gap-3 rounded-md border border-border-subtle bg-subtle/60 px-3.5 py-2.5 transition-colors hover:border-border-strong hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ca-focus-ring)]"
      >
        <span className="flex min-w-0 items-center gap-3">
          <Code2 className="size-4 shrink-0 text-ink-secondary" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-ink-primary group-hover:underline">
              {primaryDraft
                ? `Tiếp tục giải #${primaryDraft.problemId}`
                : 'Luyện tập ngay'}
            </span>
            <span className="block truncate text-xs text-ink-muted">
              {primaryDraft
                ? `Mở lại trình soạn thảo (${getLanguageConfig(primaryDraft.language).label}) · Nộp bài`
                : 'Practice Dojo · Chọn bài và chấm tự động'}
            </span>
          </span>
        </span>
        <ArrowRight className="size-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </Link>
    </div>
  );

  const gridSlot = (
    <section
      aria-label="Các chế độ CodeArena"
      className="grid h-full grid-cols-2 gap-3 lg:gap-4"
    >
      {ARENA_MODES.map((mode) => {
        const Icon = mode.icon;
        return (
          <ModeCard
            key={mode.title}
            eyebrow={mode.eyebrow}
            status={mode.status}
            statusLabel={mode.statusLabel}
            title={mode.title}
            description={mode.description}
            infoText={mode.infoText}
            to={mode.to}
            ctaLabel={mode.ctaLabel}
            mobileActionLabel={mode.mobileActionLabel}
            icon={<Icon className="size-3.5" aria-hidden="true" />}
            watermark={<Icon className="size-28" strokeWidth={1.25} aria-hidden="true" />}
            secondaryAction={
              mode.secondaryTo && mode.secondaryLabel ? (
                <Button asChild variant="ghost" size="sm">
                  <Link to={mode.secondaryTo}>{mode.secondaryLabel}</Link>
                </Button>
              ) : null
            }
          />
        );
      })}
    </section>
  );

  const mainBottomSlot = (
    <section
      aria-label="Training Dojo — Speed Drills"
      className="flex flex-col gap-3 rounded-lg border border-border-subtle bg-surface p-4 text-ink-primary"
    >
      <search role="search" aria-label="Tìm kiếm và lọc bài tập" className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-base font-semibold tracking-tight text-ink-primary">
              Training Dojo — Speed Drills
            </h2>
            <p className="text-xs text-ink-muted">
              Chọn nhanh bài thuật toán thực tế và mở ngay trình soạn thảo.
            </p>
          </div>

          <div className="relative w-full sm:w-56">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              type="search"
              enterKeyHint="search"
              autoCorrect="off"
              autoCapitalize="none"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Tìm bài tập..."
              aria-label="Tìm bài tập nhanh"
              className="h-9 pl-8 text-base md:text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lọc theo độ khó">
          {DIFFICULTY_FILTERS.map((item) => {
            const active = difficultyFilter === item.value;
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                onClick={() => setDifficultyFilter(item.value)}
                className={cn(
                  'rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                  active
                    ? 'border-border-strong bg-elevated text-ink-primary'
                    : 'border-border-subtle bg-subtle/60 text-ink-secondary hover:bg-surface-hover hover:text-ink-primary'
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </search>

      {problemsLoading ? (
        <LoadingState
          variant="skeleton"
          rows={4}
          label="Đang tải danh sách bài tập..."
        />
      ) : filteredProblems.length > 0 ? (
        <Table caption="Danh sách bài tập Training Dojo">
          <TableHeader className="hidden @min-[520px]/ca-table:table-header-group">
            <TableRow>
              <TableHead className="w-16"># ID</TableHead>
              <TableHead>Tên bài</TableHead>
              <TableHead className="hidden @min-[680px]/ca-table:table-cell">Tags</TableHead>
              <TableHead>Độ khó</TableHead>
              <TableHead className="text-right">ELO</TableHead>
              <TableHead className="text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredProblems.map((problem) => {
              const isBookmarked = bookmarkSet.has(problem.id);
              return (
                <TableRow
                  key={problem.id}
                  className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-3 py-2.5 @min-[520px]/ca-table:table-row @min-[520px]/ca-table:p-0"
                >
                  <TableCell className="p-0 font-mono text-xs ca-tabular whitespace-nowrap text-ink-muted @min-[520px]/ca-table:px-4 @min-[520px]/ca-table:py-3">
                    #{problem.id}
                  </TableCell>
                  <TableCell className="min-w-0 flex-1 basis-[calc(100%-3rem)] p-0 @min-[520px]/ca-table:basis-auto @min-[520px]/ca-table:max-w-64 @min-[520px]/ca-table:px-4 @min-[520px]/ca-table:py-3">
                    <Link
                      to={`/practice/solve/${problem.id}`}
                      className="block truncate font-medium text-ink-primary hover:underline"
                    >
                      {problem.title}
                    </Link>
                  </TableCell>
                  <TableCell className="hidden max-w-44 truncate text-xs text-ink-muted @min-[680px]/ca-table:table-cell">
                    {getPrimaryTag(problem.tags)}
                  </TableCell>
                  <TableCell className="p-0 @min-[520px]/ca-table:px-4 @min-[520px]/ca-table:py-3">
                    <Badge tone={DIFFICULTY_TONE[problem.difficulty]}>
                      {problem.difficulty}
                    </Badge>
                  </TableCell>
                  <TableCell className="p-0 text-right font-mono text-xs font-semibold ca-tabular whitespace-nowrap text-ink-secondary @min-[520px]/ca-table:px-4 @min-[520px]/ca-table:py-3">
                    {problem.eloDifficulty}
                    <span className="ml-1 @min-[520px]/ca-table:hidden">ELO</span>
                  </TableCell>
                  <TableCell className="ml-auto p-0 text-right @min-[520px]/ca-table:ml-0 @min-[520px]/ca-table:px-4 @min-[520px]/ca-table:py-3">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleBookmark(problem.id)}
                        aria-label={
                          isBookmarked
                            ? `Bỏ ghim ${problem.title}`
                            : `Ghim ${problem.title}`
                        }
                        aria-pressed={isBookmarked}
                        className={cn(
                          'inline-flex size-8 items-center justify-center rounded-sm border border-border-subtle transition-colors hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ca-focus-ring)] [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11',
                          isBookmarked ? 'text-ink-primary' : 'text-ink-muted'
                        )}
                      >
                        <Bookmark
                          className={cn('size-3.5', isBookmarked && 'fill-current')}
                          aria-hidden="true"
                        />
                      </button>
                      <Button asChild variant="outline" size="sm">
                        <Link to={`/practice/solve/${problem.id}`}>
                          Giải <span className="sr-only">bài {problem.title}</span>
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      ) : (
        <div className="flex flex-col items-start gap-2 rounded-md border border-border-subtle bg-subtle/50 p-4 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <span>Chưa có bài tập phù hợp với bộ lọc hiện tại.</span>
          <Link to="/practice" className="font-medium text-brand hover:underline">
            Mở toàn bộ Practice Dojo →
          </Link>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2.5 text-xs text-ink-muted">
        <span className="ca-tabular">
          Hiển thị {filteredProblems.length} / {problems.length} bài tập
        </span>
        <Link to="/practice" className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-ink-primary hover:underline">
          Xem tất cả bài tập
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );

  const rightRail = (
    <>
      <section
        aria-label="Đề bài gợi ý"
        className="flex flex-col gap-3 rounded-lg border border-border-subtle bg-surface p-4 text-ink-primary"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Đề bài gợi ý
          </h2>
          <Link to="/practice" className="text-xs font-medium text-ink-secondary hover:text-ink-primary hover:underline">
            Practice
          </Link>
        </div>

        {recommendedProblems.length > 0 ? (
          <ul className="flex flex-col">
            {recommendedProblems.map((problem) => (
              <DataRow
                key={problem.id}
                compact
                title={problem.title}
                subtitle={`${getPrimaryTag(problem.tags)} · ${problem.eloDifficulty} ELO`}
                to={`/practice/solve/${problem.id}`}
                difficulty={problem.difficulty}
                bookmarked={bookmarkSet.has(problem.id)}
                onToggleBookmark={() => toggleBookmark(problem.id)}
                bookmarkAriaLabel={
                  bookmarkSet.has(problem.id)
                    ? `Bỏ ghim gợi ý ${problem.title}`
                    : `Ghim gợi ý ${problem.title}`
                }
              />
            ))}
          </ul>
        ) : (
          <div className="flex flex-col gap-2 text-xs text-ink-muted">
            <p className="leading-relaxed">
              Chưa có danh sách gợi ý phù hợp theo ELO. Mở Practice Dojo để khám phá bài mới.
            </p>
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link to="/practice">Mở Practice Dojo</Link>
            </Button>
          </div>
        )}
      </section>

      <section
        aria-label="Bảng xếp hạng"
        className="flex flex-col gap-3 rounded-lg border border-border-subtle bg-surface p-4 text-ink-primary"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Bảng xếp hạng
          </h2>
          <Badge tone="neutral">Preview</Badge>
        </div>

        <p className="text-xs leading-relaxed text-ink-muted">
          Bảng xếp hạng toàn hệ thống đang hoàn thiện kết nối API mùa giải.
        </p>

        {status === 'authenticated' && user ? (
          <div className="flex items-center justify-between gap-2 rounded-md border border-border-subtle bg-subtle/60 px-3 py-2 text-xs">
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink-primary">{user.displayName}</p>
              <p className="truncate text-[11px] text-ink-muted">{user.rankTitle}</p>
            </div>
            <span className="shrink-0 font-mono font-semibold ca-tabular whitespace-nowrap text-ink-primary">
              {user.eloRating} ELO
            </span>
          </div>
        ) : null}

        <Link
          to="/leaderboard"
          className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary hover:text-ink-primary hover:underline"
        >
          Mở bảng xếp hạng
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </section>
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
      profileSlot={profileSlot}
      bookmarksSlot={bookmarksSlot}
      featuredSlot={featuredSlot}
      gridSlot={gridSlot}
      mainBottomSlot={mainBottomSlot}
      rightRail={rightRail}
      footerSlot={footerSlot}
    />
  );
}
