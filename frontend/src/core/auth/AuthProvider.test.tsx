import { useEffect, useState } from 'react';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { httpClient } from '@/core/api/httpClient';
import type { ApiErrorResponse, AuthUser, LoginResponse, UserRole } from '@/core/types/api';
import {
  AuthProvider,
  DevRoleSwitcher,
  InPlaceReauthDialog,
  RequireAuth,
  RequireRole,
  useAuth,
} from '@/core/auth';

const TOKEN_KEY = 'codearena.accessToken';

const MOCK_CODER: AuthUser = {
  id: 1,
  username: 'coder_a',
  displayName: 'Coder A',
  role: 'CODER',
  eloRating: 1350,
  rankTitle: 'Apprentice',
};

function makeAxiosErrorResponse(
  config: InternalAxiosRequestConfig,
  status: number,
  statusText: string,
  payload: ApiErrorResponse
): AxiosError {
  return new AxiosError(
    `Request failed with status code ${status}`,
    AxiosError.ERR_BAD_REQUEST,
    config,
    undefined,
    {
      data: payload,
      status,
      statusText,
      headers: new AxiosHeaders(),
      config,
    }
  );
}

function AuthStatusInspector() {
  const auth = useAuth();
  return (
    <div>
      <span data-testid="auth-status">{auth.status}</span>
      <span data-testid="auth-token">{auth.accessToken ?? 'null'}</span>
      <span data-testid="auth-username">{auth.user?.username ?? 'none'}</span>
      <span data-testid="auth-role">{auth.user?.role ?? 'none'}</span>
      <span data-testid="auth-notice">{auth.sessionNotice ?? 'none'}</span>
      <span data-testid="auth-expired-in-place">{String(auth.sessionExpiredInPlace)}</span>
      <span data-testid="auth-dev-mock">{String(auth.isDevMockSession)}</span>
      <button type="button" onClick={() => void auth.logout()}>
        Trigger Logout
      </button>
    </div>
  );
}

function LoginLocationEcho() {
  const location = useLocation();
  return (
    <div data-testid="login-page">
      {location.pathname}
      {location.search}
    </div>
  );
}

