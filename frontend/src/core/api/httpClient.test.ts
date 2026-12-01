import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiClientError,
  fetchHealth,
  httpClient,
  registerAuthHandlers,
} from '@/core/api/httpClient';
import type { ApiErrorResponse, HealthResponse } from '@/core/types/api';

describe('httpClient', () => {
  const originalAdapter = httpClient.defaults.adapter;
  let cleanupAuthHandlers: (() => void) | null = null;

  beforeEach(() => {
    cleanupAuthHandlers = null;
  });

  afterEach(() => {
    cleanupAuthHandlers?.();
    httpClient.defaults.adapter = originalAdapter;
    vi.restoreAllMocks();
  });

  it('attaches Authorization Bearer header when getAccessToken returns a token', async () => {
    let capturedHeaders: Record<string, unknown> | undefined;

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      capturedHeaders = config.headers.toJSON();
      return {
        data: { ok: true },
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        config,
      };
    };

    cleanupAuthHandlers = registerAuthHandlers({
      getAccessToken: () => 'jwt-token-123',
      onUnauthorized: vi.fn(),
      onAccountLocked: vi.fn(),
    });

    await httpClient.get('/users/me');

    expect(capturedHeaders?.Authorization).toBe('Bearer jwt-token-123');
  });

  it('parses ApiErrorResponse fields into ApiClientError', async () => {
    const apiError: ApiErrorResponse = {
      timestamp: '2026-12-01T10:00:00Z',
      status: 409,
      error: 'Conflict',
      message: 'User already has an active match',
      path: '/api/matches/queue/join',
    };

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      throw new AxiosError(
        'Request failed with status code 409',
        AxiosError.ERR_BAD_REQUEST,
        config,
        undefined,
        {
          data: apiError,
          status: 409,
          statusText: 'Conflict',
          headers: new AxiosHeaders(),
          config,
        }
      );
    };

    await expect(httpClient.post('/matches/queue/join')).rejects.toSatisfy(
      (err: unknown) => {
        expect(err).toBeInstanceOf(ApiClientError);
        const clientErr = err as ApiClientError;
        expect(clientErr.status).toBe(409);
        expect(clientErr.error).toBe('Conflict');
        expect(clientErr.message).toBe('User already has an active match');
        expect(clientErr.path).toBe('/api/matches/queue/join');
        expect(clientErr.timestamp).toBe('2026-12-01T10:00:00Z');
        expect(clientErr.isNetworkError).toBe(false);
        return true;
      }
    );
  });

  it('normalizes network errors and non-JSON HTML gateway errors into ApiClientError without crashing', async () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
    };

    await expect(httpClient.get('/problems')).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(ApiClientError);
      const clientErr = err as ApiClientError;
      expect(clientErr.isNetworkError).toBe(true);
      expect(clientErr.status).toBe(0);
      expect(clientErr.error).toBe('Network Error');
      expect(clientErr.message).toContain('Network');
      expect(clientErr.path).toBe('/problems');
      expect(typeof clientErr.timestamp).toBe('string');
      return true;
    });

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      throw new AxiosError(
        'Request failed with status code 502',
        AxiosError.ERR_BAD_RESPONSE,
        config,
        undefined,
        {
          data: '<html><body><h1>502 Bad Gateway</h1></body></html>',
          status: 502,
          statusText: 'Bad Gateway',
          headers: new AxiosHeaders({ 'content-type': 'text/html' }),
          config,
        }
      );
    };

    await expect(httpClient.get('/problems')).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(ApiClientError);
      const clientErr = err as ApiClientError;
      expect(clientErr.isNetworkError).toBe(false);
      expect(clientErr.status).toBe(502);
      expect(clientErr.error).toBe('Bad Gateway');
      expect(clientErr.message).toBe('Request failed with status code 502');
      expect(clientErr.path).toBe('/problems');
      return true;
    });
  });

  it('invokes onUnauthorized on 401 for protected endpoints, but skips onUnauthorized for /auth/login', async () => {
    const onUnauthorized = vi.fn();
    cleanupAuthHandlers = registerAuthHandlers({
      getAccessToken: () => 'expired-jwt',
      onUnauthorized,
      onAccountLocked: vi.fn(),
    });

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      throw new AxiosError(
        'Request failed with status code 401',
        AxiosError.ERR_BAD_REQUEST,
        config,
        undefined,
        {
          data: {
            timestamp: '2026-12-01T10:00:00Z',
            status: 401,
            error: 'Unauthorized',
            message: 'Invalid credentials',
            path: '/api/auth/login',
          } satisfies ApiErrorResponse,
          status: 401,
          statusText: 'Unauthorized',
          headers: new AxiosHeaders(),
          config,
        }
      );
    };

    await expect(
      httpClient.post('/auth/login', { username: 'a', password: 'b' })
    ).rejects.toBeInstanceOf(ApiClientError);
    expect(onUnauthorized).not.toHaveBeenCalled();

    await expect(
      httpClient.post('auth/login', { username: 'a', password: 'b' })
    ).rejects.toBeInstanceOf(ApiClientError);
    expect(onUnauthorized).not.toHaveBeenCalled();

    await expect(
      httpClient.post('/auth/login/', { username: 'a', password: 'b' })
    ).rejects.toBeInstanceOf(ApiClientError);
    expect(onUnauthorized).not.toHaveBeenCalled();

    await expect(
      httpClient.post('/auth/register', { username: 'a', password: 'b' })
    ).rejects.toBeInstanceOf(ApiClientError);
    expect(onUnauthorized).not.toHaveBeenCalled();

    await expect(
      httpClient.post('auth/register/', { username: 'a', password: 'b' })
    ).rejects.toBeInstanceOf(ApiClientError);
    expect(onUnauthorized).not.toHaveBeenCalled();

    await expect(httpClient.get('/users/me')).rejects.toBeInstanceOf(ApiClientError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(onUnauthorized.mock.calls[0][0]).toBeInstanceOf(ApiClientError);
  });

  it('invokes onAccountLocked on 403 when message starts with "Account is locked", and does NOT invoke it for generic RBAC 403', async () => {
    const onAccountLocked = vi.fn();
    cleanupAuthHandlers = registerAuthHandlers({
      getAccessToken: () => 'valid-jwt',
      onUnauthorized: vi.fn(),
      onAccountLocked,
    });

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const isRbac = config.url === '/admin/problems';
      throw new AxiosError(
        'Request failed with status code 403',
        AxiosError.ERR_BAD_REQUEST,
        config,
        undefined,
        {
          data: {
            timestamp: '2026-12-01T10:00:00Z',
            status: 403,
            error: 'Forbidden',
            message: isRbac
              ? 'Access is denied'
              : 'Account is locked: Violation of rules',
            path: isRbac ? '/api/admin/problems' : '/api/users/me',
          } satisfies ApiErrorResponse,
          status: 403,
          statusText: 'Forbidden',
          headers: new AxiosHeaders(),
          config,
        }
      );
    };

    await expect(httpClient.get('/admin/problems')).rejects.toBeInstanceOf(ApiClientError);
    expect(onAccountLocked).not.toHaveBeenCalled();

    await expect(httpClient.get('/users/me')).rejects.toBeInstanceOf(ApiClientError);
    expect(onAccountLocked).toHaveBeenCalledTimes(1);
    expect(onAccountLocked.mock.calls[0][0]).toBe('Account is locked: Violation of rules');
    expect(onAccountLocked.mock.calls[0][1]).toBeInstanceOf(ApiClientError);
  });

  it('fetchHealth returns HealthResponse from GET /health', async () => {
    const expected: HealthResponse = {
      status: 'UP',
      service: 'codearena-backend',
      sandbox: 'go-judge',
      version: '0.1.0',
    };

    let requestedUrl: string | undefined;
    let requestedMethod: string | undefined;

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      requestedUrl = config.url;
      requestedMethod = config.method;
      return {
        data: expected,
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        config,
      };
    };

    const result = await fetchHealth();

    expect(requestedMethod?.toUpperCase()).toBe('GET');
    expect(requestedUrl).toBe('/health');
    expect(result).toEqual(expected);
  });
});
