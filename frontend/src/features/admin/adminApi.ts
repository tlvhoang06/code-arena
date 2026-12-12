import { httpClient } from '@/core/api/httpClient';
import type {
  AddTestCasesRequest,
  AddTestCasesResponse,
  AdminProblemSummary,
  PageResponse,
  ProblemDetail,
  ProblemStatus,
  PublicUserProfile,
  SetterProblemSummary,
  SubmitProblemReviewResponse,
  UpdateProblemStatusResponse,
  UpdateUserLockRequest,
  UpdateUserLockResponse,
  UpsertProblemRequest,
} from '@/core/types/api';

export interface MyProblemsQuery {
  status?: ProblemStatus | '';
  page?: number;
  size?: number;
  sort?: string;
}

export interface AdminProblemsQuery {
  status?: ProblemStatus | '';
  authorId?: number;
  page?: number;
  size?: number;
  sort?: string;
}

export async function fetchMyProblems(
  query: MyProblemsQuery = {}
): Promise<PageResponse<SetterProblemSummary>> {
  const params: Record<string, string | number> = {
    page: query.page ?? 0,
    size: query.size ?? 20,
    sort: query.sort ?? 'updatedAt,desc',
  };
  if (query.status) {
    params.status = query.status;
  }
  const response = await httpClient.get<PageResponse<SetterProblemSummary>>('/problems/mine', {
    params,
  });
  return response.data;
}

export async function fetchProblemDetail(problemId: number): Promise<ProblemDetail> {
  const response = await httpClient.get<ProblemDetail>(`/problems/${problemId}`);
  return response.data;
}

export async function createProblem(payload: UpsertProblemRequest): Promise<ProblemDetail> {
  const response = await httpClient.post<ProblemDetail>('/problems', payload);
  return response.data;
}

export async function updateProblem(
  problemId: number,
  payload: UpsertProblemRequest
): Promise<ProblemDetail> {
  const response = await httpClient.put<ProblemDetail>(`/problems/${problemId}`, payload);
  return response.data;
}

export async function addProblemTestCases(
  problemId: number,
  payload: AddTestCasesRequest
): Promise<AddTestCasesResponse> {
  const response = await httpClient.post<AddTestCasesResponse>(
    `/problems/${problemId}/testcases`,
    payload
  );
  return response.data;
}

export async function submitProblemForReview(
  problemId: number
): Promise<SubmitProblemReviewResponse> {
  const response = await httpClient.post<SubmitProblemReviewResponse>(
    `/problems/${problemId}/submit-review`
  );
  return response.data;
}

export async function fetchAdminProblems(
  query: AdminProblemsQuery = {}
): Promise<PageResponse<AdminProblemSummary>> {
  const params: Record<string, string | number> = {
    page: query.page ?? 0,
    size: query.size ?? 20,
    sort: query.sort ?? 'createdAt,asc',
  };
  if (query.status) {
    params.status = query.status;
  }
  if (typeof query.authorId === 'number' && Number.isFinite(query.authorId)) {
    params.authorId = query.authorId;
  }
  const response = await httpClient.get<PageResponse<AdminProblemSummary>>('/admin/problems', {
    params,
  });
  return response.data;
}

export async function updateProblemStatus(
  problemId: number,
  status: ProblemStatus
): Promise<UpdateProblemStatusResponse> {
  const response = await httpClient.patch<UpdateProblemStatusResponse>(
    `/admin/problems/${problemId}/status`,
    { status }
  );
  return response.data;
}

export async function fetchUserPublicProfile(userId: number): Promise<PublicUserProfile> {
  const response = await httpClient.get<PublicUserProfile>(`/users/${userId}/profile`);
  return response.data;
}

export async function updateAdminUserLock(
  userId: number,
  payload: UpdateUserLockRequest
): Promise<UpdateUserLockResponse> {
  const response = await httpClient.patch<UpdateUserLockResponse>(
    `/admin/users/${userId}/status`,
    payload
  );
  return response.data;
}