describe('AuthProvider, RouteGuards, InPlaceReauthDialog & DevRoleSwitcher', () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('hydrates user via GET /users/me when token exists in localStorage', async () => {
    localStorage.setItem(TOKEN_KEY, 'valid-jwt-token');

    let capturedAuthHeader: unknown;
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      capturedAuthHeader = config.headers.toJSON().Authorization;
      if (config.url === '/users/me' && config.method?.toLowerCase() === 'get') {
        return {
          data: {
            ...MOCK_CODER,
            email: 'coder_a@example.com',
            avatarUrl: null,
            winsCount: 10,
            lossesCount: 2,
            drawsCount: 1,
            isLocked: false,
            lockedReason: null,
            createdAt: '2026-10-01T00:00:00Z',
            updatedAt: '2026-12-01T00:00:00Z',
          },
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          config,
        };
      }
      throw new Error(`Unexpected request: ${config.method} ${config.url}`);
    };

    render(
      <MemoryRouter>
        <AuthProvider>
          <AuthStatusInspector />
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated');
    });

    expect(capturedAuthHeader).toBe('Bearer valid-jwt-token');
    expect(screen.getByTestId('auth-token')).toHaveTextContent('valid-jwt-token');
    expect(screen.getByTestId('auth-username')).toHaveTextContent('coder_a');
    expect(screen.getByTestId('auth-role')).toHaveTextContent('CODER');
    expect(localStorage.getItem(TOKEN_KEY)).toBe('valid-jwt-token');
  });

  it('preserves accessToken in localStorage and exits loading to unauthenticated gracefully when GET /users/me fails with network error (backend offline)', async () => {
    localStorage.setItem(TOKEN_KEY, 'persisted-offline-token');

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
    };

    render(
      <MemoryRouter>
        <AuthProvider>
          <AuthStatusInspector />
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('unauthenticated');
    });

    expect(screen.getByTestId('auth-username')).toHaveTextContent('none');
    expect(localStorage.getItem(TOKEN_KEY)).toBe('persisted-offline-token');
  });

  it('clears token and sets sessionNotice when account is locked (403 Account is locked)', async () => {
    localStorage.setItem(TOKEN_KEY, 'locked-user-token');

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      throw makeAxiosErrorResponse(config, 403, 'Forbidden', {
        timestamp: '2026-12-01T10:00:00Z',
        status: 403,
        error: 'Forbidden',
        message: 'Account is locked: Violation of rules',
        path: '/api/users/me',
      });
    };

    render(
      <MemoryRouter>
        <AuthProvider>
          <AuthStatusInspector />
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('unauthenticated');
    });

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(screen.getByTestId('auth-token')).toHaveTextContent('null');
    expect(screen.getByTestId('auth-notice')).toHaveTextContent(
      'Account is locked: Violation of rules'
    );
  });

  it('logout calls POST /auth/logout best-effort and clears local session even if request fails', async () => {
    localStorage.setItem(TOKEN_KEY, 'active-token');

    let logoutCalls = 0;
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/users/me') {
        return {
          data: MOCK_CODER,
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          config,
        };
      }
      if (config.url === '/auth/logout' && config.method?.toLowerCase() === 'post') {
        logoutCalls += 1;
        throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
      }
      throw new Error(`Unexpected request: ${config.method} ${config.url}`);
    };

    render(
      <MemoryRouter>
        <AuthProvider>
          <AuthStatusInspector />
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated');
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Trigger Logout' }));
    });

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('unauthenticated');
    });

    expect(logoutCalls).toBe(1);
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(screen.getByTestId('auth-token')).toHaveTextContent('null');
    expect(screen.getByTestId('auth-username')).toHaveTextContent('none');
  });

  it('RequireAuth renders LoadingState while status is loading without premature redirect', async () => {
    localStorage.setItem(TOKEN_KEY, 'slow-hydration-token');

    let resolveMe: (() => void) | null = null;
    httpClient.defaults.adapter = (config: InternalAxiosRequestConfig) =>
      new Promise((resolve) => {
        resolveMe = () =>
          resolve({
            data: MOCK_CODER,
            status: 200,
            statusText: 'OK',
            headers: new AxiosHeaders(),
            config,
          });
      });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <Routes>
            <Route
              path="/dashboard"
              element={
                <RequireAuth>
                  <div data-testid="protected-content">Dashboard Content</div>
                </RequireAuth>
              }
            />
            <Route path="/login" element={<LoginLocationEcho />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole('status')).toHaveTextContent('Đang xác thực phiên...');
    expect(screen.queryByTestId('login-page')).not.toBeInTheDocument();
    expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();

    await waitFor(() => {
      expect(resolveMe).not.toBeNull();
    });

    await act(async () => {
      resolveMe?.();
    });

    await waitFor(() => {
      expect(screen.getByTestId('protected-content')).toBeInTheDocument();
    });
  });

  it('RequireAuth redirects unauthenticated user to /login?redirect=<path> when not in workspace', async () => {
    render(
      <MemoryRouter initialEntries={['/contests?tab=active']}>
        <AuthProvider>
          <Routes>
            <Route
              path="/contests"
              element={
                <RequireAuth>
                  <div data-testid="protected-content">Contests</div>
                </RequireAuth>
              }
            />
            <Route path="/login" element={<LoginLocationEcho />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('login-page')).toBeInTheDocument();
    });

    expect(screen.getByTestId('login-page')).toHaveTextContent(
      `/login?redirect=${encodeURIComponent('/contests?tab=active')}`
    );
  });

  it('RequireAuth keeps children mounted when 401 occurs inside WorkspaceShell (sessionExpiredInPlace = true)', async () => {
    localStorage.setItem(TOKEN_KEY, 'workspace-token');

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/users/me') {
        return {
          data: MOCK_CODER,
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          config,
        };
      }
      if (config.url === '/submissions') {
        throw makeAxiosErrorResponse(config, 401, 'Unauthorized', {
          timestamp: '2026-12-01T10:05:00Z',
          status: 401,
          error: 'Unauthorized',
          message: 'JWT expired',
          path: '/api/submissions',
        });
      }
      throw new Error(`Unexpected request: ${config.url}`);
    };

    function MockWorkspace() {
      const { setIsInWorkspace, sessionExpiredInPlace } = useAuth();
      const [draftCode, setDraftCode] = useState('int main() { return 0; }');

      useEffect(() => {
        setIsInWorkspace(true);
        return () => setIsInWorkspace(false);
      }, [setIsInWorkspace]);

      return (
        <div data-testid="workspace-tree">
          <textarea
            aria-label="Draft code"
            value={draftCode}
            onChange={(e) => setDraftCode(e.target.value)}
          />
          <span data-testid="workspace-expired">{String(sessionExpiredInPlace)}</span>
          <button
            type="button"
            onClick={() => {
              void httpClient.post('/submissions', { sourceCode: draftCode }).catch(() => {});
            }}
          >
            Submit Solution
          </button>
        </div>
      );
    }

    render(
      <MemoryRouter initialEntries={['/practice/two-sum']}>
        <AuthProvider>
          <Routes>
            <Route
              path="/practice/:slug"
              element={
                <RequireAuth>
                  <MockWorkspace />
                </RequireAuth>
              }
            />
            <Route path="/login" element={<LoginLocationEcho />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('workspace-tree')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Draft code'), {
      target: { value: 'int main() { return 42; }' },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Submit Solution' }));
    });

    await waitFor(() => {
      expect(screen.getByTestId('workspace-expired')).toHaveTextContent('true');
    });

    expect(screen.getByTestId('workspace-tree')).toBeInTheDocument();
    expect(screen.getByLabelText('Draft code')).toHaveValue('int main() { return 42; }');
    expect(screen.queryByTestId('login-page')).not.toBeInTheDocument();
  });

  it('InPlaceReauthDialog submits POST /auth/login, restores token, and clears sessionExpiredInPlace without losing mounted workspace state', async () => {
    localStorage.setItem(TOKEN_KEY, 'expired-workspace-token');

    let loginPayload: unknown = null;
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/users/me') {
        return {
          data: MOCK_CODER,
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          config,
        };
      }
      if (config.url === '/submissions') {
        throw makeAxiosErrorResponse(config, 401, 'Unauthorized', {
          timestamp: '2026-12-01T10:05:00Z',
          status: 401,
          error: 'Unauthorized',
          message: 'JWT expired',
          path: '/api/submissions',
        });
      }
      if (config.url === '/auth/login' && config.method?.toLowerCase() === 'post') {
        loginPayload = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
        const response: LoginResponse = {
          accessToken: 'fresh-reauth-jwt',
          tokenType: 'Bearer',
          user: MOCK_CODER,
        };
        return {
          data: response,
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          config,
        };
      }
      throw new Error(`Unexpected request: ${config.url}`);
    };

    function WorkspaceWithDialog() {
      const { setIsInWorkspace, sessionExpiredInPlace, accessToken, status } = useAuth();
      const [code, setCode] = useState('print("hello")');

      useEffect(() => {
        setIsInWorkspace(true);
        return () => setIsInWorkspace(false);
      }, [setIsInWorkspace]);

      return (
        <div>
          <textarea
            aria-label="Workspace editor"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <span data-testid="reauth-status">{status}</span>
          <span data-testid="reauth-token">{accessToken ?? 'null'}</span>
          <span data-testid="reauth-expired">{String(sessionExpiredInPlace)}</span>
          <button
            type="button"
            onClick={() => {
              void httpClient.post('/submissions', { sourceCode: code }).catch(() => {});
            }}
          >
            Trigger 401
          </button>
          <InPlaceReauthDialog
            open={sessionExpiredInPlace}
            onOpenChange={() => {}}
          />
        </div>
      );
    }

    render(
      <MemoryRouter initialEntries={['/match/99']}>
        <AuthProvider>
          <RequireAuth>
            <WorkspaceWithDialog />
          </RequireAuth>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('reauth-status')).toHaveTextContent('authenticated');
    });

    fireEvent.change(screen.getByLabelText('Workspace editor'), {
      target: { value: 'print("unsaved-match-code")' },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Trigger 401' }));
    });

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    const passwordInput = screen.getByLabelText(/Mật khẩu/i);
    fireEvent.change(passwordInput, { target: { value: 'Secure123' } });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Đăng nhập lại/i }));
    });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(loginPayload).toEqual({ username: 'coder_a', password: 'Secure123' });
    expect(screen.getByTestId('reauth-status')).toHaveTextContent('authenticated');
    expect(screen.getByTestId('reauth-token')).toHaveTextContent('fresh-reauth-jwt');
    expect(screen.getByTestId('reauth-expired')).toHaveTextContent('false');
    expect(localStorage.getItem(TOKEN_KEY)).toBe('fresh-reauth-jwt');
    expect(screen.getByLabelText('Workspace editor')).toHaveValue('print("unsaved-match-code")');
  });

  it('DevRoleSwitcher keeps accessToken null with isDevMockSession true (does not overwrite localStorage token or trigger onUnauthorized loop)', async () => {
    localStorage.setItem(TOKEN_KEY, 'real-saved-token');

    let lastAuthHeader: unknown = 'unset';
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      lastAuthHeader = config.headers.toJSON().Authorization;
      if (config.url === '/users/me') {
        return {
          data: MOCK_CODER,
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          config,
        };
      }
      if (config.url === '/protected-check') {
        throw makeAxiosErrorResponse(config, 401, 'Unauthorized', {
          timestamp: '2026-12-01T10:10:00Z',
          status: 401,
          error: 'Unauthorized',
          message: 'No JWT provided',
          path: '/api/protected-check',
        });
      }
      throw new Error(`Unexpected request: ${config.url}`);
    };

    render(
      <MemoryRouter>
        <AuthProvider>
          <AuthStatusInspector />
          <DevRoleSwitcher />
          <button
            type="button"
            onClick={() => {
              void httpClient.get('/protected-check').catch(() => {});
            }}
          >
            Probe Protected Endpoint
          </button>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated');
    });

    fireEvent.click(screen.getByRole('button', { name: 'ADMIN' }));

    expect(screen.getByTestId('auth-dev-mock')).toHaveTextContent('true');
    expect(screen.getByTestId('auth-token')).toHaveTextContent('null');
    expect(screen.getByTestId('auth-role')).toHaveTextContent('ADMIN');
    expect(localStorage.getItem(TOKEN_KEY)).toBe('real-saved-token');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Probe Protected Endpoint' }));
    });

    expect(lastAuthHeader).toBeUndefined();
    expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated');
    expect(screen.getByTestId('auth-expired-in-place')).toHaveTextContent('false');
    expect(screen.getByTestId('auth-role')).toHaveTextContent('ADMIN');
    expect(localStorage.getItem(TOKEN_KEY)).toBe('real-saved-token');
  });

  it('RequireRole allows matching role for all 4 roles (CODER, SETTER, ORGANIZER, ADMIN) and renders 403 ErrorState when unauthorized', async () => {
    const roles: UserRole[] = ['CODER', 'SETTER', 'ORGANIZER', 'ADMIN'];

    for (const role of roles) {
      localStorage.setItem(TOKEN_KEY, `token-${role}`);
      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => ({
        data: { ...MOCK_CODER, role },
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        config,
      });

      const { unmount } = render(
        <MemoryRouter>
          <AuthProvider>
            <RequireRole roles={[role]}>
              <div data-testid={`allowed-${role}`}>Allowed {role}</div>
            </RequireRole>
          </AuthProvider>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByTestId(`allowed-${role}`)).toBeInTheDocument();
      });

      unmount();
    }

    localStorage.setItem(TOKEN_KEY, 'token-coder');
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => ({
      data: { ...MOCK_CODER, role: 'CODER' },
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders(),
      config,
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <RequireRole roles={['ADMIN']}>
            <div data-testid="admin-only">Admin Secret</div>
          </RequireRole>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    expect(screen.getByRole('alert')).toHaveTextContent(/403/);
    expect(screen.queryByTestId('admin-only')).not.toBeInTheDocument();
  });

  it('unmounting WorkspaceShell after 401 clears sessionExpiredInPlace and user so RequireAuth and RequireRole redirect to /login', async () => {
    localStorage.setItem(TOKEN_KEY, 'workspace-expired-token');

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/users/me') {
        return {
          data: { ...MOCK_CODER, role: 'ADMIN' },
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          config,
        };
      }
      if (config.url === '/submissions') {
        throw makeAxiosErrorResponse(config, 401, 'Unauthorized', {
          timestamp: '2026-12-01T10:15:00Z',
          status: 401,
          error: 'Unauthorized',
          message: 'JWT expired',
          path: '/api/submissions',
        });
      }
      throw new Error(`Unexpected request: ${config.url}`);
    };

    function WorkspaceView() {
      const { setIsInWorkspace } = useAuth();
      const navigate = useNavigate();

      useEffect(() => {
        setIsInWorkspace(true);
        return () => setIsInWorkspace(false);
      }, [setIsInWorkspace]);

      return (
        <div data-testid="workspace-active">
          <button
            type="button"
            onClick={() => {
              void httpClient.post('/submissions', { sourceCode: 'code' }).catch(() => {});
            }}
          >
            Trigger Workspace 401
          </button>
          <button type="button" onClick={() => navigate('/practice')}>
            Leave to Practice
          </button>
        </div>
      );
    }

    function RoleProtectedProbe() {
      const navigate = useNavigate();
      return (
        <div>
          <button type="button" onClick={() => navigate('/admin')}>
            Try Admin Route
          </button>
        </div>
      );
    }

    render(
      <MemoryRouter initialEntries={['/practice/solve/1']}>
        <AuthProvider>
          <AuthStatusInspector />
          <RoleProtectedProbe />
          <Routes>
            <Route element={<RequireAuth />}>
              <Route path="/practice/solve/:problemId" element={<WorkspaceView />} />
              <Route
                path="/practice"
                element={<div data-testid="protected-practice">Practice</div>}
              />
            </Route>
            <Route element={<RequireRole roles={['ADMIN']} />}>
              <Route path="/admin" element={<div data-testid="protected-admin">Admin</div>} />
            </Route>
            <Route path="/login" element={<LoginLocationEcho />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('workspace-active')).toBeInTheDocument();
      expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated');
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Trigger Workspace 401' }));
    });

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('unauthenticated');
      expect(screen.getByTestId('auth-expired-in-place')).toHaveTextContent('true');
    });
    expect(screen.getByTestId('auth-username')).toHaveTextContent('coder_a');

    // Leaving WorkspaceShell unmounts WorkspaceView -> setIsInWorkspace(false)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Leave to Practice' }));
    });

    await waitFor(() => {
      expect(screen.getByTestId('auth-expired-in-place')).toHaveTextContent('false');
      expect(screen.getByTestId('auth-username')).toHaveTextContent('none');
      expect(screen.getByTestId('login-page')).toHaveTextContent(
        `/login?redirect=${encodeURIComponent('/practice')}`
      );
    });
    expect(screen.queryByTestId('protected-practice')).not.toBeInTheDocument();

    // Standalone RequireRole route must also redirect to /login rather than leaking stale user/403
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Try Admin Route' }));
    });

    await waitFor(() => {
      expect(screen.getByTestId('login-page')).toHaveTextContent(
        `/login?redirect=${encodeURIComponent('/admin')}`
      );
    });
    expect(screen.queryByTestId('protected-admin')).not.toBeInTheDocument();
  });
});
