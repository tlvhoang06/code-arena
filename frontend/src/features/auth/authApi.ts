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

/**
 * Extracts a safe redirect path from query params or router `location.state.from`.
 */
export function extractRawRedirect(
  searchRedirect: string | null,
  locationState: unknown
): string | null {
  if (searchRedirect) {
    return searchRedirect;
  }
  if (locationState && typeof locationState === 'object' && 'from' in locationState) {
    const fromVal = (locationState as { from?: unknown }).from;
    if (typeof fromVal === 'string' && fromVal.startsWith('/')) {
      return fromVal;
    }
    if (fromVal && typeof fromVal === 'object' && 'pathname' in fromVal) {
      const loc = fromVal as { pathname?: unknown; search?: unknown; hash?: unknown };
      if (typeof loc.pathname === 'string') {
        return `${loc.pathname}${typeof loc.search === 'string' ? loc.search : ''}${typeof loc.hash === 'string' ? loc.hash : ''}`;
      }
    }
  }
  return null;
}

/**
 * Builds a concise Vietnamese context banner message explaining why the user was routed to Auth.
 */
export function buildAuthContextMessage(
  mode: 'login' | 'register',
  rawRedirect: string | null,
  locationState: unknown
): string | null {
  const safeTarget = resolveSafeRedirect(rawRedirect);
  if (rawRedirect && safeTarget !== '/') {
    return mode === 'login'
      ? `Vui lòng đăng nhập để tiếp tục truy cập ${safeTarget}.`
      : `Tạo tài khoản mới để tiếp tục truy cập ${safeTarget}.`;
  }

  const fromMarker =
    locationState && typeof locationState === 'object' && 'from' in locationState
      ? (locationState as { from?: unknown }).from
      : null;

  if (fromMarker === 'hero') {
    return mode === 'login'
      ? 'Đăng nhập để bước vào CodeArena và bắt đầu luyện tập.'
      : 'Tạo tài khoản CodeArena miễn phí để luyện tập và thi đấu ELO.';
  }

  return null;
}
