import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

vi.mock('@monaco-editor/react', () => ({
  default: ({ value }: { value?: string }) => (
    <textarea aria-label="Code editor" readOnly value={value ?? ''} />
  ),
  loader: { config: vi.fn() },
}));

vi.mock('monaco-editor', () => ({
  default: {},
}));

vi.mock('monaco-editor/editor/editor.worker?worker', () => ({
  default: class MockMonacoWorker {},
}));
import { httpClient } from '@/core/api/httpClient';
import { ACCESS_TOKEN_STORAGE_KEY } from '@/core/auth';
import type { AuthUser, HealthResponse, UserRole } from '@/core/types/api';
import { AppContent } from './App';

const HEALTH_OK: HealthResponse = {
  status: 'UP',
  service: 'codearena-backend',
  sandbox: 'go-judge',
  version: '0.1.0',
};

function makeUser(role: UserRole): AuthUser {
  return {
    id: 42,
    username: `${role.toLowerCase()}_tester`,
    displayName: `${role} Tester`,
    role,
    eloRating: 1540,
    rankTitle: 'Specialist',
  };
}

function setupMockApi(options: { user?: AuthUser | null; healthOnline?: boolean }) {
  const { user = null, healthOnline = true } = options;

  if (user) {
    localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, 'valid-jwt-token');
  } else {
    localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
  }

  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = config.url ?? '';

    if (url.endsWith('/health')) {
      if (!healthOnline) {
        throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
      }
      return {
        data: HEALTH_OK,
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        config,
      };
    }

    if (url.endsWith('/users/me') && user) {
      return {
        data: user,
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        config,
      };
    }

    if (url === '/matches/1' && user) {
      return {
        data: {
          id: 1,
          mode: 'SOLO_RANKED',
          isRanked: true,
          status: 'IN_PROGRESS',
          playerA: {
            id: user.id,
            displayName: user.displayName,
            eloRating: user.eloRating,
            eloBefore: user.eloRating,
            isReady: true,
          },
          playerB: {
            id: 99,
            displayName: 'Opponent Bot',
            eloRating: 1520,
            eloBefore: 1520,
            isReady: true,
          },
          problemId: 1,
          privateRoomId: null,
          winnerId: null,
          outcome: null,
          eloApplied: false,
          durationSeconds: 1800,
          readyDeadlineAt: null,
          startedAt: new Date().toISOString(),
          endedAt: null,
          createdAt: new Date().toISOString(),
        },
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        config,
      };
    }

    return {
      data: {},
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders(),
      config,
    };
  };
}

function LocationProbe() {
  const location = useLocation();
  return (
    <output data-testid="location-probe">
      {`${location.pathname}${location.search}`}
    </output>
  );
}

