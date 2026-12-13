import { AxiosError, AxiosHeaders, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { httpClient } from '@/core/api/httpClient';
import type {
  CreateSubmissionRequest,
  CreateSubmissionResponse,
  EloHistoryItem,
  LoginResponse,
  PageResponse,
  ProblemDetail,
  ProblemSummary,
  RegisterResponse,
  SubmissionDetail,
  SubmissionSummary,
  UpdateUserProfileRequest,
  UserProfile,
} from '@/core/types/api';
import {
  INITIAL_MOCK_ME_PROFILE,
  INITIAL_MOCK_SUBMISSIONS,
  MOCK_AUTH_USER,
  MOCK_ELO_HISTORY,
  MOCK_PROBLEMS,
  MOCK_PUBLIC_PROFILES,
} from './devMockData';
import { isDevMockApiEnabled } from './devMockState';

let installed = false;

function ok<T>(data: T, config: InternalAxiosRequestConfig, status = 200): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: status === 201 ? 'Created' : status === 202 ? 'Accepted' : 'OK',
    headers: new AxiosHeaders(),
    config,
  };
}

function fail(
  status: number,
  error: string,
  message: string,
  config: InternalAxiosRequestConfig
): never {
  throw new AxiosError(message, 'ERR_BAD_REQUEST', config, undefined, {
    data: {
      timestamp: new Date().toISOString(),
      status,
      error,
      message,
      path: `/api${config.url ?? ''}`,
    },
    status,
    statusText: error,
    headers: new AxiosHeaders(),
    config,
  });
}

function paginate<T>(items: T[], page: number, size: number): PageResponse<T> {
  const safePage = Math.max(0, page);
  const safeSize = Math.max(1, size);
  const start = safePage * safeSize;
  return {
    content: items.slice(start, start + safeSize),
    page: safePage,
    size: safeSize,
    totalElements: items.length,
    totalPages: Math.max(1, Math.ceil(items.length / safeSize)),
  };
}

/**
 * Installs an opt-in DEV-only HTTP adapter in `httpClient`.
 * Always passes `/health` straight through so backend status indicators remain truthful.
 */
