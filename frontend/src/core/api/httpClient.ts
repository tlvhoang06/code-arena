import axios, { type AxiosError } from 'axios';
import { env } from '@/core/env';
import type { ApiErrorResponse, HealthResponse } from '@/core/types/api';

export type { HealthResponse };

export interface ApiClientErrorOptions {
  status: number;
  error: string;
  message: string;
  path: string;
  timestamp: string;
  isNetworkError: boolean;
}

/**
 * Normalized API/network error thrown by {@link httpClient} interceptors.
 */
export class ApiClientError extends Error {
  readonly status: number;
  readonly error: string;
  readonly path: string;
  readonly timestamp: string;
  readonly isNetworkError: boolean;

  constructor(options: ApiClientErrorOptions) {
    super(options.message);
    this.name = 'ApiClientError';
    this.status = options.status;
    this.error = options.error;
    this.path = options.path;
    this.timestamp = options.timestamp;
    this.isNetworkError = options.isNetworkError;
    Object.setPrototypeOf(this, ApiClientError.prototype);
  }
}

export interface AuthHandlers {
  getAccessToken: () => string | null;
  onUnauthorized: (err: ApiClientError) => void;
  onAccountLocked: (message: string, err: ApiClientError) => void;
}

let activeAuthHandlers: AuthHandlers | null = null;

/**
 * Registers token-lookup and global 401/403-lock handlers for {@link httpClient}.
 * Returns an unsubscribe callback that restores no-op behavior if still active.
 */
export function registerAuthHandlers(handlers: AuthHandlers): () => void {
  activeAuthHandlers = handlers;
  return () => {
    if (activeAuthHandlers === handlers) {
      activeAuthHandlers = null;
    }
  };
}

function isPublicAuthEndpoint(url?: string): boolean {
  if (!url) {
    return false;
  }
  const cleanPath = url.split(/[?#]/)[0];
  return (
    cleanPath.endsWith('/auth/login') || cleanPath.endsWith('/auth/register')
  );
}

function readStringField(
  record: Record<string, unknown>,
  key: string
): string | undefined {
  const value = record[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function normalizeAxiosError(error: AxiosError<unknown>): ApiClientError {
  const response = error.response;
  const isNetworkError = !response;
  const rawData = response?.data;
  const data =
    typeof rawData === 'object' && rawData !== null && !Array.isArray(rawData)
      ? (rawData as Partial<Record<keyof ApiErrorResponse, unknown>>)
      : undefined;

  const status =
    typeof data?.status === 'number'
      ? data.status
      : (response?.status ?? 0);

  const errorLabel =
    (data ? readStringField(data, 'error') : undefined) ??
    (response?.statusText || (isNetworkError ? 'Network Error' : 'Error'));

  const message =
    (data ? readStringField(data, 'message') : undefined) ??
    (error.message || 'Request failed');

  const path =
    (data ? readStringField(data, 'path') : undefined) ??
    (error.config?.url ?? '');

  const timestamp =
    (data ? readStringField(data, 'timestamp') : undefined) ??
    new Date().toISOString();

  return new ApiClientError({
    status,
    error: errorLabel,
    message,
    path,
    timestamp,
    isNetworkError,
  });
}

export const httpClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

httpClient.interceptors.request.use((config) => {
  const token = activeAuthHandlers?.getAccessToken();
  if (token) {
    if (typeof config.headers?.set === 'function') {
      config.headers.set('Authorization', `Bearer ${token}`);
    } else if (config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

httpClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (error instanceof ApiClientError) {
      return Promise.reject(error);
    }

    const clientError = axios.isAxiosError(error)
      ? normalizeAxiosError(error)
      : new ApiClientError({
          status: 0,
          error: 'Unexpected Error',
          message:
            error instanceof Error ? error.message : 'An unexpected error occurred',
          path: '',
          timestamp: new Date().toISOString(),
          isNetworkError: false,
        });

    const requestUrl = axios.isAxiosError(error) ? error.config?.url : undefined;

    if (clientError.status === 401 && !isPublicAuthEndpoint(requestUrl)) {
      activeAuthHandlers?.onUnauthorized(clientError);
    } else if (
      clientError.status === 403 &&
      clientError.message.startsWith('Account is locked')
    ) {
      activeAuthHandlers?.onAccountLocked(clientError.message, clientError);
    }

    return Promise.reject(clientError);
  }
);

/**
 * Fetches backend health metadata via the shared Axios {@link httpClient}.
 */
export async function fetchHealth(): Promise<HealthResponse> {
  const response = await httpClient.get<HealthResponse>('/health');
  return response.data;
}
