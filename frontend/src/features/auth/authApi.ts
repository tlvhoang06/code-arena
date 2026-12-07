import { httpClient } from '@/core/api/httpClient';
import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
} from '@/core/types/api';

/**
 * Authenticates a user with username + password via `POST /api/auth/login`.
 */
export async function loginWithPassword(payload: LoginRequest): Promise<LoginResponse> {
  const response = await httpClient.post<LoginResponse>('/auth/login', payload);
  return response.data;
}

/**
 * Registers a new CODER account via `POST /api/auth/register`.
 */
export async function registerAccount(payload: RegisterRequest): Promise<RegisterResponse> {
  const response = await httpClient.post<RegisterResponse>('/auth/register', payload);
  return response.data;
}

/**
 * Validates that a `?redirect=` target is an internal app-relative path and never open-redirects.
 */
export function resolveSafeRedirect(rawRedirect: string | null): string {
  if (!rawRedirect || !rawRedirect.startsWith('/') || rawRedirect.startsWith('//')) {
    return '/';
  }
  if (/^\/[a-z][a-z0-9+.-]*:/i.test(rawRedirect)) {
    return '/';
  }
  return rawRedirect;
}
