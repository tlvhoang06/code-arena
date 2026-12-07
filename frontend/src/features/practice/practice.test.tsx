import { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { httpClient } from '@/core/api/httpClient';
import { ACCESS_TOKEN_STORAGE_KEY, AuthProvider } from '@/core/auth';
import { ThemeProvider } from '@/core/theme/ThemeProvider';
import type { AuthUser, PageResponse, ProblemSummary } from '@/core/types/api';
import { Toaster } from '@/shared/ui';
import { PracticeAppRoutes } from './PracticeRoutes';

const CODER_USER: AuthUser = {
  id: 7,
  username: 'quang_fe',
  displayName: 'Quang Nguyen',
  role: 'CODER',
  eloRating: 1520,
  rankTitle: 'Specialist',
};

const SAMPLE_PROBLEMS: ProblemSummary[] = [
  {
    id: 1,
    slug: 'two-sum',
    title: 'Two Sum Arena',
    difficulty: 'EASY',
    eloDifficulty: 900,
    tags: 'array,hash-table',
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    status: 'PUBLISHED',
    authorId: 2,
    createdAt: '2026-11-01T10:00:00Z',
  },
  {
    id: 2,
    slug: 'shortest-path',
    title: 'Dijkstra Express',
    difficulty: 'MEDIUM',
    eloDifficulty: 1450,
    tags: 'graph,shortest-path',
    timeLimitMs: 1500,
    memoryLimitMb: 256,
    status: 'PUBLISHED',
    authorId: 2,
    createdAt: '2026-11-10T10:00:00Z',
  },
  {
    id: 3,
    slug: 'segment-tree-range',
    title: 'Lazy Segment Tree',
    difficulty: 'HARD',
    eloDifficulty: 1950,
    tags: 'segment-tree,data-structures',
    timeLimitMs: 2000,
    memoryLimitMb: 512,
    status: 'PUBLISHED',
    authorId: 3,
    createdAt: '2026-11-20T10:00:00Z',
  },
];

function renderPracticeRoutes(initialEntry: string) {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Toaster />
          <Routes>
            <Route path="/practice/*" element={<PracticeAppRoutes />} />
            <Route
              path="/practice/solve/:problemId"
              element={<div data-testid="solve-route-target">Solve Target</div>}
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

describe('Practice catalog & bookmarks (PracticeListPage)', () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, 'jwt-practice-test');
    localStorage.setItem('codearena.auth.user', JSON.stringify(CODER_USER));
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
    localStorage.clear();
  });

  it('lists problems with #ID + bookmark toggle (no guessed Solved column), applies filters, whitelisted sort, and pagination', async () => {
    const seenParams: Array<Record<string, unknown>> = [];

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const url = config.url ?? '';
      if (url === '/problems') {
        const params = (config.params ?? {}) as Record<string, unknown>;
        seenParams.push(params);
        const page = Number(params.page ?? 0);
        const payload: PageResponse<ProblemSummary> =
          page === 1
            ? {
                content: [SAMPLE_PROBLEMS[2]],
                page: 1,
                size: 20,
                totalElements: 3,
                totalPages: 2,
              }
            : {
                content: SAMPLE_PROBLEMS.slice(0, 2),
                page: 0,
                size: 20,
                totalElements: 3,
                totalPages: 2,
              };
        return { data: payload, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    renderPracticeRoutes('/practice');

    expect((await screen.findAllByText('Two Sum Arena')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Dijkstra Express').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/trạng thái giải|solved/i)).not.toBeInTheDocument();

    // Change page first so we can prove filters reset page to 0
    fireEvent.click(screen.getByRole('button', { name: /trang sau/i }));
    await waitFor(() => {
      expect(seenParams.some((p) => p.page === 1)).toBe(true);
    });

    // Apply keyword, difficulty, minElo/maxElo, and whitelisted sort
    fireEvent.change(screen.getByLabelText(/tìm kiếm bài toán/i), {
      target: { value: 'graph' },
    });
    fireEvent.change(screen.getByLabelText(/độ khó/i), {
      target: { value: 'MEDIUM' },
    });
    fireEvent.change(screen.getByLabelText(/elo tối thiểu/i), {
      target: { value: '1200' },
    });
    fireEvent.change(screen.getByLabelText(/elo tối đa/i), {
      target: { value: '1800' },
    });
    fireEvent.change(screen.getByLabelText(/sắp xếp/i), {
      target: { value: 'eloDifficulty,desc' },
    });

    await waitFor(() => {
      const latest = seenParams[seenParams.length - 1];
      expect(latest.keyword).toBe('graph');
      expect(latest.difficulty).toBe('MEDIUM');
      expect(latest.minElo).toBe(1200);
      expect(latest.maxElo).toBe(1800);
      expect(latest.sort).toBe('eloDifficulty,desc');
      expect(latest.page).toBe(0);
    });
  });

  it('persists bookmarks in localStorage and filters /practice/bookmarks view with EmptyState fallback', async () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/problems') {
        const payload: PageResponse<ProblemSummary> = {
          content: SAMPLE_PROBLEMS,
          page: 0,
          size: 20,
          totalElements: 3,
          totalPages: 1,
        };
        return { data: payload, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    const firstRender = renderPracticeRoutes('/practice');
    expect((await screen.findAllByText('Two Sum Arena')).length).toBeGreaterThanOrEqual(1);

    const bookmarkBtn = screen.getAllByRole('button', { name: /đánh dấu bài #2/i })[0];
    fireEvent.click(bookmarkBtn);
    expect(JSON.parse(localStorage.getItem('codearena_bookmarked_problems') ?? '[]')).toEqual([2]);
    firstRender.unmount();

    const bookmarkRender = renderPracticeRoutes('/practice/bookmarks');
    expect((await screen.findAllByText('Dijkstra Express')).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Two Sum Arena')).not.toBeInTheDocument();

    // Unbookmark leaves empty bookmarks state
    fireEvent.click(screen.getAllByRole('button', { name: /bỏ đánh dấu bài #2/i })[0]);
    expect(await screen.findByText(/chưa có bài toán bookmark/i)).toBeInTheDocument();
    bookmarkRender.unmount();
  });
});
