import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { httpClient } from '@/core/api/httpClient';
import { ACCESS_TOKEN_STORAGE_KEY, AuthProvider } from '@/core/auth';
import { ThemeProvider } from '@/core/theme/ThemeProvider';
import type { AuthUser, MatchDetail, PageResponse, ProblemSummary } from '@/core/types/api';
import { TooltipProvider } from '@/shared/ui';
import { ArenaDashboardPage } from './ArenaDashboardPage';

const AUTH_USER: AuthUser = {
  id: 10,
  username: 'quang_arena',
  displayName: 'Quang Nguyen',
  role: 'CODER',
  eloRating: 1520,
  rankTitle: 'Specialist',
};

const EMPTY_PROBLEMS: PageResponse<ProblemSummary> = {
  content: [],
  page: 0,
  size: 5,
  totalElements: 0,
  totalPages: 1,
};

function okResponse<T>(data: T, config: InternalAxiosRequestConfig) {
  return {
    data,
    status: 200,
    statusText: 'OK',
    headers: new AxiosHeaders(),
    config,
  };
}

function makeReadyDetail(overrides: Partial<MatchDetail> = {}): MatchDetail {
  return {
    id: 42,
    mode: 'SOLO_RANKED',
    isRanked: true,
    status: 'READY',
    playerA: {
      id: 10,
      displayName: 'Quang Nguyen',
      eloRating: 1520,
      eloBefore: 1520,
      isReady: false,
    },
    playerB: {
      id: 22,
      displayName: 'Minh Khôi',
      eloRating: 1545,
      eloBefore: 1545,
      isReady: false,
    },
    problemId: null,
    privateRoomId: null,
    winnerId: null,
    outcome: null,
    eloApplied: false,
    durationSeconds: 1800,
    readyDeadlineAt: new Date(Date.now() + 15000).toISOString(),
    startedAt: null,
    endedAt: null,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

function renderDashboard() {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <TooltipProvider>
          <MemoryRouter initialEntries={['/']}>
            <Routes>
              <Route path="/" element={<ArenaDashboardPage />} />
              <Route path="/matches/:matchId" element={<div>Match Room Entered</div>} />
              <Route path="/rooms/:roomCode" element={<div>Room Lobby Entered</div>} />
              <Route path="/practice" element={<div>Practice</div>} />
              <Route path="/contests" element={<div>Contests</div>} />
              <Route path="/leaderboard" element={<div>Leaderboard</div>} />
              <Route path="/profile" element={<div>Profile</div>} />
              <Route path="/hero" element={<div>Hero</div>} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

describe('Arena matchmaking cockpit & Match Found 15s modal (Tab 1)', () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, 'jwt-mm-test');
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('opens MatchmakingRadar modal in 1 click and cancels queue via DELETE /matches/queue/leave', async () => {
    const calls: string[] = [];

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      calls.push(`${(config.method ?? 'get').toUpperCase()} ${config.url}`);
      if (config.url === '/users/me') return okResponse(AUTH_USER, config);
      if (config.url === '/problems') return okResponse(EMPTY_PROBLEMS, config);
      if (config.url === '/matches/active') {
        return okResponse({ match: null, room: null, serverTime: new Date().toISOString() }, config);
      }
      if (config.url === '/matches/queue/join') {
        return okResponse(
          {
            queueId: 77,
            userId: 10,
            eloRating: 1520,
            currentTolerance: 100,
            status: 'SEARCHING',
            joinedAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 180000).toISOString(),
          },
          config
        );
      }
      if (config.url === '/matches/queue/leave') {
        return okResponse({ message: 'Left queue', userId: 10 }, config);
      }
      if (config.url === '/matches/queue/status') {
        return okResponse(
          {
            inQueue: true,
            queueId: 77,
            eloRating: 1520,
            currentTolerance: 100,
            status: 'SEARCHING',
            waitedSeconds: 2,
          },
          config
        );
      }
      return okResponse({}, config);
    };

    renderDashboard();
    const joinBtn = await screen.findByRole('button', { name: /Tìm trận 1vs1/i });
    fireEvent.click(joinBtn);

    expect(await screen.findByText('Đang tìm đối thủ 1vs1')).toBeInTheDocument();
    expect(screen.getByText(/ELO 1520 ±100/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Hủy tìm trận/i }));

    await waitFor(() => {
      expect(calls).toContain('DELETE /matches/queue/leave');
      expect(screen.queryByText('Đang tìm đối thủ 1vs1')).not.toBeInTheDocument();
    });
  });

  it('fetches opponent detail on immediate MATCHED response, confirms ready, and navigates to /matches/42', async () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/users/me') return okResponse(AUTH_USER, config);
      if (config.url === '/problems') return okResponse(EMPTY_PROBLEMS, config);
      if (config.url === '/matches/active') {
        return okResponse({ match: null, room: null, serverTime: new Date().toISOString() }, config);
      }
      if (config.url === '/matches/queue/join') {
        return okResponse(
          {
            queueId: 88,
            userId: 10,
            eloRating: 1520,
            currentTolerance: 100,
            status: 'MATCHED',
            joinedAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 180000).toISOString(),
            matchId: 42,
          },
          config
        );
      }
      if (config.url === '/matches/42') {
        return okResponse(makeReadyDetail(), config);
      }
      if (config.url === '/matches/42/ready') {
        return okResponse(
          {
            matchId: 42,
            userId: 10,
            ready: true,
            bothReady: true,
            readyDeadlineAt: new Date(Date.now() + 12000).toISOString(),
          },
          config
        );
      }
      return okResponse({}, config);
    };

    renderDashboard();
    fireEvent.click(await screen.findByRole('button', { name: /Tìm trận 1vs1/i }));

    expect(await screen.findByText('Đã tìm thấy đối thủ!')).toBeInTheDocument();
    expect(await screen.findByText('Minh Khôi')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Từ chối/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Sẵn sàng!/i }));
    expect(await screen.findByText('Match Room Entered')).toBeInTheDocument();
  });

  it('handles 409 Ready Timeout cancellation and offers requeue', async () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/users/me') return okResponse(AUTH_USER, config);
      if (config.url === '/problems') return okResponse(EMPTY_PROBLEMS, config);
      if (config.url === '/matches/active') {
        return okResponse({ match: null, room: null, serverTime: new Date().toISOString() }, config);
      }
      if (config.url === '/matches/queue/join') {
        return okResponse(
          {
            queueId: 89,
            userId: 10,
            eloRating: 1520,
            currentTolerance: 100,
            status: 'MATCHED',
            joinedAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 180000).toISOString(),
            matchId: 42,
          },
          config
        );
      }
      if (config.url === '/matches/42') {
        return okResponse(makeReadyDetail(), config);
      }
      if (config.url === '/matches/42/ready') {
        throw new AxiosError('Ready check has expired', 'ERR_BAD_REQUEST', config, undefined, {
          data: {
            timestamp: new Date().toISOString(),
            status: 409,
            error: 'Conflict',
            message: 'Ready check has expired',
            path: '/api/matches/42/ready',
          },
          status: 409,
          statusText: 'Conflict',
          headers: new AxiosHeaders(),
          config,
        });
      }
      return okResponse({}, config);
    };

    renderDashboard();
    fireEvent.click(await screen.findByRole('button', { name: /Tìm trận 1vs1/i }));
    await screen.findByText('Minh Khôi');

    fireEvent.click(screen.getByRole('button', { name: /Sẵn sàng!/i }));
    expect(await screen.findByText('Trận đấu đã bị hủy')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tìm trận lại/i })).toBeInTheDocument();
  });

  it('recovers IN_PROGRESS match banner from GET /matches/active on load and handles 409 on join', async () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/users/me') return okResponse(AUTH_USER, config);
      if (config.url === '/problems') return okResponse(EMPTY_PROBLEMS, config);
      if (config.url === '/matches/active') {
        return okResponse(
          {
            match: {
              id: 55,
              mode: 'SOLO_RANKED',
              isRanked: true,
              status: 'IN_PROGRESS',
              opponent: { id: 33, displayName: 'Hoàng Nam', eloRating: 1500 },
              problemId: 3,
              readyDeadlineAt: null,
              startedAt: new Date().toISOString(),
              serverEndTime: new Date(Date.now() + 900000).toISOString(),
            },
            room: null,
            serverTime: new Date().toISOString(),
          },
          config
        );
      }
      if (config.url === '/matches/queue/join') {
        throw new AxiosError('User already has an active match', 'ERR_BAD_REQUEST', config, undefined, {
          data: {
            timestamp: new Date().toISOString(),
            status: 409,
            error: 'Conflict',
            message: 'User already has an active match',
            path: '/api/matches/queue/join',
          },
          status: 409,
          statusText: 'Conflict',
          headers: new AxiosHeaders(),
          config,
        });
      }
      return okResponse({}, config);
    };

    renderDashboard();
    expect(await screen.findByText(/Bạn đang có trận đấu 1vs1 chưa kết thúc/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Quay lại trận #55/i })).toHaveAttribute(
      'href',
      '/matches/55'
    );

    fireEvent.click(screen.getByRole('button', { name: /Tìm trận 1vs1/i }));
    expect(await screen.findByText('Không thể tìm trận')).toBeInTheDocument();
    expect(screen.getByText(/User already has an active match/i)).toBeInTheDocument();
  });

  it('auto-opens MatchFoundDialog on load when GET /matches/active reports a READY match', async () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/users/me') return okResponse(AUTH_USER, config);
      if (config.url === '/problems') return okResponse(EMPTY_PROBLEMS, config);
      if (config.url === '/matches/active') {
        return okResponse(
          {
            match: {
              id: 42,
              mode: 'SOLO_RANKED',
              isRanked: true,
              status: 'READY',
              opponent: { id: 22, displayName: 'Minh Khôi', eloRating: 1545 },
              problemId: null,
              readyDeadlineAt: new Date(Date.now() + 14000).toISOString(),
              startedAt: null,
              serverEndTime: null,
            },
            room: null,
            serverTime: new Date().toISOString(),
          },
          config
        );
      }
      if (config.url === '/matches/42') {
        return okResponse(makeReadyDetail(), config);
      }
      return okResponse({}, config);
    };

    renderDashboard();
    expect(await screen.findByText('Đã tìm thấy đối thủ!')).toBeInTheDocument();
    expect(screen.getByText('Minh Khôi')).toBeInTheDocument();
  });
});