export function initDevMockApi(): void {
  if (installed || !import.meta.env.DEV || import.meta.env.MODE === 'test') {
    return;
  }
  installed = true;
  // Sync any ?mock=1 query parameter into sessionStorage immediately on bootstrap
  isDevMockApiEnabled();

  const baseAdapter = httpClient.defaults.adapter as AxiosAdapter;
  let meProfile: UserProfile = { ...INITIAL_MOCK_ME_PROFILE };
  let nextSubmissionId = 800;
  const submissionsMap = new Map<number, SubmissionDetail>(
    INITIAL_MOCK_SUBMISSIONS.map((item) => [item.id, item])
  );
  const pollCounts = new Map<number, number>();

  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = config.url ?? '';
    const method = (config.method ?? 'get').toLowerCase();

    // Never mock /health so AppShell honestly reflects live backend availability
    if (url.endsWith('/health') || !isDevMockApiEnabled()) {
      return baseAdapter(config);
    }

    const params = (config.params ?? {}) as Record<string, unknown>;

    if (url === '/auth/login' && method === 'post') {
      const body = JSON.parse(String(config.data ?? '{}')) as {
        username?: string;
        password?: string;
      };
      if (body.password === 'wrong') {
        fail(401, 'Unauthorized', 'Sai tên đăng nhập hoặc mật khẩu.', config);
      }
      const loginPayload: LoginResponse = {
        accessToken: 'dev-mock-jwt-token',
        tokenType: 'Bearer',
        user: {
          ...MOCK_AUTH_USER,
          username: body.username?.trim() || MOCK_AUTH_USER.username,
          displayName: meProfile.displayName,
        },
      };
      return ok(loginPayload, config);
    }

    if (url === '/auth/register' && method === 'post') {
      const body = JSON.parse(String(config.data ?? '{}')) as {
        username?: string;
        email?: string;
        displayName?: string;
      };
      if (body.username === 'taken') {
        fail(409, 'Conflict', 'Username đã tồn tại.', config);
      }
      const created: RegisterResponse = {
        id: 7,
        username: body.username ?? 'new_coder',
        email: body.email ?? 'new@codearena.dev',
        displayName: body.displayName ?? 'New Coder',
        role: 'CODER',
        eloRating: 1200,
        rankTitle: 'Newbie',
        createdAt: new Date().toISOString(),
      };
      return ok(created, config, 201);
    }

    if (url === '/users/me' && method === 'get') {
      return ok(meProfile, config);
    }

    if (url === '/users/me' && method === 'patch') {
      const patch = JSON.parse(String(config.data ?? '{}')) as UpdateUserProfileRequest;
      let nextAvatarUrl = meProfile.avatarUrl;
      if (patch.avatarUrl !== undefined && patch.avatarUrl !== null) {
        const trimmedAvatarUrl = patch.avatarUrl.trim();
        nextAvatarUrl = trimmedAvatarUrl.length === 0 ? null : trimmedAvatarUrl;
      }
      meProfile = {
        ...meProfile,
        displayName: patch.displayName ?? meProfile.displayName,
        avatarUrl: nextAvatarUrl,
        updatedAt: new Date().toISOString(),
      };
      MOCK_PUBLIC_PROFILES[7] = {
        ...MOCK_PUBLIC_PROFILES[7],
        displayName: meProfile.displayName,
        avatarUrl: meProfile.avatarUrl,
      };
      return ok(meProfile, config);
    }

    if (url === '/users/me/elo-history' && method === 'get') {
      const page = Number(params.page ?? 0);
      const size = Number(params.size ?? 20);
      return ok(paginate<EloHistoryItem>(MOCK_ELO_HISTORY, page, size), config);
    }

    const publicProfileMatch = url.match(/^\/users\/(\d+)\/profile$/);
    if (publicProfileMatch && method === 'get') {
      const userId = Number(publicProfileMatch[1]);
      const found = MOCK_PUBLIC_PROFILES[userId];
      if (!found) {
        fail(404, 'Not Found', `Không tìm thấy người dùng #${userId}.`, config);
      }
      return ok(found, config);
    }

    if (url === '/problems' && method === 'get') {
      const keyword = String(params.keyword ?? '').trim().toLowerCase();
      const difficulty = params.difficulty ? String(params.difficulty) : null;
      const minElo = params.minElo !== undefined ? Number(params.minElo) : null;
      const maxElo = params.maxElo !== undefined ? Number(params.maxElo) : null;
      const sort = String(params.sort ?? 'id,asc');
      const page = Number(params.page ?? 0);
      const size = Number(params.size ?? 20);

      let list: ProblemDetail[] = [...MOCK_PROBLEMS];
      if (keyword) {
        list = list.filter(
          (p) =>
            p.title.toLowerCase().includes(keyword) ||
            p.tags.toLowerCase().includes(keyword)
        );
      }
      if (difficulty) {
        list = list.filter((p) => p.difficulty === difficulty);
      }
      if (minElo !== null && Number.isFinite(minElo)) {
        list = list.filter((p) => p.eloDifficulty >= minElo);
      }
      if (maxElo !== null && Number.isFinite(maxElo)) {
        list = list.filter((p) => p.eloDifficulty <= maxElo);
      }

      const rankOrder = { EASY: 1, MEDIUM: 2, HARD: 3 } as const;
      list.sort((a, b) => {
        switch (sort) {
          case 'eloDifficulty,asc':
            return a.eloDifficulty - b.eloDifficulty;
          case 'eloDifficulty,desc':
            return b.eloDifficulty - a.eloDifficulty;
          case 'difficulty,asc':
            return rankOrder[a.difficulty] - rankOrder[b.difficulty];
          case 'createdAt,desc':
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
          case 'id,asc':
          default:
            return a.id - b.id;
        }
      });

      const summaries: ProblemSummary[] = list.map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        difficulty: p.difficulty,
        eloDifficulty: p.eloDifficulty,
        tags: p.tags,
        timeLimitMs: p.timeLimitMs,
        memoryLimitMb: p.memoryLimitMb,
        status: p.status,
        authorId: p.authorId,
        createdAt: p.createdAt,
      }));
      return ok(paginate(summaries, page, size), config);
    }

    const problemMatch = url.match(/^\/problems\/(\d+)$/);
    if (problemMatch && method === 'get') {
      const id = Number(problemMatch[1]);
      const found = MOCK_PROBLEMS.find((p) => p.id === id);
      if (!found) {
        fail(404, 'Not Found', `Không tìm thấy bài toán #${id}.`, config);
      }
      return ok(found, config);
    }

    if (url === '/submissions' && method === 'post') {
      const req = JSON.parse(String(config.data ?? '{}')) as CreateSubmissionRequest;
      const id = ++nextSubmissionId;
      const now = new Date().toISOString();
      const detail: SubmissionDetail = {
        id,
        userId: 7,
        problemId: req.problemId,
        language: req.language,
        sourceCode: req.sourceCode,
        status: 'QUEUED',
        verdict: null,
        executionTimeMs: null,
        memoryUsedKb: null,
        passedTestCases: 0,
        totalTestCases: 10,
        compileOutput: null,
        errorMessage: null,
        matchId: req.matchId ?? null,
        contestId: req.contestId ?? null,
        submittedAt: now,
        judgedAt: null,
      };
      submissionsMap.set(id, detail);
      pollCounts.set(id, 0);

      const created: CreateSubmissionResponse = {
        id,
        userId: 7,
        problemId: req.problemId,
        language: req.language,
        status: 'QUEUED',
        matchId: req.matchId ?? null,
        contestId: req.contestId ?? null,
        submittedAt: now,
      };
      return ok(created, config, 202);
    }

    if (url === '/submissions/me' && method === 'get') {
      const page = Number(params.page ?? 0);
      const size = Number(params.size ?? 20);
      const summaries: SubmissionSummary[] = Array.from(submissionsMap.values())
        .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
        .map((sub) => ({
          id: sub.id,
          problemId: sub.problemId,
          problemTitle:
            MOCK_PROBLEMS.find((p) => p.id === sub.problemId)?.title ??
            `Bài toán #${sub.problemId}`,
          language: sub.language,
          status: sub.status,
          verdict: sub.verdict,
          executionTimeMs: sub.executionTimeMs,
          memoryUsedKb: sub.memoryUsedKb,
          matchId: sub.matchId,
          contestId: sub.contestId,
          submittedAt: sub.submittedAt,
        }));
      return ok(paginate(summaries, page, size), config);
    }

    const subMatch = url.match(/^\/submissions\/(\d+)$/);
    if (subMatch && method === 'get') {
      const id = Number(subMatch[1]);
      const current = submissionsMap.get(id);
      if (!current) {
        fail(404, 'Not Found', `Không tìm thấy submission #${id}.`, config);
      }

      if (current.status === 'QUEUED' || current.status === 'RUNNING') {
        const count = (pollCounts.get(id) ?? 0) + 1;
        pollCounts.set(id, count);
        if (count === 1) {
          const updated: SubmissionDetail = {
            ...current,
            status: 'RUNNING',
            passedTestCases: 4,
          };
          submissionsMap.set(id, updated);
          return ok(updated, config);
        }

        const isCe = current.sourceCode.includes('CE_TEST');
        const finished: SubmissionDetail = {
          ...current,
          status: 'COMPLETED',
          verdict: isCe ? 'COMPILATION_ERROR' : 'ACCEPTED',
          executionTimeMs: isCe ? null : 38,
          memoryUsedKb: isCe ? null : 1920,
          passedTestCases: isCe ? 0 : 10,
          totalTestCases: 10,
          compileOutput: isCe ? "main.cpp:4: error: mock compile error triggered by CE_TEST" : null,
          judgedAt: new Date().toISOString(),
        };
        submissionsMap.set(id, finished);
        return ok(finished, config);
      }

      return ok(current, config);
    }

    return baseAdapter(config);
  };
}
