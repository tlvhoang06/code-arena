import { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { httpClient } from '@/core/api/httpClient';
import { ACCESS_TOKEN_STORAGE_KEY, AuthProvider } from '@/core/auth';
import { ThemeProvider } from '@/core/theme/ThemeProvider';
import type { AuthUser, PageResponse, ProblemSummary } from '@/core/types/api';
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
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

describe('ArenaLandingPage (Guest Hero vs Authenticated Magazine Dashboard)', () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
    localStorage.clear();
  });

  it('renders 6-section ArenaHeroPage on / for unauthenticated visitors and supports interactive FAQ + RoomCode', () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => ({
      data: {},
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders(),
      config,
    });

    renderWithProviders(<ArenaLandingPage />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/CodeArena/i);
    expect(screen.queryByTestId('magazine-layout')).not.toBeInTheDocument();
    expect(screen.getByText('Luyện tập (Practice Dojo)')).toBeInTheDocument();
    expect(screen.getByText('Đấu trường Solo Ranked 1vs1')).toBeInTheDocument();
    expect(screen.getByText('Phòng riêng (Private Room)')).toBeInTheDocument();
    expect(screen.getByText('Contest & Leaderboard')).toBeInTheDocument();

    // Interactive FAQ switch
    fireEvent.click(
      screen.getByRole('button', { name: /Phòng riêng \(Private Room\) có bị cày ELO gian lận không/i })
    );
    expect(screen.getByText(/mặc định ở chế độ Unranked/i)).toBeInTheDocument();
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
    expect(screen.getAllByRole('link', { name: /trang giới thiệu/i }).length).toBeGreaterThanOrEqual(1);
    first.unmount();

    // Visiting /hero directly while authenticated renders Hero + link back to /arena
    renderWithProviders(<ArenaHeroPage />, '/hero');
    expect(await screen.findByRole('link', { name: /mở dashboard arena/i })).toHaveAttribute(
      'href',
      '/arena'
    );
  });
});
