/**
 * Data access for the contest screens. Uses in-memory mock data until the backend
 * exists; set `VITE_CONTEST_MOCK=false` to call the real endpoints instead.
 */
import { ApiClientError, httpClient } from '@/core/api/httpClient';
import type {
  ContestDetail,
  ContestRegistrationResponse,
  ContestStatus,
  ContestSummary,
  CreateSubmissionRequest,
  CreateSubmissionResponse,
  PageResponse,
} from '@/core/types/api';
import {
  mockFetchContest,
  mockFetchContests,
  mockRegisterContest,
  mockSubmit,
} from './mockContests';

export const isContestMock = import.meta.env.VITE_CONTEST_MOCK !== 'false';

export async function fetchContests(query: {
  status: ContestStatus;
  page: number;
  size: number;
}): Promise<PageResponse<ContestSummary>> {
  // Upcoming contests read best soonest-first; the others newest-first.
  const sort = query.status === 'UPCOMING' ? 'startTime,asc' : 'startTime,desc';
  if (isContestMock) {
    return mockFetchContests({ ...query, sort });
  }
  const response = await httpClient.get<PageResponse<ContestSummary>>('/contests', {
    params: { ...query, sort },
  });
  return response.data;
}

export async function fetchContest(id: number): Promise<ContestDetail> {
  if (isContestMock) {
    return mockFetchContest(id);
  }
  const response = await httpClient.get<ContestDetail>(`/contests/${id}`);
  return response.data;
}

export async function registerContest(id: number): Promise<ContestRegistrationResponse> {
  if (isContestMock) {
    return mockRegisterContest(id);
  }
  const response = await httpClient.post<ContestRegistrationResponse>(
    `/contests/${id}/register`
  );
  return response.data;
}

export async function submitContestSolution(
  request: CreateSubmissionRequest & { contestId: number }
): Promise<CreateSubmissionResponse> {
  if (isContestMock) {
    return mockSubmit(request);
  }
  const response = await httpClient.post<CreateSubmissionResponse>('/submissions', request);
  return response.data;
}

export function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiClientError ? error.message : fallback;
}