describe('App routing & shell integration', () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.setAttribute('data-theme', 'dark');
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
    localStorage.clear();
  });

  it('renders single Adaptive AppShell header on guest /, 10-section Growlio Hero with section anchors, hides online backend-status for guests, and shows offline warning when unreachable', async () => {
    setupMockApi({ healthOnline: true });

    const { container, unmount } = render(
      <MemoryRouter initialEntries={['/']}>
        <AppContent />
      </MemoryRouter>
    );

    expect(container.querySelectorAll('header')).toHaveLength(1);
    expect(await screen.findByTestId('arena-hero-page', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(document.title).toBe('Arena | CodeArena');
    const h1Headings = screen.getAllByRole('heading', { level: 1 });
    expect(h1Headings[0]).toHaveTextContent(/Đấu trường thuật toán thời gian thực/i);

    const header = container.querySelector('header')!;
    const headerHrefs = Array.from(header.querySelectorAll('a')).map((a) =>
      a.getAttribute('href')
    );
    expect(headerHrefs).toContain('#about');
    expect(headerHrefs).toContain('#services');
    expect(headerHrefs).toContain('#process');
    expect(headerHrefs).toContain('#faq');
    expect(headerHrefs).toContain('/login');
    expect(headerHrefs).toContain('/register');
    expect(headerHrefs).not.toContain('/practice');
    expect(headerHrefs).not.toContain('/contests');
    expect(headerHrefs).not.toContain('/leaderboard');
    expect(screen.queryByTestId('backend-status')).not.toBeInTheDocument();
    unmount();

    setupMockApi({ healthOnline: false });
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppContent />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('backend-status')).toHaveTextContent(
        'Backend chưa kết nối (Offline)'
      );
    });
  });

  it('redirects unauthenticated user from /practice and /contests to /login?redirect=...', async () => {
    setupMockApi({ user: null });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/practice']}>
        <AppContent />
        <LocationProbe />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('location-probe')).toHaveTextContent(
        '/login?redirect=%2Fpractice'
      );
    });
    expect(screen.getByRole('heading', { name: /đăng nhập/i })).toBeInTheDocument();
    unmount();

    const contestView = render(
      <MemoryRouter initialEntries={['/contests']}>
        <AppContent />
        <LocationProbe />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('location-probe')).toHaveTextContent(
        '/login?redirect=%2Fcontests'
      );
    });
    contestView.unmount();

    render(
      <MemoryRouter initialEntries={['/arena']}>
        <AppContent />
        <LocationProbe />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('location-probe')).toHaveTextContent(
        '/login?redirect=%2Farena'
      );
    });
  });

  it('renders PracticeAppRoutes nested sub-routes (e.g. /practice/bookmarks) inside AppShell without colliding with /practice/solve/:problemId', async () => {
    setupMockApi({ user: makeUser('CODER') });

    render(
      <MemoryRouter initialEntries={['/practice/bookmarks']}>
        <AppContent />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('appshell-container')).toBeInTheDocument();
    });
    expect(document.title).toBe('Bookmarks | CodeArena');
    expect(screen.queryByTestId('workspace-shell')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/bookmark|luyện tập/i);
  });

  it('renders Settings page on /settings and empty placeholder on /help when authenticated', async () => {
    setupMockApi({ user: makeUser('CODER') });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/settings']}>
        <AppContent />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Cài đặt' })).toBeInTheDocument();
    });
    expect(document.title).toBe('Cài đặt | CodeArena');
    expect(
      screen.getByRole('navigation', { name: 'Điều hướng cài đặt' })
    ).toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter initialEntries={['/help']}>
        <AppContent />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Trợ giúp' })).toBeInTheDocument();
    });
    expect(document.title).toBe('Trợ giúp | CodeArena');
    expect(screen.getByRole('link', { name: 'Về Dashboard' })).toHaveAttribute('href', '/');
  });

  it('renders single-header WorkspaceShell with zero double headers on /practice/solve/1 and /matches/1 when authenticated', async () => {
    setupMockApi({ user: makeUser('CODER') });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/practice/solve/1']}>
        <AppContent />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('workspace-shell')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('appshell-container')).not.toBeInTheDocument();
    expect(document.querySelectorAll('header')).toHaveLength(1);
    unmount();

    render(
      <MemoryRouter initialEntries={['/matches/1']}>
        <AppContent />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('workspace-shell')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('appshell-container')).not.toBeInTheDocument();
    expect(document.querySelectorAll('header')).toHaveLength(1);
  });

  it('blocks non-ADMIN from /admin and non-ORGANIZER from /contests/manage with 403 ErrorState', async () => {
    setupMockApi({ user: makeUser('CODER') });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/admin']}>
        <AppContent />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('403 — Không có quyền truy cập');
    });
    unmount();

    render(
      <MemoryRouter initialEntries={['/contests/manage']}>
        <AppContent />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('403 — Không có quyền truy cập');
    });
  });

  it('renders PrivateRoomHubPage on /rooms and ArenaPreview on /leaderboard inside AppShell', async () => {
    setupMockApi({ user: makeUser('CODER') });

    const roomsView = render(
      <MemoryRouter initialEntries={['/rooms']}>
        <AppContent />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: /Phòng riêng/i })
    ).toBeInTheDocument();
    expect(screen.getByTestId('appshell-container')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tạo phòng đấu/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Mã phòng 6 ký tự')).toBeInTheDocument();
    roomsView.unmount();

    const leaderboardView = render(
      <MemoryRouter initialEntries={['/leaderboard']}>
        <AppContent />
      </MemoryRouter>
    );

    expect(await screen.findByTestId('arena-preview')).toBeInTheDocument();
    expect(screen.getAllByText('Đang hoàn thiện').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByLabelText(/CodeArena mascot waiting/i)).toBeInTheDocument();
    expect(screen.getAllByTestId('arena-preview-wireframe').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('link', { name: /về practice dojo/i })).toHaveAttribute(
      'href',
      '/practice'
    );
    expect(screen.getAllByRole('link', { name: /về dashboard/i })[0]).toHaveAttribute('href', '/');
    leaderboardView.unmount();
  });

  it('renders /dev/ui-kit in dev mode showcasing primitives and MascotSlot moods', async () => {
    setupMockApi({ healthOnline: true });

    render(
      <MemoryRouter initialEntries={['/dev/ui-kit']}>
        <AppContent />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { name: /CodeArena UI Kit/i })
    ).toBeInTheDocument();

    for (const mood of ['idle', 'waiting', 'celebrate', 'error', 'empty'] as const) {
      expect(screen.getAllByLabelText(`CodeArena mascot ${mood}`).length).toBeGreaterThanOrEqual(1);
    }
    expect(screen.getByRole('button', { name: /tactile/i })).toBeInTheDocument();
  });

  it('renders RegisterPage with email field, spellCheck={false} on username inputs, and client validation on empty submit', async () => {
    setupMockApi({ healthOnline: true });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/login']}>
        <AppContent />
      </MemoryRouter>
    );

    const loginUsername = screen.getByLabelText('Tên đăng nhập');
    expect(document.title).toBe('Đăng nhập | CodeArena');
    expect(loginUsername).toHaveAttribute('spellcheck', 'false');
    fireEvent.submit(loginUsername.closest('form')!);
    expect(await screen.findByRole('alert')).toHaveTextContent(/đầy đủ tên đăng nhập/i);
    expect(document.activeElement).toBe(screen.getByLabelText('Tên đăng nhập'));
    unmount();

    render(
      <MemoryRouter initialEntries={['/register']}>
        <AppContent />
      </MemoryRouter>
    );

    const registerUsername = screen.getByLabelText('Tên đăng nhập');
    const registerEmail = screen.getByLabelText('Email');
    expect(document.title).toBe('Đăng ký | CodeArena');
    expect(registerUsername).toHaveAttribute('spellcheck', 'false');
    expect(registerEmail).toHaveAttribute('type', 'email');
    expect(registerEmail).toBeRequired();

    fireEvent.submit(registerUsername.closest('form')!);
    expect(await screen.findByRole('alert')).toHaveTextContent(/tên đăng nhập phải từ 3/i);
    expect(document.activeElement).toBe(screen.getByLabelText('Tên đăng nhập'));
  });
});
