import { httpClient } from '@/core/api/httpClient';
import type {
  CreateSubmissionRequest,
  CreateSubmissionResponse,
  PageResponse,
  ProblemDetail,
  ProblemDifficulty,
  ProblemSummary,
  SubmissionDetail,
  SubmissionSummary,
} from '@/core/types/api';

export const BOOKMARKED_PROBLEMS_STORAGE_KEY = 'codearena_bookmarked_problems';

/**
 * Strictly whitelisted problem sort keys matching `docs/api-contract.md` §1.4 & §5.1.
 */
export const PROBLEM_SORT_OPTIONS = [
  { value: 'id,asc', label: 'ID tăng dần' },
  { value: 'eloDifficulty,asc', label: 'ELO thấp → cao' },
  { value: 'eloDifficulty,desc', label: 'ELO cao → thấp' },
  { value: 'difficulty,asc', label: 'Độ khó tăng dần' },
  { value: 'createdAt,desc', label: 'Mới nhất' },
] as const;

export type ProblemSortOption = (typeof PROBLEM_SORT_OPTIONS)[number]['value'];

const VALID_SORT_SET = new Set<string>(PROBLEM_SORT_OPTIONS.map((opt) => opt.value));

export function normalizeProblemSort(sort?: string): ProblemSortOption {
  if (sort && VALID_SORT_SET.has(sort)) {
    return sort as ProblemSortOption;
  }
  return 'id,asc';
}

export interface ProblemListQuery {
  page?: number;
  size?: number;
  sort?: ProblemSortOption;
  difficulty?: ProblemDifficulty;
  minElo?: number;
  maxElo?: number;
  keyword?: string;
}

/**
 * Fetches paginated published problems (`GET /api/problems`) using whitelisted sort & optional filters.
 */
export async function listProblems(
  query: ProblemListQuery = {}
): Promise<PageResponse<ProblemSummary>> {
  const params: Record<string, string | number> = {
    page: query.page ?? 0,
    size: query.size ?? 20,
    sort: normalizeProblemSort(query.sort),
  };

  if (query.difficulty) {
    params.difficulty = query.difficulty;
  }
  if (typeof query.minElo === 'number' && Number.isFinite(query.minElo)) {
    params.minElo = query.minElo;
  }
  if (typeof query.maxElo === 'number' && Number.isFinite(query.maxElo)) {
    params.maxElo = query.maxElo;
  }
  if (query.keyword && query.keyword.trim().length > 0) {
    params.keyword = query.keyword.trim();
  }

  const response = await httpClient.get<PageResponse<ProblemSummary>>('/problems', {
    params,
  });
  return response.data;
}

/**
 * Fetches full problem detail including sample test cases (`GET /api/problems/{id}`).
 */
export async function getProblemDetail(problemId: number): Promise<ProblemDetail> {
  const response = await httpClient.get<ProblemDetail>(`/problems/${problemId}`);
  return response.data;
}

/**
 * Submits code for async judging (`POST /api/submissions`, returns HTTP 202 `QUEUED`).
 */
export async function createSubmission(
  payload: CreateSubmissionRequest
): Promise<CreateSubmissionResponse> {
  const response = await httpClient.post<CreateSubmissionResponse>('/submissions', payload);
  return response.data;
}

/**
 * Fetches submission verdict & source details (`GET /api/submissions/{id}`).
 */
export async function getSubmissionDetail(submissionId: number): Promise<SubmissionDetail> {
  const response = await httpClient.get<SubmissionDetail>(`/submissions/${submissionId}`);
  return response.data;
}

/**
 * Fetches the authenticated user's submissions (`GET /api/submissions/me`).
 */
export async function listMySubmissions(params: {
  page?: number;
  size?: number;
  sort?: string;
} = {}): Promise<PageResponse<SubmissionSummary>> {
  const response = await httpClient.get<PageResponse<SubmissionSummary>>('/submissions/me', {
    params: {
      page: params.page ?? 0,
      size: params.size ?? 20,
      sort: params.sort ?? 'submittedAt,desc',
    },
  });
  return response.data;
}

/**
 * Parses a positive integer problem ID from route params; returns `null` when invalid.
 */
export function parsePositiveProblemId(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw)) {
    return null;
  }
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

/**
 * Reads bookmarked problem IDs from `localStorage` safely.
 */
export function readBookmarkedProblemIds(): number[] {
  try {
    const raw = localStorage.getItem(BOOKMARKED_PROBLEMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is number => typeof item === 'number' && Number.isSafeInteger(item) && item > 0
    );
  } catch {
    return [];
  }
}

/**
 * Writes bookmarked problem IDs to `localStorage` cleanly.
 */
export function writeBookmarkedProblemIds(ids: number[]): void {
  try {
    localStorage.setItem(BOOKMARKED_PROBLEMS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}
