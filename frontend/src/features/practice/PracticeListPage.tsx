import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Bookmark, ChevronLeft, ChevronRight, Code2, RotateCcw, Search, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiClientError } from '@/core/api/httpClient';
import type { ProblemDifficulty, ProblemSummary } from '@/core/types/api';
import { PageHeader } from '@/shared/layouts';
import { cn } from '@/shared/lib/cn';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  Input,
  Label,
  LoadingState,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@/shared/ui';
import { hasActiveDraftForProblem } from './languageTemplates';
import {
  PROBLEM_SORT_OPTIONS,
  listProblems,
  readBookmarkedProblemIds,
  writeBookmarkedProblemIds,
  type ProblemSortOption,
} from './practiceApi';

const DIFFICULTY_TONE: Record<ProblemDifficulty, 'success' | 'warning' | 'danger'> = {
  EASY: 'success',
  MEDIUM: 'warning',
  HARD: 'danger',
};

const SELECT_CLASS =
  'h-9 w-full rounded-md border border-border-muted bg-surface px-3 text-sm text-ink-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-50';

function splitTags(rawTags: string | undefined | null): string[] {
  return (rawTags ?? '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);
}

export interface PracticeListPageProps {
  mode: 'all' | 'bookmarks';
}

/**
 * Searchable, filterable Practice Problem catalog (`/practice` and `/practice/bookmarks`).
 */
export function PracticeListPage({ mode }: PracticeListPageProps) {
  const isBookmarks = mode === 'bookmarks';
  const navigate = useNavigate();

  const keywordId = useId();
  const difficultyId = useId();
  const minEloId = useId();
  const maxEloId = useId();
  const sortId = useId();

  const [keywordInput, setKeywordInput] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [difficulty, setDifficulty] = useState<'ALL' | ProblemDifficulty>('ALL');
  const [minEloInput, setMinEloInput] = useState('');
  const [maxEloInput, setMaxEloInput] = useState('');
  const [sort, setSort] = useState<ProblemSortOption>('id,asc');
  const [page, setPage] = useState(0);

  const [problems, setProblems] = useState<ProblemSummary[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [bookmarks, setBookmarks] = useState<number[]>(() => readBookmarkedProblemIds());

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedKeyword(keywordInput);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [keywordInput]);

  const parsedMinElo = minEloInput.trim() !== '' ? Number(minEloInput) : undefined;
  const parsedMaxElo = maxEloInput.trim() !== '' ? Number(maxEloInput) : undefined;

  const fetchProblems = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await listProblems({
        page: isBookmarks ? 0 : page,
        size: isBookmarks ? 100 : 20,
        sort,
        difficulty: difficulty === 'ALL' ? undefined : difficulty,
        minElo:
          typeof parsedMinElo === 'number' && Number.isFinite(parsedMinElo)
            ? parsedMinElo
            : undefined,
        maxElo:
          typeof parsedMaxElo === 'number' && Number.isFinite(parsedMaxElo)
            ? parsedMaxElo
            : undefined,
        keyword: debouncedKeyword,
      });
      setProblems(response.content);
      setTotalElements(response.totalElements);
      setTotalPages(Math.max(1, response.totalPages));
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Không thể tải danh sách bài toán.');
      }
    } finally {
      setLoading(false);
    }
  }, [isBookmarks, page, sort, difficulty, parsedMinElo, parsedMaxElo, debouncedKeyword]);

  useEffect(() => {
    void fetchProblems();
  }, [fetchProblems]);

  const bookmarkSet = useMemo(() => new Set(bookmarks), [bookmarks]);

  const visibleProblems = useMemo(() => {
    if (!isBookmarks) {
      return problems;
    }
    return problems.filter((item) => bookmarkSet.has(item.id));
  }, [isBookmarks, problems, bookmarkSet]);

  const toggleBookmark = (problem: ProblemSummary) => {
    const exists = bookmarks.includes(problem.id);
    const next = exists
      ? bookmarks.filter((id) => id !== problem.id)
      : [...bookmarks, problem.id];
    setBookmarks(next);
    writeBookmarkedProblemIds(next);

    if (exists && isBookmarks) {
      toast.info(`Đã bỏ bookmark "${problem.title}"`, {
        duration: 4000,
        action: {
          label: 'Hoàn tác',
          onClick: () => {
            setBookmarks((curr) => {
              if (curr.includes(problem.id)) return curr;
              const restored = [...curr, problem.id];
              writeBookmarkedProblemIds(restored);
              return restored;
            });
          },
        },
      });
    }
  };

  const resetFilters = () => {
    setKeywordInput('');
    setDebouncedKeyword('');
    setDifficulty('ALL');
    setMinEloInput('');
    setMaxEloInput('');
    setSort('id,asc');
    setPage(0);
  };

  const activeFilterChips = [
    ...(keywordInput.trim() !== ''
      ? [
          {
            key: 'keyword',
            label: `Từ khóa: "${keywordInput.trim()}"`,
            clearLabel: 'Xóa bộ lọc từ khóa',
            onRemove: () => {
              setKeywordInput('');
              setDebouncedKeyword('');
              setPage(0);
            },
          },
        ]
      : []),
    ...(difficulty !== 'ALL'
      ? [
          {
            key: 'difficulty',
            label: `Độ khó: ${difficulty}`,
            clearLabel: 'Xóa bộ lọc độ khó',
            onRemove: () => {
              setDifficulty('ALL');
              setPage(0);
            },
          },
        ]
      : []),
    ...(minEloInput.trim() !== ''
      ? [
          {
            key: 'minElo',
            label: `ELO >= ${minEloInput.trim()}`,
            clearLabel: 'Xóa bộ lọc ELO tối thiểu',
            onRemove: () => {
              setMinEloInput('');
              setPage(0);
            },
          },
        ]
      : []),
    ...(maxEloInput.trim() !== ''
      ? [
          {
            key: 'maxElo',
            label: `ELO <= ${maxEloInput.trim()}`,
            clearLabel: 'Xóa bộ lọc ELO tối đa',
            onRemove: () => {
              setMaxEloInput('');
              setPage(0);
            },
          },
        ]
      : []),
    ...(sort !== 'id,asc'
      ? [
          {
            key: 'sort',
            label: `Sắp xếp: ${PROBLEM_SORT_OPTIONS.find((opt) => opt.value === sort)?.label ?? sort}`,
            clearLabel: 'Xóa sắp xếp tùy chỉnh',
            onRemove: () => {
              setSort('id,asc');
              setPage(0);
            },
          },
        ]
      : []),
  ];

  const hasActiveFilters = activeFilterChips.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={isBookmarks ? 'Bài toán đã Bookmark' : 'Kho bài luyện tập (Practice Dojo)'}
        description={
          isBookmarks
            ? 'Danh sách các bài toán bạn đã đánh dấu để luyện tập lại.'
            : 'Tìm kiếm theo từ khóa/tag, lọc độ khó hoặc mức ELO và mở không gian giải bài Split-Screen.'
        }
        breadcrumbs={
          isBookmarks
            ? [
                { label: 'Arena', to: '/' },
                { label: 'Practice Dojo', to: '/practice' },
                { label: 'Bookmarks' },
              ]
            : [{ label: 'Arena', to: '/' }, { label: 'Practice Dojo' }]
        }
        actions={
          <div className="flex items-center gap-2">
            {isBookmarks ? (
              <Button asChild variant="outline" size="sm">
                <Link to="/practice">Tất cả bài toán</Link>
              </Button>
            ) : (
              <Button asChild variant="outline" size="sm">
                <Link to="/practice/bookmarks">
                  <Bookmark aria-hidden="true" data-icon="inline-start" />
                  Bookmarks ({bookmarks.length})
                </Link>
              </Button>
            )}
          </div>
        }
      />

      <Card>
        <CardContent className="p-4">
          <search role="search" aria-label="Bộ lọc bài toán" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            <div className="flex flex-col gap-1.5 lg:col-span-4">
              <Label htmlFor={keywordId}>Tìm kiếm bài toán</Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-2.5 size-4 text-ink-muted"
                  aria-hidden="true"
                />
                <Input
                  id={keywordId}
                  name="keyword"
                  type="search"
                  enterKeyHint="search"
                  autoCorrect="off"
                  autoCapitalize="none"
                  value={keywordInput}
                  onChange={(e) => {
                    setKeywordInput(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Tên bài hoặc tag (vd: dp, graph)..."
                  className="pl-9"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5 lg:col-span-2">
              <Label htmlFor={difficultyId}>Độ khó</Label>
              <select
                id={difficultyId}
                name="difficulty"
                value={difficulty}
                onChange={(e) => {
                  setDifficulty(e.target.value as 'ALL' | ProblemDifficulty);
                  setPage(0);
                }}
                className={SELECT_CLASS}
              >
                <option value="ALL">Tất cả độ khó</option>
                <option value="EASY">EASY</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HARD">HARD</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5 lg:col-span-2">
              <Label htmlFor={minEloId}>ELO tối thiểu</Label>
              <Input
                id={minEloId}
                name="minElo"
                type="number"
                min={0}
                step={50}
                value={minEloInput}
                onChange={(e) => {
                  setMinEloInput(e.target.value);
                  setPage(0);
                }}
                placeholder="vd: 800"
              />
            </div>

            <div className="flex flex-col gap-1.5 lg:col-span-2">
              <Label htmlFor={maxEloId}>ELO tối đa</Label>
              <Input
                id={maxEloId}
                name="maxElo"
                type="number"
                min={0}
                step={50}
                value={maxEloInput}
                onChange={(e) => {
                  setMaxEloInput(e.target.value);
                  setPage(0);
                }}
                placeholder="vd: 2200"
              />
            </div>

            <div className="flex flex-col gap-1.5 lg:col-span-2">
              <Label htmlFor={sortId}>Sắp xếp</Label>
              <select
                id={sortId}
                name="sort"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as ProblemSortOption);
                  setPage(0);
                }}
                className={SELECT_CLASS}
              >
                {PROBLEM_SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </search>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
            <span className="ca-tabular tabular-nums">
              {isBookmarks
                ? totalElements > 100
                  ? `Hiển thị ${visibleProblems.length} bài toán đã đánh dấu (trong 100 bài đầu tiên)`
                  : `Hiển thị ${visibleProblems.length} bài toán đã đánh dấu`
                : `Tổng ${totalElements} bài toán`}
            </span>
            {hasActiveFilters ? (
              <Button type="button" variant="ghost" size="sm" onClick={resetFilters}>
                <RotateCcw aria-hidden="true" data-icon="inline-start" />
                Đặt lại bộ lọc
              </Button>
            ) : null}
          </div>

          {hasActiveFilters ? (
            <div
              data-testid="active-filter-chips"
              className="mt-2.5 flex flex-wrap items-center gap-1.5"
            >
              {activeFilterChips.map((chip) => (
                <span
                  key={chip.key}
                  className="inline-flex items-center gap-1 rounded-sm border border-brand/30 bg-brand-soft px-2 py-0.5 text-xs font-medium text-ink-primary"
                >
                  <span>{chip.label}</span>
                  <button
                    type="button"
                    aria-label={chip.clearLabel}
                    onClick={chip.onRemove}
                    className="inline-flex size-4 items-center justify-center rounded-sm text-ink-muted hover:bg-elevated hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    <X className="size-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState variant="skeleton" rows={5} />
      ) : errorMessage ? (
        <ErrorState
          title="Không tải được danh sách bài toán"
          message={errorMessage}
          onRetry={() => void fetchProblems()}
        />
      ) : visibleProblems.length === 0 ? (
        <EmptyState
          title={
            isBookmarks ? 'Chưa có bài toán Bookmark' : 'Không tìm thấy bài toán phù hợp'
          }
          description={
            isBookmarks
              ? 'Nhấn biểu tượng dấu trang ở danh sách bài toán để lưu nhanh vào mục này.'
              : 'Thử xóa bớt bộ lọc độ khó hoặc từ khóa tìm kiếm.'
          }
          action={
            isBookmarks ? (
              <Button asChild variant="secondary" size="sm">
                <Link to="/practice">Khám phá bài toán</Link>
              </Button>
            ) : (
              <Button type="button" variant="secondary" size="sm" onClick={resetFilters}>
                Đặt lại bộ lọc
              </Button>
            )
          }
        />
      ) : (
        <>
          <Card className="hidden sm:block">
            <Table caption={isBookmarks ? 'Danh sách bài toán đã đánh dấu' : 'Danh sách bài toán luyện tập'}>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-24">#ID</TableHead>
                  <TableHead>Bài toán</TableHead>
                  <TableHead>Độ khó</TableHead>
                  <TableHead className="text-right">ELO</TableHead>
                  <TableHead>Chủ đề</TableHead>
                  <TableHead className="text-right">Giới hạn</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleProblems.map((problem) => {
                  const isBookmarked = bookmarkSet.has(problem.id);
                  const hasDraft = hasActiveDraftForProblem(problem.id);
                  const tags = splitTags(problem.tags);
                  const maxVisibleTags = hasDraft ? 1 : 2;
                  return (
                    <TableRow
                      key={problem.id}
                      onClick={(event) => {
                        if ((event.target as HTMLElement).closest('a, button')) return;
                        navigate(`/practice/solve/${problem.id}`);
                      }}
                      className="cursor-pointer transition-colors hover:bg-elevated/50"
                    >
                      <TableCell className="font-mono text-xs ca-tabular tabular-nums text-ink-muted">
                        #{problem.id}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/practice/solve/${problem.id}`}
                            className="font-semibold text-ink-primary hover:text-brand hover:underline"
                          >
                            {problem.title}
                          </Link>
                          {hasDraft ? (
                            <Badge tone="info">Đang viết dở</Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge tone={DIFFICULTY_TONE[problem.difficulty]}>
                          {problem.difficulty}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm font-semibold ca-tabular tabular-nums text-ink-primary">
                        {problem.eloDifficulty}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1">
                          {tags.slice(0, maxVisibleTags).map((tag) => (
                            <Badge key={tag} tone="neutral">
                              {tag}
                            </Badge>
                          ))}
                          {tags.length > maxVisibleTags ? (
                            <span className="text-xs text-ink-muted ca-tabular tabular-nums">
                              +{tags.length - maxVisibleTags}
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs ca-tabular tabular-nums text-ink-muted">
                        {problem.timeLimitMs} ms / {problem.memoryLimitMb} MB
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={
                              isBookmarked
                                ? `Bỏ đánh dấu bài #${problem.id}`
                                : `Đánh dấu bài #${problem.id}`
                            }
                            aria-pressed={isBookmarked}
                            onClick={() => toggleBookmark(problem)}
                          >
                            <Bookmark
                              className={cn(
                                'size-4',
                                isBookmarked ? 'fill-brand text-brand' : 'text-ink-muted'
                              )}
                              aria-hidden="true"
                            />
                          </Button>
                          <Button asChild variant="secondary" size="sm">
                            <Link to={`/practice/solve/${problem.id}`}>
                              <Code2 aria-hidden="true" data-icon="inline-start" />
                              Giải bài <span className="sr-only">{problem.title}</span>
                            </Link>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>

          <div className="flex flex-col gap-3 sm:hidden">
            {visibleProblems.map((problem) => {
              const isBookmarked = bookmarkSet.has(problem.id);
              const hasDraft = hasActiveDraftForProblem(problem.id);
              const tags = splitTags(problem.tags);
              return (
                <Card key={`mobile-${problem.id}`}>
                  <CardContent className="flex flex-col gap-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono text-xs ca-tabular tabular-nums text-ink-muted">
                          #{problem.id} · ELO {problem.eloDifficulty}
                        </div>
                        <Link
                          to={`/practice/solve/${problem.id}`}
                          className="mt-0.5 block text-base font-semibold text-ink-primary hover:text-brand"
                        >
                          {problem.title}
                        </Link>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        {hasDraft ? <Badge tone="info">Đang viết dở</Badge> : null}
                        <Badge tone={DIFFICULTY_TONE[problem.difficulty]}>
                          {problem.difficulty}
                        </Badge>
                      </div>
                    </div>

                    {tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {tags.slice(0, hasDraft ? 1 : 2).map((tag) => (
                          <Badge key={tag} tone="neutral">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-2">
                      <span className="font-mono text-xs ca-tabular tabular-nums text-ink-muted">
                        {problem.timeLimitMs} ms · {problem.memoryLimitMb} MB
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={
                            isBookmarked
                              ? `Bỏ đánh dấu bài #${problem.id}`
                              : `Đánh dấu bài #${problem.id}`
                          }
                          aria-pressed={isBookmarked}
                          onClick={() => toggleBookmark(problem)}
                        >
                          <Bookmark
                            className={cn(
                              'size-4',
                              isBookmarked ? 'fill-brand text-brand' : 'text-ink-muted'
                            )}
                            aria-hidden="true"
                          />
                        </Button>
                        <Button asChild variant="secondary" size="sm">
                          <Link to={`/practice/solve/${problem.id}`}>
                            Giải bài <span className="sr-only">{problem.title}</span>
                          </Link>
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {!isBookmarks && totalPages > 1 ? (
            <div className="flex items-center justify-between">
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
                  Trang trước
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Trang sau
                  <ChevronRight aria-hidden="true" data-icon="inline-end" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
