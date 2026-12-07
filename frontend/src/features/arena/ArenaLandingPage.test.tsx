import fs from 'node:fs';
import path from 'node:path';
import { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { httpClient } from '@/core/api/httpClient';
import { ACCESS_TOKEN_STORAGE_KEY, AuthProvider } from '@/core/auth';
import { ThemeProvider } from '@/core/theme/ThemeProvider';
import type { AuthUser, PageResponse, ProblemSummary } from '@/core/types/api';
import { getLanguageConfig } from '@/features/practice/languageTemplates';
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

  it('renders 10-section ArenaHeroPage on / for guests with zero duplicate <header>, interactive FAQ, and zero external media elements', () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => ({
      data: {},
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders(),
      config,
    });

    const { container } = renderWithProviders(<ArenaLandingPage />);

    expect(screen.getByTestId('arena-hero-page')).toBeInTheDocument();
    expect(screen.queryByTestId('magazine-layout')).not.toBeInTheDocument();

    const h1Headings = screen.getAllByRole('heading', { level: 1 });
    expect(h1Headings[0]).toHaveTextContent(/Turn social media into real business growth/i);
    expect(screen.getByText('About us')).toBeInTheDocument();
    expect(screen.getByText('Our Services')).toBeInTheDocument();
    expect(screen.getAllByText('Velora').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Why Choose Us')).toBeInTheDocument();
    expect(screen.getByText('Our Process')).toBeInTheDocument();
    expect(screen.getByText('Pricing')).toBeInTheDocument();
    expect(screen.getByText('Testimonials')).toBeInTheDocument();
    expect(screen.getByText('FAQ')).toBeInTheDocument();
    expect(h1Headings[h1Headings.length - 1]).toHaveTextContent(/Don’t Hesitate to Reach Out/i);

    // AppShell provides the sole <header>; HeaderGrowlio must not emit a second one.
    expect(container.querySelectorAll('header')).toHaveLength(0);
    expect(container.querySelector('#about')).toBeInTheDocument();
    expect(container.querySelector('#services')).toBeInTheDocument();
    expect(container.querySelector('#process')).toBeInTheDocument();
    expect(container.querySelector('#faq')).toBeInTheDocument();

    const faqQuestion = screen.getByText('Which social platforms do you work with?');
    fireEvent.click(faqQuestion);
    expect(container.querySelector('.answer-text')).toHaveTextContent(
      /Instagram, TikTok, LinkedIn, Facebook, X \(Twitter\), and Pinterest/i
    );

    expect(container.querySelectorAll('img')).toHaveLength(0);
    expect(container.querySelectorAll('video')).toHaveLength(0);
  });

  it('switches / to full-width MagazineLayout Dashboard for authenticated users and keeps /hero accessible', async () => {
    localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, 'jwt-arena-test');
    localStorage.setItem('codearena.auth.user', JSON.stringify(AUTH_USER));

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/users/me') {
        return { data: AUTH_USER, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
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

    const first = renderWithProviders(<ArenaLandingPage />);
    expect(await screen.findByTestId('magazine-layout')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByLabelText('ELO 1520')).toBeInTheDocument();
    });
    // P0-3: No duplicate navSlot or technical boilerplate; starter-only drafts do not trigger Continue CTA
    expect(screen.queryByText('Điều hướng nhanh')).not.toBeInTheDocument();
    expect(screen.queryByText(/65,536 bytes UTF-8/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /luyện tập ngay/i })).toHaveAttribute('href', '/practice');
    expect(screen.getByText('Đang mở')).toBeInTheDocument();
    expect(screen.getAllByText('Đang hoàn thiện').length).toBe(3);
    const heroLinks = screen.getAllByRole('link', { name: /trang giới thiệu/i });
    expect(heroLinks.length).toBeGreaterThanOrEqual(1);
    expect(heroLinks[0]).toHaveAttribute('href', '/hero');
    first.unmount();

    // Visiting /hero directly while authenticated renders the 10-section ArenaHeroPage
    renderWithProviders(<ArenaHeroPage />, '/hero');
    expect(await screen.findByTestId('arena-hero-page')).toBeInTheDocument();
  });

  it('Dashboard Spotlight ignores starter-only drafts and prioritizes active local drafts (P0-3)', async () => {
    localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, 'jwt-arena-test');
    localStorage.setItem('codearena.auth.user', JSON.stringify(AUTH_USER));

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/users/me') {
        return { data: AUTH_USER, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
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

    // Starter-only or whitespace drafts must NOT show "Tiếp tục giải"
    localStorage.setItem('codearena_draft_v1_9_CPP17', getLanguageConfig('CPP17').starterCode);
    localStorage.setItem('codearena_draft_v1_10_JAVA17', '   \n  ');
    const starterOnly = renderWithProviders(<ArenaLandingPage />);
    expect(await screen.findByRole('link', { name: /luyện tập ngay/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /tiếp tục giải/i })).not.toBeInTheDocument();
    starterOnly.unmount();

    // Meaningful local draft prioritizes "Tiếp tục giải #ID" in Spotlight
    localStorage.setItem('codearena_draft_v1_42_PYTHON3', 'print(sum(map(int, input().split())))');
    renderWithProviders(<ArenaLandingPage />);
    expect(await screen.findByRole('link', { name: /tiếp tục giải #42/i })).toHaveAttribute(
      'href',
      '/practice/solve/42'
    );
    expect(screen.getByText('ĐANG VIẾT DỞ')).toBeInTheDocument();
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
