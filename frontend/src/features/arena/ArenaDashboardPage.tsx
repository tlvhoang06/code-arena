import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  ChevronDown,
  Search,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/core/auth';
import type { ProblemDifficulty, ProblemSummary } from '@/core/types/api';
import {
  listProblems,
  readBookmarkedProblemIds,
  writeBookmarkedProblemIds,
} from '@/features/practice/practiceApi';
import { MagazineLayout } from '@/shared/layouts';
import { cn } from '@/shared/lib/cn';
import {
  Badge,
  Button,
  DataRow,
  Input,
  LoadingState,
  ModeCard,
  ModeCardArtwork,
  PaginationBar,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  type ModeCardArtworkVariant,
} from '@/shared/ui';
import { ArenaIdentityCard } from './ArenaIdentityCard';
import { readLocalStreakSnapshot } from './streakStorage';

interface ArenaModeItem {
  status: 'available' | 'coming_soon';
  statusLabel: 'Đang mở' | 'Đang hoàn thiện';
  title: string;
  mobileActionLabel: string;
  infoText: string;
  to: string;
  ctaLabel: string;
  ctaVariant?: 'tactile' | 'outline';
  dockStyle: 'button' | 'link';
  artworkVariant: ModeCardArtworkVariant;
  glowColor?: string;
  hoverGlowColor?: string;
  secondaryTo?: string;
  secondaryLabel?: string;
}

