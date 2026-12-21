/**
 * Data for the home page highlights. The problem list is a real endpoint
 * (`GET /api/problems`, contract §5.1); a dev mock session has no token, so it
 * gets sample rows instead.
 */
import { httpClient } from '@/core/api/httpClient';
import type { PageResponse, ProblemDifficulty, ProblemSummary } from '@/core/types/api';

export type RecentProblem = Pick<
  ProblemSummary,
  'id' | 'title' | 'difficulty' | 'eloDifficulty' | 'createdAt'
>;

const DAY_MS = 86_400_000;

function sampleProblems(): RecentProblem[] {
  const rows: [number, string, ProblemDifficulty, number][] = [
    [15, 'Đường đi ngắn nhất', 'HARD', 1800],
    [14, 'Dãy con tăng dài nhất', 'MEDIUM', 1400],
    [13, 'Ngoặc hợp lệ', 'EASY', 950],
    [12, 'Binary Search', 'EASY', 900],
    [11, 'Cái túi', 'MEDIUM', 1500],
  ];
  return rows.map(([id, title, difficulty, eloDifficulty], index) => ({
    id,
    title,
    difficulty,
    eloDifficulty,
    createdAt: new Date(Date.now() - (index + 1) * DAY_MS).toISOString(),
  }));
}

/** Newest published problems. The API has no publish date, so this sorts by `createdAt`. */
export async function fetchRecentProblems(isSample: boolean): Promise<RecentProblem[]> {
  if (isSample) {
    return sampleProblems();
  }
  const response = await httpClient.get<PageResponse<ProblemSummary>>('/problems', {
    params: { page: 0, size: 5, sort: 'createdAt,desc' },
  });
  return response.data.content ?? [];
}
