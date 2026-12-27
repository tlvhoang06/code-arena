import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@monaco-editor/react', () => ({
  default: ({
    value,
    onChange,
    options,
  }: {
    value?: string;
    onChange?: (val: string | undefined) => void;
    options?: { readOnly?: boolean };
  }) => (
    <textarea
      aria-label="Code editor"
      value={value ?? ''}
      readOnly={options?.readOnly}
      onChange={(e) => onChange?.(e.target.value)}
    />
  ),
  loader: {
    config: vi.fn(),
  },
}));

vi.mock('monaco-editor', () => ({
  default: {},
}));

vi.mock('monaco-editor/editor/editor.worker?worker', () => ({
  default: class MockMonacoWorker {},
}));

import { httpClient } from '@/core/api/httpClient';
import { ACCESS_TOKEN_STORAGE_KEY, AuthProvider } from '@/core/auth';
import { ThemeProvider } from '@/core/theme/ThemeProvider';
import type {
  AuthUser,
  MatchDetail,
  ProblemDetail,
  SubmissionDetail,
} from '@/core/types/api';
import { Toaster, TooltipProvider } from '@/shared/ui';
import { MatchWorkspacePage } from './MatchWorkspacePage';

const AUTH_USER: AuthUser = {
  id: 10,
  username: 'quang_duel',
  displayName: 'Quang Nguyen',
  role: 'CODER',
  eloRating: 1520,
  rankTitle: 'Specialist',
};

const PROBLEM_FIXTURE: ProblemDetail = {
  id: 5,
  slug: 'two-sum',
  title: 'Two Sum',
  description: 'Tìm hai chỉ số sao cho tổng bằng target.',
  inputFormat: 'n và target',
  outputFormat: 'i và j',
  constraintsText: '2 <= n <= 10^5',
  sampleInput: '4 9\n2 7 11 15',
  sampleOutput: '0 1',
  difficulty: 'EASY',
  eloDifficulty: 1200,
  tags: 'Arrays',
  timeLimitMs: 1000,
  memoryLimitMb: 256,
  status: 'PUBLISHED',
  authorId: 1,
  approvedBy: 1,
  approvedAt: '2026-12-01T00:00:00Z',
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  sampleTestCases: [
    {
      id: 1,
      orderIndex: 1,
      inputData: '4 9\n2 7 11 15',
      expectedOutput: '0 1',
      isSample: true,
      points: 0,
    },
  ],
};

function makeMatch(overrides: Partial<MatchDetail> = {}): MatchDetail {
  return {
    id: 42,
    mode: 'SOLO_RANKED',
    isRanked: true,
    status: 'IN_PROGRESS',
    playerA: {
      id: 10,
      displayName: 'Quang Nguyen',
      eloRating: 1520,
      eloBefore: 1520,
      isReady: true,
    },
    playerB: {
      id: 22,
      displayName: 'Minh Khôi',
      eloRating: 1545,
      eloBefore: 1545,
      isReady: true,
    },
    problemId: 5,
    privateRoomId: null,
    winnerId: null,
    outcome: null,
    eloApplied: false,
    durationSeconds: 1800,
    readyDeadlineAt: null,
    startedAt: new Date(Date.now() - 20_000).toISOString(),
    endedAt: null,
    createdAt: new Date(Date.now() - 30_000).toISOString(),
    ...overrides,
  };
}

function okResponse<T>(data: T, config: InternalAxiosRequestConfig) {
  return {
    data,
    status: 200,
    statusText: 'OK',
    headers: new AxiosHeaders(),
    config,
  };
}