const ARENA_MODES: ArenaModeItem[] = [
  {
    status: 'available',
    statusLabel: 'Đang mở',
    title: 'Practice Dojo',
    mobileActionLabel: 'Vào Dojo',
    infoText:
      'Kho bài thuật toán kèm Monaco Editor và chấm go-judge. Chế độ đã sẵn sàng: mở bài tập, tự động lưu nháp mã nguồn cục bộ và nộp bài chấm sandbox realtime.',
    to: '/practice',
    ctaLabel: 'Vào Dojo',
    ctaVariant: 'tactile',
    dockStyle: 'button',
    artworkVariant: 'dojo',
    glowColor: 'var(--ca-glow-dojo)',
    hoverGlowColor: 'var(--ca-glow-dojo)',
  },
  {
    status: 'coming_soon',
    statusLabel: 'Đang hoàn thiện',
    title: 'Solo Ranked 1vs1',
    mobileActionLabel: 'Xem trước',
    infoText:
      'Ghép cặp theo ELO và cập nhật điểm xếp hạng trực tiếp. Đang hoàn thiện luồng ghép trận thời gian thực. Bấm để xem khung chờ tương tác Preview.',
    to: '/matches/1',
    ctaLabel: 'Xem trước',
    ctaVariant: 'outline',
    dockStyle: 'button',
    artworkVariant: 'pvp',
    glowColor: 'var(--ca-glow-white-spot)',
    hoverGlowColor: 'var(--ca-glow-pvp)',
  },
  {
    status: 'coming_soon',
    statusLabel: 'Đang hoàn thiện',
    title: 'Private Room',
    mobileActionLabel: 'Xem trước',
    infoText:
      'Tạo phòng đấu 1vs1 bằng mã phòng 6 ký tự cùng bạn bè (mặc định Unranked). Bấm để xem khung chờ Preview.',
    to: '/rooms',
    ctaLabel: 'Xem trước',
    ctaVariant: 'outline',
    dockStyle: 'button',
    artworkVariant: 'room',
    glowColor: 'var(--ca-glow-white-spot)',
    hoverGlowColor: 'var(--ca-glow-room)',
  },
  {
    status: 'coming_soon',
    statusLabel: 'Đang hoàn thiện',
    title: 'Contests & Rankings',
    mobileActionLabel: 'Xem trước',
    infoText:
      'Kỳ thi theo khung giờ và bảng xếp hạng tổng thời gian thực. Đang kết nối dữ liệu backend.',
    to: '/contests',
    ctaLabel: 'Mở trang Kỳ thi',
    dockStyle: 'link',
    artworkVariant: 'contest',
    glowColor: 'var(--ca-glow-white-spot)',
    hoverGlowColor: 'var(--ca-glow-contest)',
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

function getPrimaryTag(tags: string): string {
  const first = tags
    .split(',')
    .map((item) => item.trim())
    .find(Boolean);
  return first ?? 'Thuật toán';
}

/**
 * Authenticated Arena cockpit built on the 3-breakpoint fluid `MagazineLayout` grid.
 * Uses 100% real user/problem/bookmark/local-streak data and honest preview states.
 */
export function ArenaDashboardPage() {
  const { user, status } = useAuth();
  const [bookmarks, setBookmarks] = useState<number[]>(() => readBookmarkedProblemIds());
  const [recommendedSource, setRecommendedSource] = useState<ProblemSummary[]>([]);
  const [drillProblems, setDrillProblems] = useState<ProblemSummary[]>([]);
  const [drillPage, setDrillPage] = useState(1);
  const [drillTotalPages, setDrillTotalPages] = useState(1);
  const [problemsLoading, setProblemsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<'ALL' | ProblemDifficulty>('ALL');
  const [mobileBookmarksOpen, setMobileBookmarksOpen] = useState(false);

  const streakSnapshot = useMemo(() => readLocalStreakSnapshot(), []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (status !== 'authenticated') {
      setRecommendedSource([]);
      return;
    }

    let active = true;
    void listProblems({ page: 0, size: 8, sort: 'id,asc' })
      .then((res) => {
        if (!active) return;
        setRecommendedSource(Array.isArray(res?.content) ? res.content : []);
      })
      .catch(() => {
        if (active) {
          setRecommendedSource([]);
        }
      });

    return () => {
      active = false;
    };
  }, [status]);

  useEffect(() => {
    if (status !== 'authenticated') {
      setDrillProblems([]);
      setDrillTotalPages(1);
      setProblemsLoading(false);
      return;
    }

    let active = true;
    setProblemsLoading(true);
    const trimmedKeyword = debouncedSearch.trim();
    void listProblems({
      page: drillPage - 1,
      size: 5,
      sort: 'id,asc',
      difficulty: difficultyFilter === 'ALL' ? undefined : difficultyFilter,
      keyword: trimmedKeyword.length > 0 ? trimmedKeyword : undefined,
    })
      .then((res) => {
        if (!active) return;
        setDrillProblems(Array.isArray(res?.content) ? res.content : []);
        setDrillTotalPages(Math.max(1, res?.totalPages ?? 1));
      })
      .catch(() => {
        if (active) {
          setDrillProblems([]);
          setDrillTotalPages(1);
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
  }, [debouncedSearch, difficultyFilter, drillPage, status]);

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

  const problemById = useMemo(() => {
    const map = new Map<number, ProblemSummary>();
    for (const problem of recommendedSource) {
      map.set(problem.id, problem);
    }
    for (const problem of drillProblems) {
      map.set(problem.id, problem);
    }
    return map;
  }, [drillProblems, recommendedSource]);

  const recommendedProblems = useMemo(() => {
    const targetElo = user?.eloRating ?? 1200;
    return [...recommendedSource]
      .sort(
        (a, b) =>
          Math.abs(a.eloDifficulty - targetElo) - Math.abs(b.eloDifficulty - targetElo) ||
          a.id - b.id
      )
      .slice(0, 4);
  }, [recommendedSource, user?.eloRating]);

  const filteredProblems = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return drillProblems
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
  }, [difficultyFilter, drillProblems, searchQuery]);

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
          <p className="text-xs text-ink-muted">Chưa có bài.</p>
        )}
      </div>
    </div>
  );

  const featuredSlot = (
    <ArenaIdentityCard
      displayName={user?.displayName ?? 'Đấu thủ'}
      elo={user?.eloRating ?? 1200}
      rankTitle={user?.rankTitle}
      streakCount={streakSnapshot.streakCount}
      weekDays={streakSnapshot.weekDays}
    />
  );

  const gridSlot = (
    <section
      aria-label="Các chế độ CodeArena"
      className="grid h-full grid-cols-2 gap-3 lg:gap-4"
    >
      {ARENA_MODES.map((mode) => (
        <ModeCard
          key={mode.title}
          status={mode.status}
          statusLabel={mode.statusLabel}
          title={mode.title}
          infoText={mode.infoText}
          to={mode.to}
          ctaLabel={mode.ctaLabel}
          ctaVariant={mode.ctaVariant}
          dockStyle={mode.dockStyle}
          mobileActionLabel={mode.mobileActionLabel}
          artwork={<ModeCardArtwork variant={mode.artworkVariant} />}
          glowColor={mode.glowColor}
          hoverGlowColor={mode.hoverGlowColor}
          secondaryAction={
            mode.secondaryTo && mode.secondaryLabel ? (
              <Button asChild variant="ghost" size="sm">
                <Link to={mode.secondaryTo}>{mode.secondaryLabel}</Link>
              </Button>
            ) : null
          }
        />
      ))}
    </section>
  );

  const mainBottomSlot = (
    <section
      aria-label="Training Dojo — Speed Drills"
      className="flex flex-col gap-3 rounded-lg border border-border-subtle bg-surface p-4 text-ink-primary"
    >
      <search role="search" aria-label="Tìm kiếm và lọc bài tập" className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold tracking-tight text-ink-primary">
            Training Dojo — Speed Drills
          </h2>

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
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setDrillPage(1);
              }}
              placeholder="Tìm bài tập..."
              aria-label="Tìm bài tập nhanh"
              className="h-9 pl-8 text-base md:text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lọc theo độ khó">
            {DIFFICULTY_FILTERS.map((item) => {
              const active = difficultyFilter === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setDifficultyFilter(item.value);
                    setDrillPage(1);
                  }}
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

          <PaginationBar
            page={drillPage}
            totalPages={drillTotalPages}
            onPageChange={setDrillPage}
            disabled={problemsLoading}
            ariaLabel="Phân trang bài tập Training Dojo"
          />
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
        <div className="rounded-md border border-border-subtle bg-subtle/50 p-4 text-xs text-ink-muted">
          <span>Không có bài tập.</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle pt-2.5 text-xs text-ink-muted">
        <Link to="/practice" className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-ink-primary hover:underline">
          Xem tất cả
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
            <p>Chưa có gợi ý.</p>
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link to="/practice">Practice Dojo</Link>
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
          Xem tất cả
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
      bookmarksSlot={bookmarksSlot}
      featuredSlot={featuredSlot}
      gridSlot={gridSlot}
      mainBottomSlot={mainBottomSlot}
      rightRail={rightRail}
      footerSlot={footerSlot}
    />
  );
}
