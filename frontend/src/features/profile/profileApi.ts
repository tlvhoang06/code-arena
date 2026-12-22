import { httpClient } from '@/core/api/httpClient';
import type {
  EloHistoryItem,
  PageResponse,
  PublicUserProfile,
  UpdateUserProfileRequest,
  UserProfile,
} from '@/core/types/api';

export interface EloHistoryQuery {
  page?: number;
  size?: number;
  sort?: string;
}

/**
 * Fetches the currently authenticated user's private profile (`GET /api/users/me`).
 */
export async function getMyProfile(): Promise<UserProfile> {
  const response = await httpClient.get<UserProfile>('/users/me');
  return response.data;
}

/**
 * Updates `displayName` and/or `avatarUrl` for the current user (`PATCH /api/users/me`).
 */
export async function updateMyProfile(
  payload: UpdateUserProfileRequest
): Promise<UserProfile> {
  const response = await httpClient.patch<UserProfile>('/users/me', payload);
  return response.data;
}

/**
 * Fetches a user's public profile and recent match history (`GET /api/users/{id}/profile`).
 */
export async function getPublicProfile(userId: number): Promise<PublicUserProfile> {
  const response = await httpClient.get<PublicUserProfile>(`/users/${userId}/profile`);
  return response.data;
}

/**
 * Fetches paginated ELO changes for the authenticated user (`GET /api/users/me/elo-history`).
 */
export async function getMyEloHistory(
  params: EloHistoryQuery = {}
): Promise<PageResponse<EloHistoryItem>> {
  const { page = 0, size = 20, sort = 'createdAt,desc' } = params;
  const response = await httpClient.get<PageResponse<EloHistoryItem>>('/users/me/elo-history', {
    params: { page, size, sort },
  });
  return response.data;
}

/**
 * Parses a positive integer user ID from route params; returns `null` when malformed.
 */
export function parsePositiveUserId(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw)) {
    return null;
  }
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}
