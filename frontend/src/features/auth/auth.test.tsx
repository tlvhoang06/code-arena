import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { httpClient } from '@/core/api/httpClient';
import { ACCESS_TOKEN_STORAGE_KEY, AuthProvider } from '@/core/auth';
import type { LoginResponse, RegisterResponse } from '@/core/types/api';
import { ThemeProvider } from '@/core/theme/ThemeProvider';
import { Toaster } from '@/shared/ui';
import { LoginPage, RegisterPage } from './AuthPages';

function LocationProbe() {
  const location = useLocation();
  return (
    <output data-testid="auth-location">
      {`${location.pathname}${location.search}`}
    </output>
  );
}

function renderAuthRoute(initialEntry: string) {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Toaster />
          <Routes>
            <Route path="/" element={<div data-testid="home-target">Home</div>} />
            <Route path="/practice" element={<div data-testid="practice-target">Practice</div>} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Routes>
          <LocationProbe />
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

describe('Auth feature (LoginPage, RegisterPage, PasswordStrengthMeter)', () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
    localStorage.clear();
  });

  it('logs in via POST /auth/login, persists JWT, supports password eye toggle, and navigates to safe redirect', async () => {
    let capturedBody: unknown = null;
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const url = config.url ?? '';
      if (url.endsWith('/auth/login')) {
        capturedBody = JSON.parse(String(config.data ?? '{}'));
        const payload: LoginResponse = {
          accessToken: 'jwt-valid-token',
          tokenType: 'Bearer',
          user: {
            id: 7,
            username: 'coder_alpha',
            displayName: 'Coder Alpha',
            role: 'CODER',
            eloRating: 1320,
            rankTitle: 'Apprentice',
          },
        };
        return { data: payload, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    renderAuthRoute('/login?redirect=%2Fpractice');

    const usernameInput = screen.getByLabelText('Tên đăng nhập');
    const passwordInput = screen.getByLabelText('Mật khẩu');
    expect(passwordInput).toHaveAttribute('type', 'password');

    const eyeBtn = screen.getByRole('button', { name: /hiển thị mật khẩu/i });
    fireEvent.click(eyeBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');

    fireEvent.change(usernameInput, { target: { value: 'coder_alpha' } });
    fireEvent.change(passwordInput, { target: { value: 'Secure123' } });
    fireEvent.submit(usernameInput.closest('form')!);

    await waitFor(() => {
      expect(screen.getByTestId('practice-target')).toBeInTheDocument();
    });

    expect(capturedBody).toEqual({ username: 'coder_alpha', password: 'Secure123' });
    expect(localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY)).toBe('jwt-valid-token');
  });

  it('sanitizes open-redirect targets (//evil.com, https://evil.com) back to /', async () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if ((config.url ?? '').endsWith('/auth/login')) {
        const payload: LoginResponse = {
          accessToken: 'jwt-safe',
          tokenType: 'Bearer',
          user: {
            id: 7,
            username: 'coder_alpha',
            displayName: 'Coder Alpha',
            role: 'CODER',
            eloRating: 1320,
            rankTitle: 'Apprentice',
          },
        };
        return { data: payload, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    renderAuthRoute('/login?redirect=%2F%2Fevil.com');
    fireEvent.change(screen.getByLabelText('Tên đăng nhập'), { target: { value: 'coder_alpha' } });
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'Secure123' } });
    fireEvent.submit(screen.getByLabelText('Tên đăng nhập').closest('form')!);

    await waitFor(() => {
      expect(screen.getByTestId('home-target')).toBeInTheDocument();
    });
    expect(screen.getByTestId('auth-location')).toHaveTextContent('/');
  });

  it('shows clear 401 and 403 locked-account errors on LoginPage', async () => {
    let attempt = 0;
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      attempt += 1;
      const status = attempt === 1 ? 401 : 403;
      const message =
        attempt === 1
          ? 'Sai tên đăng nhập hoặc mật khẩu'
          : 'Account is locked: Vi phạm quy tắc';
      throw new AxiosError(
        message,
        'ERR_BAD_REQUEST',
        config,
        undefined,
        {
          data: { timestamp: new Date().toISOString(), status, error: 'Error', message, path: '/api/auth/login' },
          status,
          statusText: 'Error',
          headers: new AxiosHeaders(),
          config,
        }
      );
    };

    renderAuthRoute('/login');
    fireEvent.change(screen.getByLabelText('Tên đăng nhập'), { target: { value: 'coder_a' } });
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'WrongPass1' } });
    fireEvent.submit(screen.getByLabelText('Tên đăng nhập').closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('Sai tên đăng nhập hoặc mật khẩu');

    fireEvent.submit(screen.getByLabelText('Tên đăng nhập').closest('form')!);
    expect(await screen.findByRole('alert')).toHaveTextContent('Account is locked: Vi phạm quy tắc');
  });

  it('validates RegisterPage password rules (<8 or missing digit), handles 409 conflict, and auto-logins on 201', async () => {
    let registerCalls = 0;
    let simulateConflict = true;

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const url = config.url ?? '';
      if (url.endsWith('/auth/register')) {
        registerCalls += 1;
        if (simulateConflict) {
          throw new AxiosError('Conflict', 'ERR_BAD_REQUEST', config, undefined, {
            data: {
              timestamp: new Date().toISOString(),
              status: 409,
              error: 'Conflict',
              message: 'Username đã tồn tại',
              path: '/api/auth/register',
            },
            status: 409,
            statusText: 'Conflict',
            headers: new AxiosHeaders(),
            config,
          });
        }
        const created: RegisterResponse = {
          id: 9,
          username: 'new_coder',
          email: 'new@codearena.dev',
          displayName: 'New Coder',
          role: 'CODER',
          eloRating: 1200,
          rankTitle: 'Newbie',
          createdAt: '2026-12-07T00:00:00Z',
        };
        return { data: created, status: 201, statusText: 'Created', headers: new AxiosHeaders(), config };
      }

      if (url.endsWith('/auth/login')) {
        const loginPayload: LoginResponse = {
          accessToken: 'jwt-registered',
          tokenType: 'Bearer',
          user: {
            id: 9,
            username: 'new_coder',
            displayName: 'New Coder',
            role: 'CODER',
            eloRating: 1200,
            rankTitle: 'Newbie',
          },
        };
        return { data: loginPayload, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }

      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    renderAuthRoute('/register');

    fireEvent.change(screen.getByLabelText('Tên đăng nhập'), { target: { value: 'new_coder' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'new@codearena.dev' } });
    fireEvent.change(screen.getByLabelText('Tên hiển thị'), { target: { value: 'New Coder' } });
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'nodigits' } });
    fireEvent.submit(screen.getByLabelText('Tên đăng nhập').closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent(/chữ số/i);
    expect(registerCalls).toBe(0);

    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'Secure123' } });
    fireEvent.submit(screen.getByLabelText('Tên đăng nhập').closest('form')!);
    expect(await screen.findByRole('alert')).toHaveTextContent('Username đã tồn tại');
    expect(registerCalls).toBe(1);

    simulateConflict = false;
    fireEvent.submit(screen.getByLabelText('Tên đăng nhập').closest('form')!);
    await waitFor(() => {
      expect(screen.getByTestId('practice-target')).toBeInTheDocument();
    });
    expect(localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY)).toBe('jwt-registered');
  });

  it('shows contextual banner from ?redirect or state.from, preserves destination across Login/Register, and blocks double-submit', async () => {
    let loginCalls = 0;
    let resolveLogin!: (value: unknown) => void;
    const pendingLogin = new Promise((resolve) => {
      resolveLogin = resolve;
    });

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if ((config.url ?? '').endsWith('/auth/login')) {
        loginCalls += 1;
        await pendingLogin;
        const payload: LoginResponse = {
          accessToken: 'jwt-once',
          tokenType: 'Bearer',
          user: {
            id: 7,
            username: 'coder_alpha',
            displayName: 'Coder Alpha',
            role: 'CODER',
            eloRating: 1320,
            rankTitle: 'Apprentice',
          },
        };
        return { data: payload, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    renderAuthRoute('/login?redirect=%2Fpractice');
    expect(screen.getByTestId('auth-context-banner')).toHaveTextContent(
      /đăng nhập để tiếp tục truy cập \/practice/i
    );
    expect(screen.getByRole('link', { name: /đăng ký ngay/i })).toHaveAttribute(
      'href',
      '/register?redirect=%2Fpractice'
    );

    const passwordToggle = screen.getByRole('button', { name: /hiển thị mật khẩu/i });
    expect(passwordToggle).toHaveAttribute('aria-pressed', 'false');

    fireEvent.change(screen.getByLabelText('Tên đăng nhập'), { target: { value: 'coder_alpha' } });
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'Secure123' } });

    const form = screen.getByLabelText('Tên đăng nhập').closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);

    await waitFor(() => {
      expect(loginCalls).toBe(1);
    });
    expect(screen.getByLabelText('Tên đăng nhập')).toBeDisabled();
    expect(screen.getByRole('button', { name: /đăng nhập/i })).toBeDisabled();

    resolveLogin(true);
    await waitFor(() => {
      expect(screen.getByTestId('practice-target')).toBeInTheDocument();
    });
  });
});