function renderMatch(initialEntry = '/matches/42') {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <TooltipProvider>
          <MemoryRouter initialEntries={[initialEntry]}>
            <Routes>
              <Route path="/matches/:matchId" element={<MatchWorkspacePage />} />
              <Route
                path="/matches/:matchId/turn-based"
                element={<div>Turn Based Route</div>}
              />
              <Route path="/" element={<div>Arena Home</div>} />
            </Routes>
          </MemoryRouter>
          <Toaster />
        </TooltipProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

describe('MatchWorkspacePage — 1vs1 Realtime Battle & ELO Result Modal (Tab 2)', () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, 'jwt-match-test');
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders single-header WorkspaceShell with zero mascot during active duel, opponent strip, and exit confirmation dialog', async () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/users/me') return okResponse(AUTH_USER, config);
      if (config.url === '/matches/42') return okResponse(makeMatch(), config);
      if (config.url === '/matches/42/heartbeat') {
        return okResponse(
          { matchId: 42, userId: 10, serverTime: new Date().toISOString() },
          config
        );
      }
      if (config.url === '/problems/5') return okResponse(PROBLEM_FIXTURE, config);
      if (config.url === '/submissions/me') {
        return okResponse(
          { content: [], page: 0, size: 50, totalElements: 0, totalPages: 1 },
          config
        );
      }
      return okResponse({}, config);
    };

    const { container } = renderMatch();

    expect(await screen.findByRole('heading', { name: 'Two Sum' })).toBeInTheDocument();
    expect(container.querySelectorAll('header')).toHaveLength(1);
    expect(screen.getByLabelText(/Thời gian trận đấu/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Trạng thái hai đấu thủ')).toBeInTheDocument();
    expect(screen.getByText('Minh Khôi')).toBeInTheDocument();
    expect(screen.getByText('Đang thi đấu')).toBeInTheDocument();
    // 0% Mascot rule during active coding/battle
    expect(screen.queryByLabelText(/CodeArena mascot/i)).not.toBeInTheDocument();

    // Clicking Thoát during IN_PROGRESS prompts confirmation instead of leaving abruptly
    fireEvent.click(screen.getByRole('button', { name: /Thoát/i }));
    expect(await screen.findByText('Rời khỏi phòng đấu?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ở lại thi đấu/i }));
    expect(screen.queryByText('Rời khỏi phòng đấu?')).not.toBeInTheDocument();
  });

  it('reports tab-leave LEAVE/RETURN on visibilitychange and surfaces syncLost banner on heartbeat failure', async () => {
    const actions: string[] = [];
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/users/me') return okResponse(AUTH_USER, config);
      if (config.url === '/matches/42') return okResponse(makeMatch(), config);
      if (config.url === '/matches/42/heartbeat') {
        throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
      }
      if (config.url === '/matches/42/tab-leave') {
        const body = JSON.parse(String(config.data ?? '{}')) as { action: string };
        actions.push(body.action);
        return okResponse(
          { matchId: 42, userId: 10, action: body.action, serverTime: new Date().toISOString() },
          config
        );
      }
      if (config.url === '/problems/5') return okResponse(PROBLEM_FIXTURE, config);
      if (config.url === '/submissions/me') {
        return okResponse(
          { content: [], page: 0, size: 50, totalElements: 0, totalPages: 1 },
          config
        );
      }
      return okResponse({}, config);
    };

    renderMatch();
    await screen.findByRole('heading', { name: 'Two Sum' });

    expect(await screen.findByText(/Mất kết nối tới máy chủ/i)).toBeInTheDocument();

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'hidden',
    });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(await screen.findByText(/Bạn vừa rời khỏi tab thi đấu/i)).toBeInTheDocument();

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
    document.dispatchEvent(new Event('visibilitychange'));

    await waitFor(() => {
      expect(actions).toEqual(['LEAVE', 'RETURN']);
    });
  });

  it('submits solution with matchId, renders JudgeProgressBar, and opens Victory MatchResultModal with elo-history fallback', async () => {
    let finished = false;
    let submittedMatchId: number | null = null;

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/users/me') return okResponse(AUTH_USER, config);
      if (config.url === '/matches/42') {
        return okResponse(
          finished
            ? makeMatch({
                status: 'FINISHED',
                winnerId: 10,
                outcome: 'PLAYER_A_WIN',
                eloApplied: true,
                endedAt: new Date().toISOString(),
              })
            : makeMatch(),
          config
        );
      }
      if (config.url === '/matches/42/heartbeat') {
        return okResponse(
          { matchId: 42, userId: 10, serverTime: new Date().toISOString() },
          config
        );
      }
      if (config.url === '/problems/5') return okResponse(PROBLEM_FIXTURE, config);
      if (config.url === '/submissions/me') {
        return okResponse(
          { content: [], page: 0, size: 50, totalElements: 0, totalPages: 1 },
          config
        );
      }
      if (config.url === '/submissions' && config.method === 'post') {
        const body = JSON.parse(String(config.data ?? '{}')) as { matchId?: number };
        submittedMatchId = body.matchId ?? null;
        return okResponse(
          {
            id: 700,
            userId: 10,
            problemId: 5,
            language: 'CPP17',
            status: 'QUEUED',
            matchId: 42,
            contestId: null,
            submittedAt: new Date().toISOString(),
          },
          config
        );
      }
      if (config.url === '/submissions/700') {
        finished = true;
        const detail: SubmissionDetail = {
          id: 700,
          userId: 10,
          problemId: 5,
          language: 'CPP17',
          sourceCode: 'int main(){}',
          status: 'COMPLETED',
          verdict: 'ACCEPTED',
          executionTimeMs: 22,
          memoryUsedKb: 3100,
          passedTestCases: 10,
          totalTestCases: 10,
          compileOutput: null,
          errorMessage: null,
          matchId: 42,
          contestId: null,
          submittedAt: new Date().toISOString(),
          judgedAt: new Date().toISOString(),
        };
        return okResponse(detail, config);
      }
      if (config.url === '/users/me/elo-history') {
        return okResponse(
          {
            content: [
              {
                id: 901,
                matchId: 42,
                eloBefore: 1520,
                eloAfter: 1536,
                eloDelta: 16,
                createdAt: new Date().toISOString(),
              },
            ],
            page: 0,
            size: 20,
            totalElements: 1,
            totalPages: 1,
          },
          config
        );
      }
      return okResponse({}, config);
    };

    renderMatch();
    await screen.findByRole('heading', { name: 'Two Sum' });

    fireEvent.click(screen.getByRole('button', { name: /Nộp bài/i }));

    await waitFor(() => {
      expect(submittedMatchId).toBe(42);
    });
    expect(await screen.findByText('Submission #700')).toBeInTheDocument();
    expect(await screen.findByText('Chiến thắng!', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(await screen.findByLabelText(/ELO mới 1536, thay đổi \+16/i)).toBeInTheDocument();
    expect(screen.getByText('1520 → 1536')).toBeInTheDocument();
  });

  it('shows wrong-mode redirect for TURN_BASED matches and handles 403/404 errors cleanly', async () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/users/me') return okResponse(AUTH_USER, config);
      if (config.url === '/matches/42') {
        return okResponse(makeMatch({ mode: 'TURN_BASED' }), config);
      }
      if (config.url === '/matches/403') {
        throw new AxiosError('Forbidden', 'ERR_BAD_REQUEST', config, undefined, {
          data: {
            timestamp: new Date().toISOString(),
            status: 403,
            error: 'Forbidden',
            message: 'Not a participant',
            path: '/api/matches/403',
          },
          status: 403,
          statusText: 'Forbidden',
          headers: new AxiosHeaders(),
          config,
        });
      }
      if (config.url === '/submissions/me') {
        return okResponse(
          { content: [], page: 0, size: 50, totalElements: 0, totalPages: 1 },
          config
        );
      }
      return okResponse({}, config);
    };

    const view = renderMatch('/matches/42');
    expect(await screen.findByText('Đây là trận Turn-based')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Mở phòng Turn-based/i })).toHaveAttribute(
      'href',
      '/matches/42/turn-based'
    );
    view.unmount();

    renderMatch('/matches/403');
    expect(await screen.findByText('Bạn không tham gia trận đấu này')).toBeInTheDocument();
  });
});
