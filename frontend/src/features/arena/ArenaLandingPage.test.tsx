import fs from 'node:fs';
import path from 'node:path';
import { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { httpClient } from '@/core/api/httpClient';
import { ACCESS_TOKEN_STORAGE_KEY, AuthProvider } from '@/core/auth';
import { ThemeProvider } from '@/core/theme/ThemeProvider';
import type { AuthUser, PageResponse, ProblemSummary } from '@/core/types/api';
import {
  BOOKMARKED_PROBLEMS_STORAGE_KEY,
  readBookmarkedProblemIds,
} from '@/features/practice/practiceApi';
import { LOCAL_STREAK_DAYS_STORAGE_KEY } from './streakStorage';
import { TooltipProvider } from '@/shared/ui';
import { ArenaHeroPage } from './ArenaHeroPage';
import { ArenaLandingPage } from './ArenaLandingPage';

const AUTH_USER: AuthUser = {
  id: 7,
  username: 'quang_fe',
  displayName: 'Quang Nguyen',
  role: 'CODER',
  eloRating: 1520,
  rankTitle: 'Specialist',
};

function renderWithProviders(ui: React.ReactElement, initialEntry = '/') {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <TooltipProvider>
          <MemoryRouter initialEntries={[initialEntry]}>
            <Routes>
              <Route path="/" element={ui} />
              <Route path="/hero" element={<ArenaHeroPage />} />
              <Route path="/practice" element={<div>Practice Route</div>} />
              <Route path="/matches/1" element={<div>Match Route</div>} />
              <Route path="/rooms" element={<div>Rooms Route</div>} />
              <Route path="/contests" element={<div>Contests Route</div>} />
              <Route path="/leaderboard" element={<div>Leaderboard Route</div>} />
              <Route path="/arena" element={<div>Arena Dashboard Route</div>} />
              <Route path="/register" element={<div>Register Route</div>} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

describe('ArenaLandingPage (Guest 10-Section Growlio Hero vs Authenticated Magazine Dashboard)', () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
    localStorage.clear();
  });

  it('renders 6-section Vietnamese ArenaHeroPage on / for guests with zero duplicate <header>, interactive #044 FAQ accordion, local preview images, and no agency placeholders', async () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => ({
      data: {},
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders(),
      config,
    });

    const { container } = renderWithProviders(<ArenaLandingPage />);

    const hero = await screen.findByTestId('arena-hero-page');
    expect(hero).toBeInTheDocument();
    expect(hero).toHaveAttribute('lang', 'vi');
    expect(screen.queryByTestId('magazine-layout')).not.toBeInTheDocument();

    const h1Headings = screen.getAllByRole('heading', { level: 1 });
    expect(h1Headings).toHaveLength(1);
    expect(h1Headings[0]).toHaveTextContent(/Đấu trường thuật toán thời gian thực/i);
    expect(screen.getByRole('heading', { name: 'Giới thiệu' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Bốn không gian cốt lõi/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Từ đề bài đến điểm ELO/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Câu hỏi thường gặp' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Sẵn sàng bước vào đấu trường\?/i })).toBeInTheDocument();

    // Removed agency sections must not appear
    expect(screen.queryByText('Velora')).not.toBeInTheDocument();
    expect(screen.queryByText('Pricing')).not.toBeInTheDocument();
    expect(screen.queryByText('Testimonials')).not.toBeInTheDocument();

    // AppShell provides the sole <header>; HeaderGrowlio must not emit a second one.
    expect(container.querySelectorAll('header')).toHaveLength(0);
    expect(container.querySelector('#about')).toBeInTheDocument();
    expect(container.querySelector('#services')).toBeInTheDocument();
    expect(container.querySelector('#process')).toBeInTheDocument();
    expect(container.querySelector('#faq')).toBeInTheDocument();

    // Lucian #044 FaqAccordion: single-open toggle + ArrowDown/ArrowUp keyboard nav
    const firstFaqBtn = screen.getByRole('button', {
      name: /CodeArena hỗ trợ những ngôn ngữ lập trình nào\?/i,
    });
    const secondFaqBtn = screen.getByRole('button', {
      name: /Bài nộp được chấm và kiểm tra như thế nào\?/i,
    });
    expect(firstFaqBtn).toHaveAttribute('aria-expanded', 'true');
    expect(secondFaqBtn).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(secondFaqBtn);
    expect(firstFaqBtn).toHaveAttribute('aria-expanded', 'false');
    expect(secondFaqBtn).toHaveAttribute('aria-expanded', 'true');

    firstFaqBtn.focus();
    fireEvent.keyDown(firstFaqBtn, { key: 'ArrowDown' });
    expect(secondFaqBtn).toHaveFocus();
    fireEvent.keyDown(secondFaqBtn, { key: 'ArrowUp' });
    expect(firstFaqBtn).toHaveFocus();

    // All preview images must be local bundled assets (never external URLs) and zero videos
    const images = Array.from(container.querySelectorAll('img'));
    expect(images.length).toBeGreaterThanOrEqual(4);
    for (const img of images) {
      expect(img.getAttribute('src') ?? '').not.toMatch(/^https?:\/\//i);
    }
    expect(container.querySelectorAll('video')).toHaveLength(0);
  });

  it('switches / to 3-breakpoint MagazineLayout Dashboard with real Training Dojo ELO data, filters, bookmark toggle, and /hero access', async () => {
    localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, 'jwt-arena-test');
    localStorage.setItem('codearena.auth.user', JSON.stringify(AUTH_USER));

    const sampleProblems: ProblemSummary[] = Array.from({ length: 7 }, (_, idx) => {
      const id = idx + 1;
      if (id === 1) {
        return {
          id: 1,
          slug: 'two-sum',
          title: 'Two Sum',
          difficulty: 'EASY' as const,
          eloDifficulty: 1100,
          tags: 'Arrays, Hashing',
          timeLimitMs: 1000,
          memoryLimitMb: 256,
          status: 'PUBLISHED' as const,
          authorId: 2,
          createdAt: '2026-12-01T10:00:00Z',
        };
      }
      if (id === 2) {
        return {
          id: 2,
          slug: 'longest-path',
          title: 'Longest Path',
          difficulty: 'HARD' as const,
          eloDifficulty: 1750,
          tags: 'Graphs, DP',
          timeLimitMs: 2000,
          memoryLimitMb: 256,
          status: 'PUBLISHED' as const,
          authorId: 2,
          createdAt: '2026-12-01T10:00:00Z',
        };
      }
      return {
        id,
        slug: `drill-problem-${id}`,
        title: `Drill Problem ${id}`,
        difficulty: id % 2 === 0 ? ('MEDIUM' as const) : ('EASY' as const),
        eloDifficulty: 1200 + id * 50,
        tags: 'Implementation',
        timeLimitMs: 1000,
        memoryLimitMb: 256,
        status: 'PUBLISHED' as const,
        authorId: 2,
        createdAt: '2026-12-01T10:00:00Z',
      };
    });

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/users/me') {
        return { data: AUTH_USER, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      if (config.url === '/matches/active') {
        return {
          data: { match: null, room: null, serverTime: '2026-12-26T00:00:00Z' },
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          config,
        };
      }
      if (config.url === '/problems') {
        const params = (config.params ?? {}) as {
          page?: number;
          size?: number;
          difficulty?: string;
          keyword?: string;
        };
        const pageIndex = params.page ?? 0;
        const size = params.size ?? 8;
        const keyword = (params.keyword ?? '').trim().toLowerCase();
        const filtered = sampleProblems.filter((item) => {
          if (params.difficulty && item.difficulty !== params.difficulty) return false;
          if (!keyword) return true;
          return (
            item.title.toLowerCase().includes(keyword) ||
            item.tags.toLowerCase().includes(keyword) ||
            String(item.id).includes(keyword)
          );
        });
        const start = pageIndex * size;
        const page: PageResponse<ProblemSummary> = {
          content: filtered.slice(start, start + size),
          page: pageIndex,
          size,
          totalElements: filtered.length,
          totalPages: Math.max(1, Math.ceil(filtered.length / size)),
        };
        return { data: page, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    const first = renderWithProviders(<ArenaLandingPage />);
    const grid = await screen.findByTestId('magazine-layout');
    expect(grid.className).toContain('xl:grid-cols-[220px_minmax(0,1fr)_220px]');
    expect(grid.className).toContain('lg:grid-cols-[minmax(0,1fr)_240px]');

    await waitFor(() => {
      expect(screen.getByLabelText('ELO 1520')).toBeInTheDocument();
    });

    // Removed left-rail profile card; Center Stage Identity Card hosts ELO ring, medal & streak tabs
    expect(screen.queryByRole('complementary', { name: 'Phiên đấu thủ' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Chào Quang Nguyen!' })).toBeInTheDocument();
    const mascotAura = screen.getByTestId('identity-mascot-aura');
    expect(mascotAura).toBeInTheDocument();
    expect(mascotAura).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByLabelText('Tiến trình ELO: 1,520')).toBeInTheDocument();
    expect(screen.getByText('SPECIALIST')).toBeInTheDocument();
    expect(screen.getByText('280 ELO to EXPERT')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Huy hiệu SPECIALIST' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /luyện tập ngay/i })).not.toBeInTheDocument();

    const dock = screen.getByTestId('identity-rank-streak-dock');
    expect(dock).toHaveAttribute('data-active-tab', 'rank');
    expect(dock).toHaveAttribute('data-rank-tier', 'specialist');
    expect(dock.querySelector('.ca-rank-dock-glow')?.className).toContain('is-visible');
    expect(dock.querySelector('.ca-identity-dock-track')?.className).not.toContain('is-streak');

    fireEvent.click(screen.getByRole('button', { name: 'Chuyển sang xem chuỗi ngày streak' }));
    expect(dock).toHaveAttribute('data-active-tab', 'streak');
    expect(dock.querySelector('.ca-rank-dock-glow')?.className).not.toContain('is-visible');
    expect(dock.querySelector('.ca-identity-dock-track')?.className).toContain('is-streak');
    const streakBar = screen.getByRole('button', { name: 'Quay lại xem bậc xếp hạng' }).parentElement as HTMLElement;
    for (const dayLabel of ['2', '3', '4', '5', '6', '7', 'CN']) {
      expect(within(streakBar).getByText(dayLabel)).toBeInTheDocument();
    }
    expect(within(streakBar).getByLabelText('Chuỗi 0 ngày liên tiếp')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Quay lại xem bậc xếp hạng' }));
    expect(dock).toHaveAttribute('data-active-tab', 'rank');
    expect(dock.querySelector('.ca-rank-dock-glow')?.className).toContain('is-visible');
    expect(dock.querySelector('.ca-identity-dock-track')?.className).not.toContain('is-streak');
    expect(screen.getByText('SPECIALIST')).toBeInTheDocument();
    expect(screen.getByText('280 ELO to EXPERT')).toBeInTheDocument();

    // Real data only (no Acceptance %, no fake boilerplate)
    expect(screen.queryByText('Điều hướng nhanh')).not.toBeInTheDocument();
    expect(screen.queryByText(/Acceptance/i)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Training Dojo — Speed Drills/i })).toBeInTheDocument();
    expect(await screen.findAllByText('Two Sum')).not.toHaveLength(0);
    expect(screen.getAllByText('Đang mở')).toHaveLength(2);
    expect(screen.getAllByText('Đang hoàn thiện')).toHaveLength(2);

    const modesGrid = screen.getByRole('region', { name: 'Các chế độ CodeArena' });
    expect(modesGrid.className).toContain('grid-cols-2');
    for (const variant of ['dojo', 'pvp', 'room', 'contest'] as const) {
      const svg = modesGrid.querySelector(`svg[data-artwork-variant="${variant}"]`);
      expect(svg).toBeInTheDocument();
      expect(svg).toHaveAttribute('preserveAspectRatio', 'xMaxYMid slice');
    }
    const dojoCta = screen.getByRole('link', { name: /Vào Dojo/i });
    expect(dojoCta.className).toContain('shadow-[0_4px_0_0_var(--ca-brand-lip)]');
    const contestDockLink = screen.getByRole('link', { name: /Mở trang Kỳ thi/i });
    expect(contestDockLink).toHaveAttribute('href', '/contests');

    // Explanatory copy and redundant index eyebrows stay out of visible Dashboard surfaces
    expect(screen.queryByText(/Phiên đấu thủ/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Sẵn sàng cho lần nộp bài/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Kho bài thuật toán/i)).not.toBeInTheDocument();
    for (const removedEyebrow of ['01 / PRACTICE', '02 / 1VS1', '03 / ROOM', '04 / EVENT']) {
      expect(screen.queryByText(removedEyebrow)).not.toBeInTheDocument();
    }

    // Clicking the Arena mascot cycles independent state/mood without reverting to (idle, neutral)
    const mascotTrigger = screen.getByTestId('arena-mascot-trigger');
    const mascotImg = mascotTrigger.querySelector('[role="img"]');
    expect(mascotImg).toHaveAttribute('data-avatar-state', 'idle');
    expect(mascotImg).toHaveAttribute('data-avatar-mood', 'neutral');
    const expectedSteps = [
      ['idle', 'happy'],
      ['working', 'happy'],
      ['waiting', 'neutral'],
      ['working', 'neutral'],
      ['idle', 'happy'],
    ] as const;
    for (const [expectedState, expectedMood] of expectedSteps) {
      fireEvent.click(mascotTrigger);
      expect(mascotImg).toHaveAttribute('data-avatar-state', expectedState);
      expect(mascotImg).toHaveAttribute('data-avatar-mood', expectedMood);
    }

    // Removed ca-tabular tags stay absent from Dashboard UI
    expect(screen.queryByText(/1520 ELO · Specialist/i)).not.toBeInTheDocument();
    expect(screen.queryByText('1 / 2')).not.toBeInTheDocument();
    expect(screen.queryByText('5 / 5')).not.toBeInTheDocument();

    // PaginationBar (#449) sits beside difficulty filters and fetches page 2 from API
    const paginationNav = screen.getByRole('navigation', {
      name: 'Phân trang bài tập Training Dojo',
    });
    expect(paginationNav).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Trang 2' }));
    expect(await screen.findByRole('link', { name: 'Giải bài Drill Problem 6' })).toHaveAttribute(
      'href',
      '/practice/solve/6'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Trang 1' }));
    expect(await screen.findByRole('link', { name: 'Giải bài Longest Path' })).toHaveAttribute(
      'href',
      '/practice/solve/2'
    );

    // Local search landmark filters Training Dojo rows
    expect(screen.getByRole('search', { name: 'Tìm kiếm và lọc bài tập' })).toBeInTheDocument();
    const searchInput = screen.getByLabelText('Tìm bài tập nhanh');
    fireEvent.change(searchInput, { target: { value: 'Longest' } });
    expect(await screen.findByRole('link', { name: 'Giải bài Longest Path' })).toHaveAttribute(
      'href',
      '/practice/solve/2'
    );
    expect(screen.queryByRole('link', { name: 'Giải bài Two Sum' })).not.toBeInTheDocument();

    // Bookmark toggle persists to localStorage
    const bookmarkBtn = screen.getByRole('button', { name: 'Ghim Longest Path' });
    fireEvent.click(bookmarkBtn);
    expect(readBookmarkedProblemIds()).toEqual([2]);
    expect(localStorage.getItem(BOOKMARKED_PROBLEMS_STORAGE_KEY)).toBe('[2]');

    const heroLinks = screen.getAllByRole('link', { name: /trang giới thiệu/i });
    expect(heroLinks.length).toBeGreaterThanOrEqual(1);
    expect(heroLinks[0]).toHaveAttribute('href', '/hero');
    first.unmount();

    // Visiting /hero directly while authenticated renders the 10-section ArenaHeroPage
    renderWithProviders(<ArenaHeroPage />, '/hero');
    expect(await screen.findByTestId('arena-hero-page')).toBeInTheDocument();
  });

  it('ArenaIdentityCard displays honest local streak data from localStorage without fabricating numbers', async () => {
    localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, 'jwt-arena-test');
    localStorage.setItem('codearena.auth.user', JSON.stringify(AUTH_USER));

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/users/me') {
        return { data: AUTH_USER, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      if (config.url === '/matches/active') {
        return {
          data: { match: null, room: null, serverTime: '2026-12-26T00:00:00Z' },
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          config,
        };
      }
      if (config.url === '/problems') {
        const page: PageResponse<ProblemSummary> = {
          content: [],
          page: 0,
          size: 4,
          totalElements: 0,
          totalPages: 1,
        };
        return { data: page, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    const emptyView = renderWithProviders(<ArenaLandingPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Chuyển sang xem chuỗi ngày streak' }));
    const emptyDock = screen.getByTestId('identity-rank-streak-dock');
    expect(emptyDock).toHaveAttribute('data-streak-active', 'false');
    expect(emptyDock.querySelector('.u379-dock-glow')).toBeNull();
    expect(screen.getByLabelText('Chuỗi 0 ngày liên tiếp')).toHaveAttribute('data-active', 'false');
    expect(screen.queryByRole('link', { name: 'Practice Dojo →' })).not.toBeInTheDocument();
    emptyView.unmount();

    const formatKey = (date: Date) => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const d = String(date.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    };
    const today = new Date();
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    localStorage.setItem(
      LOCAL_STREAK_DAYS_STORAGE_KEY,
      JSON.stringify([formatKey(yesterday), formatKey(today)])
    );

    renderWithProviders(<ArenaLandingPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Chuyển sang xem chuỗi ngày streak' }));
    const activeDock = screen.getByTestId('identity-rank-streak-dock');
    expect(activeDock).toHaveAttribute('data-streak-active', 'true');
    expect(activeDock.querySelector('.u379-dock-glow')).not.toBeNull();
    expect(screen.getByLabelText('Chuỗi 2 ngày liên tiếp')).toHaveAttribute('data-active', 'true');
  });

  it('zero-network and Tensor color guard: growlio sources contain zero external URLs and zero legacy Growlio cream/teal hexes', () => {
    const growlioDir = path.resolve(__dirname, 'growlio');
    const files = fs
      .readdirSync(growlioDir)
      .filter((name) => name.endsWith('.ts') || name.endsWith('.tsx'));

    expect(files.length).toBeGreaterThanOrEqual(10);

    for (const file of files) {
      const raw = fs.readFileSync(path.join(growlioDir, file), 'utf8');
      const stripped = raw
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '')
        .replaceAll('http://www.w3.org/2000/svg', '');

      expect(stripped, `External http(s) URL found in growlio/${file}`).not.toMatch(/https?:\/\//i);
      expect(stripped, `cdn.jiro.build found in growlio/${file}`).not.toContain('cdn.jiro.build');
      expect(stripped, `unsplash.com found in growlio/${file}`).not.toContain('unsplash.com');
      expect(stripped, `fonts.googleapis.com found in growlio/${file}`).not.toContain(
        'fonts.googleapis.com'
      );

      for (const legacyHex of ['#FAFBDC', '#FBFBDC', '#034F46', '#024F46', '#024E47', '#109C75']) {
        expect(
          stripped.toUpperCase(),
          `Legacy Growlio hex ${legacyHex} found in growlio/${file}`
        ).not.toContain(legacyHex);
      }
    }
  });
});
