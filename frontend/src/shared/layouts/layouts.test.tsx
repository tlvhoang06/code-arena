import { useState } from 'react';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { httpClient } from '@/core/api/httpClient';
import { ACCESS_TOKEN_STORAGE_KEY, AuthProvider, useAuth } from '@/core/auth';
import { ThemeProvider } from '@/core/theme/ThemeProvider';
import type { ApiErrorResponse, AuthUser, HealthResponse, UserRole } from '@/core/types/api';
import { Button } from '@/shared/ui';
import {
  AppShell,
  DataListLayout,
  MagazineLayout,
  PageHeader,
  ResizableSplitLayout,
  WorkspaceShell,
} from '@/shared/layouts';

const OS_EMOJI_PATTERN = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

const HEALTH_OK: HealthResponse = {
  status: 'UP',
  service: 'codearena-backend',
  sandbox: 'go-judge',
  version: '0.1.0',
};

function makeUser(role: UserRole): AuthUser {
  return {
    id: 101,
    username: `${role.toLowerCase()}_user`,
    displayName: `${role} User`,
    role,
    eloRating: 1500,
    rankTitle: 'Specialist',
  };
}

function makeAxios401Error(config: InternalAxiosRequestConfig): AxiosError {
  const payload: ApiErrorResponse = {
    timestamp: '2026-12-01T16:45:00Z',
    status: 401,
    error: 'Unauthorized',
    message: 'Token expired',
    path: config.url ?? '/submissions',
  };
  return new AxiosError(
    'Request failed with status code 401',
    AxiosError.ERR_BAD_REQUEST,
    config,
    undefined,
    {
      data: payload,
      status: 401,
      statusText: 'Unauthorized',
      headers: new AxiosHeaders(),
      config,
    }
  );
}

function setupMockApi(options: { user?: AuthUser | null; healthOnline?: boolean }) {
  const { user = null, healthOnline = true } = options;

  if (user) {
    localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, 'test-jwt-token');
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

    if (url.endsWith('/submissions')) {
      throw makeAxios401Error(config);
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

describe('shared/layouts', () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.setAttribute('data-theme', 'dark');
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('AppShell renders base links for CODER, adds "Quản lý Contest" for ORGANIZER, "Setter" for SETTER, and all three for ADMIN', async () => {
    const renderForRole = async (role: UserRole) => {
      setupMockApi({ user: makeUser(role), healthOnline: true });
      const view = render(
        <MemoryRouter initialEntries={['/']}>
          <ThemeProvider>
            <AuthProvider>
              <AppShell>
                <div>Main Content</div>
              </AppShell>
            </AuthProvider>
          </ThemeProvider>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(`${role} User`)).toBeInTheDocument();
      });

      const nav = screen.getByRole('navigation', { name: /^primary$/i });
      expect(document.getElementById('main-content')).toHaveAttribute('tabindex', '-1');
      const arenaLink = within(nav).getByRole('link', { name: 'Arena' });
      expect(arenaLink).toHaveAttribute('href', '/');
      expect(arenaLink).toHaveAttribute('aria-current', 'page');
      expect(within(nav).getByRole('link', { name: 'Practice' })).toBeInTheDocument();
      expect(within(nav).getByRole('link', { name: 'Contests' })).toBeInTheDocument();
      expect(within(nav).getByRole('link', { name: 'Leaderboard' })).toBeInTheDocument();

      return { nav, unmount: view.unmount };
    };

    const coderView = await renderForRole('CODER');
    expect(within(coderView.nav).queryByRole('link', { name: 'Quản lý Contest' })).not.toBeInTheDocument();
    expect(within(coderView.nav).queryByRole('link', { name: 'Setter' })).not.toBeInTheDocument();
    expect(within(coderView.nav).queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
    expect(document.body.textContent ?? '').not.toMatch(OS_EMOJI_PATTERN);
    coderView.unmount();

    const organizerView = await renderForRole('ORGANIZER');
    expect(
      within(organizerView.nav).getByRole('link', { name: 'Quản lý Contest' })
    ).toHaveAttribute('href', '/contests/manage');
    expect(within(organizerView.nav).queryByRole('link', { name: 'Setter' })).not.toBeInTheDocument();
    expect(within(organizerView.nav).queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
    organizerView.unmount();

    const setterView = await renderForRole('SETTER');
    expect(within(setterView.nav).queryByRole('link', { name: 'Quản lý Contest' })).not.toBeInTheDocument();
    expect(within(setterView.nav).getByRole('link', { name: 'Setter' })).toHaveAttribute(
      'href',
      '/setter'
    );
    expect(within(setterView.nav).queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
    setterView.unmount();

    const adminView = await renderForRole('ADMIN');
    expect(within(adminView.nav).getByRole('link', { name: 'Quản lý Contest' })).toHaveAttribute(
      'href',
      '/contests/manage'
    );
    expect(within(adminView.nav).getByRole('link', { name: 'Setter' })).toHaveAttribute(
      'href',
      '/setter'
    );
    expect(within(adminView.nav).getByRole('link', { name: 'Admin' })).toHaveAttribute(
      'href',
      '/admin'
    );
    adminView.unmount();
  });

  it('AppShell adapts header for guests vs authenticated users (hides online backend-status for guests, shows rank + ELO for users, toggles theme)', async () => {
    setupMockApi({ user: null, healthOnline: true });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/']}>
        <ThemeProvider>
          <AuthProvider>
            <AppShell>
              <div>Home</div>
            </AppShell>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Bắt đầu ngay' })).toHaveAttribute(
        'href',
        '/register'
      );
    });
    expect(screen.queryByTestId('backend-status')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Đăng nhập' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Giới thiệu' })).toHaveAttribute('href', '#about');
    expect(screen.queryByRole('link', { name: 'Practice' })).not.toBeInTheDocument();

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    const themeToggle = screen.getByRole('button', { name: /switch to light theme/i });
    fireEvent.click(themeToggle);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    const darkToggle = screen.getByRole('button', { name: /switch to dark theme/i });
    fireEvent.click(darkToggle);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    unmount();

    setupMockApi({ user: null, healthOnline: false });
    const guestOffline = render(
      <MemoryRouter initialEntries={['/']}>
        <ThemeProvider>
          <AuthProvider>
            <AppShell>
              <div>Home</div>
            </AppShell>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('backend-status')).toHaveTextContent(/offline/i);
    });
    guestOffline.unmount();

    setupMockApi({ user: makeUser('CODER'), healthOnline: true });
    render(
      <MemoryRouter initialEntries={['/']}>
        <ThemeProvider>
          <AuthProvider>
            <AppShell>
              <div>Home</div>
            </AppShell>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('backend-status')).toHaveTextContent('API UP');
      expect(screen.getByTestId('backend-status')).toHaveTextContent('go-judge');
    });
    expect(screen.getByText('CODER User')).toBeInTheDocument();
    expect(screen.getByText('Specialist')).toBeInTheDocument();
    expect(screen.getByText('1500')).toBeInTheDocument();

    const accountTrigger = screen.getByRole('button', { name: 'Mở menu tài khoản' });
    expect(accountTrigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(accountTrigger);
    expect(accountTrigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menuitem', { name: 'Hồ sơ' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Bookmarks' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Cài đặt' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Trợ giúp' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Đăng xuất' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('menu', { name: 'Menu tài khoản' }), { key: 'Escape' });
    expect(accountTrigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('AppShell width variants apply fluid (max-w-[1600px]), full, and reading (max-w-5xl) containers without fixed 1120px lock', async () => {
    setupMockApi({ user: null, healthOnline: true });

    const { rerender } = render(
      <MemoryRouter initialEntries={['/nested']}>
        <ThemeProvider>
          <AuthProvider>
            <Routes>
              <Route
                path="/nested"
                element={<AppShell aside={<aside data-testid="shell-aside">Sidebar</aside>} />}
              >
                <Route index element={<div data-testid="outlet-child">Outlet Body</div>} />
              </Route>
            </Routes>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    const fluidContainer = screen.getByTestId('appshell-container');
    expect(fluidContainer.className).toContain('max-w-[1600px]');
    expect(fluidContainer.className).not.toContain('1120px');
    expect(screen.getByTestId('shell-aside')).toBeInTheDocument();
    expect(screen.getByTestId('outlet-child')).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <ThemeProvider>
          <AuthProvider>
            <AppShell width="full">
              <div>Full Body</div>
            </AppShell>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    const fullContainer = screen.getByTestId('appshell-container');
    expect(fullContainer.className).toContain('w-full');
    expect(fullContainer.className).not.toContain('max-w-[1600px]');
    expect(fullContainer.className).not.toContain('max-w-5xl');
    expect(fullContainer.className).not.toContain('1120px');
    const fullHeaderInner = screen.getByRole('banner').firstElementChild as HTMLElement;
    expect(fullHeaderInner.className).toContain('w-full');
    expect(fullHeaderInner.className).not.toContain('max-w-[1600px]');

    rerender(
      <MemoryRouter>
        <ThemeProvider>
          <AuthProvider>
            <AppShell width="reading">
              <div>Reading Body</div>
            </AppShell>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    const readingContainer = screen.getByTestId('appshell-container');
    expect(readingContainer.className).toContain('max-w-5xl');
    expect(readingContainer.className).not.toContain('1120px');
    const readingHeaderInner = screen.getByRole('banner').firstElementChild as HTMLElement;
    expect(readingHeaderInner.className).toContain('max-w-[1600px]');
  });

  it('WorkspaceShell renders exactly ONE header landmark, h-dvh container, and displays in-place re-auth banner when sessionExpiredInPlace is true', async () => {
    setupMockApi({ user: makeUser('CODER'), healthOnline: true });

    function WorkspaceProbe() {
      const { isInWorkspace } = useAuth();
      const [code, setCode] = useState('int main() { return 0; }');

      return (
        <div>
          <span data-testid="workspace-flag">{String(isInWorkspace)}</span>
          <textarea
            aria-label="Source code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button
            type="button"
            onClick={() => {
              void httpClient.post('/submissions', { code }).catch(() => {});
            }}
          >
            Submit Code
          </button>
        </div>
      );
    }

    function AuthStateObserver() {
      const { isInWorkspace } = useAuth();
      return <span data-testid="outer-workspace-flag">{String(isInWorkspace)}</span>;
    }

    function Harness() {
      const [mounted, setMounted] = useState(true);
      return (
        <div>
          <AuthStateObserver />
          <button type="button" onClick={() => setMounted(false)}>
            Leave Workspace
          </button>
          {mounted ? (
            <WorkspaceShell
              leftSlot={<span>Two Sum</span>}
              centerSlot={<span>04:32</span>}
              rightSlot={<Button size="sm">Run</Button>}
              bannerSlot={<div data-testid="custom-banner">Practice Mode</div>}
            >
              <WorkspaceProbe />
            </WorkspaceShell>
          ) : null}
        </div>
      );
    }

    render(
      <MemoryRouter>
        <ThemeProvider>
          <AuthProvider>
            <Harness />
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('workspace-flag')).toHaveTextContent('true');
    });

    const headers = screen.getAllByRole('banner');
    expect(headers).toHaveLength(1);

    const shellRoot = screen.getByTestId('workspace-shell');
    expect(shellRoot.className).toContain('h-dvh');
    expect(shellRoot.className).toContain('overflow-hidden');
    expect(screen.getByText('Two Sum')).toBeInTheDocument();
    expect(screen.getByText('04:32')).toBeInTheDocument();
    expect(screen.getByTestId('custom-banner')).toBeInTheDocument();

    const editor = screen.getByLabelText('Source code') as HTMLTextAreaElement;
    fireEvent.change(editor, { target: { value: 'int main() { return 42; }' } });

    fireEvent.click(screen.getByRole('button', { name: 'Submit Code' }));

    await waitFor(() => {
      expect(screen.getByTestId('session-expired-banner')).toBeInTheDocument();
    });

    // Unsaved editor state remains mounted and preserved
    expect((screen.getByLabelText('Source code') as HTMLTextAreaElement).value).toBe(
      'int main() { return 42; }'
    );

    const reauthButton = within(screen.getByTestId('session-expired-banner')).getByRole(
      'button',
      { name: /đăng nhập lại/i }
    );
    fireEvent.click(reauthButton);

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Leave Workspace' }));
    await waitFor(() => {
      expect(screen.getByTestId('outer-workspace-flag')).toHaveTextContent('false');
    });
  });

  it('ResizableSplitLayout supports both horizontal and vertical orientation via react-resizable-panels v4 Group in jsdom', () => {
    const { rerender } = render(
      <MemoryRouter>
        <div style={{ width: 1000, height: 600 }}>
          <ResizableSplitLayout
            orientation="horizontal"
            defaultPrimarySize={40}
            minPrimarySize={20}
            collapsiblePrimary
            primary={<div data-testid="primary-pane">Statement</div>}
            secondary={<div data-testid="secondary-pane">Editor</div>}
          />
        </div>
      </MemoryRouter>
    );

    expect(screen.getByTestId('primary-pane')).toBeInTheDocument();
    expect(screen.getByTestId('secondary-pane')).toBeInTheDocument();
    const horizontalSeparator = screen.getByRole('separator');
    expect(horizontalSeparator).toHaveAttribute('aria-orientation', 'vertical');

    rerender(
      <MemoryRouter>
        <div style={{ width: 1000, height: 600 }}>
          <ResizableSplitLayout
            orientation="vertical"
            defaultPrimarySize={60}
            minPrimarySize={25}
            primary={<div data-testid="primary-pane">Editor</div>}
            secondary={<div data-testid="secondary-pane">Test Runner</div>}
          />
        </div>
      </MemoryRouter>
    );

    expect(screen.getByTestId('primary-pane')).toBeInTheDocument();
    expect(screen.getByTestId('secondary-pane')).toBeInTheDocument();
    const verticalSeparator = screen.getByRole('separator');
    expect(verticalSeparator).toHaveAttribute('aria-orientation', 'horizontal');
  });

  it('PageHeader and DataListLayout render breadcrumbs, actions, toolbar, content, and footer slots cleanly', () => {
    render(
      <MemoryRouter>
        <DataListLayout
          header={
            <PageHeader
              title="Practice Problems"
              description="Solve algorithmic challenges with instant Docker judging."
              breadcrumbs={[
                { label: 'Home', to: '/' },
                { label: 'Practice' },
              ]}
              actions={<Button variant="primary">New Problem</Button>}
            />
          }
          toolbar={<div data-testid="list-toolbar">Difficulty Filter</div>}
          content={<div data-testid="list-content">Problem Rows</div>}
          footer={<div data-testid="list-footer">Pagination</div>}
        />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Practice Problems' })).toBeInTheDocument();
    expect(
      screen.getByText('Solve algorithmic challenges with instant Docker judging.')
    ).toBeInTheDocument();
    const breadcrumbNav = screen.getByRole('navigation', { name: /breadcrumb/i });
    expect(within(breadcrumbNav).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(within(breadcrumbNav).getByText('Practice')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'New Problem' })).toBeInTheDocument();
    expect(screen.getByTestId('list-toolbar')).toBeInTheDocument();
    expect(screen.getByTestId('list-content')).toBeInTheDocument();
    expect(screen.getByTestId('list-footer')).toBeInTheDocument();
  });

  it('MagazineLayout renders full-width @container bento regions without 72rem clamp or nested main landmarks', () => {
    const { container } = render(
      <MemoryRouter>
        <MagazineLayout
          navSlot={<div data-testid="mag-nav">Quick Nav</div>}
          leftRail={<div data-testid="mag-left">Session Card</div>}
          featuredSlot={<div data-testid="mag-featured">Featured Arena</div>}
          gridSlot={<div data-testid="mag-grid">2x2 Modes</div>}
          rightRail={<div data-testid="mag-right">Arena Specs</div>}
          footerSlot={<div data-testid="mag-footer">Footer Strip</div>}
        />
      </MemoryRouter>
    );

    const grid = screen.getByTestId('magazine-layout');
    expect(grid.className).toContain('w-full');
    expect(grid.className).not.toContain('max-w-[72rem]');
    expect(screen.getByTestId('mag-nav')).toBeInTheDocument();
    expect(screen.getByTestId('mag-left')).toBeInTheDocument();
    expect(screen.getByTestId('mag-featured')).toBeInTheDocument();
    expect(screen.getByTestId('mag-grid')).toBeInTheDocument();
    expect(screen.getByTestId('mag-right')).toBeInTheDocument();
    expect(screen.getByTestId('mag-footer')).toBeInTheDocument();
    expect(container.querySelectorAll('main')).toHaveLength(0);
    expect(container.querySelectorAll('header')).toHaveLength(0);
    expect(container.querySelector('nav')).not.toBeNull();
    expect(container.querySelectorAll('aside')).toHaveLength(2);
    expect(container.querySelector('footer')).not.toBeNull();
  });

  it('MagazineLayout locks 3-breakpoint fluid grid (1440px cap, 220px/240px rails, no clamp()) and renders wireframe slots cleanly', () => {
    const { container } = render(
      <MemoryRouter>
        <MagazineLayout
          profileSlot={<div data-testid="wf-profile">Profile Card</div>}
          bookmarksSlot={<div data-testid="wf-bookmarks">Bookmarks List</div>}
          featuredSlot={<div data-testid="wf-featured">Welcome Card</div>}
          gridSlot={<div data-testid="wf-grid">2x2 Modes</div>}
          mainBottomSlot={<div data-testid="wf-bottom">Training Dojo</div>}
          rightRail={<div data-testid="wf-right">Recommended + Leaderboard</div>}
          footerSlot={<div data-testid="wf-footer">Footer</div>}
        />
      </MemoryRouter>
    );

    const wrapper = container.firstElementChild as HTMLElement;
    expect(wrapper.className).toContain('max-w-[1440px]');
    expect(wrapper.getAttribute('style')).toBeNull();

    const grid = screen.getByTestId('magazine-layout');
    expect(grid.className).toContain('grid-cols-1');
    expect(grid.className).toContain('lg:grid-cols-[minmax(0,1fr)_240px]');
    expect(grid.className).toContain('xl:grid-cols-[220px_minmax(0,1fr)_220px]');

    expect(screen.getByTestId('wf-profile')).toBeInTheDocument();
    expect(screen.getByTestId('wf-bookmarks')).toBeInTheDocument();
    expect(screen.getByTestId('wf-featured')).toBeInTheDocument();
    expect(screen.getByTestId('wf-grid')).toBeInTheDocument();
    expect(screen.getByTestId('wf-bottom')).toBeInTheDocument();
    expect(screen.getByTestId('wf-right')).toBeInTheDocument();
    expect(screen.getByTestId('wf-footer')).toBeInTheDocument();
    expect(container.querySelectorAll('main')).toHaveLength(0);
    expect(container.querySelectorAll('aside')).toHaveLength(2);
  });

  it('MagazineLayout promotes bookmarksSlot to xl:row-start-1 when profileSlot and leftRail are omitted', () => {
    render(
      <MemoryRouter>
        <MagazineLayout
          bookmarksSlot={<div data-testid="wf-bookmarks">Bookmarks List</div>}
          featuredSlot={<div data-testid="wf-featured">Identity Card</div>}
          gridSlot={<div data-testid="wf-grid">2x2 Modes</div>}
          rightRail={<div data-testid="wf-right">Right Rail</div>}
        />
      </MemoryRouter>
    );

    const bookmarksSection = screen.getByRole('region', { name: 'Bookmarks' });
    expect(bookmarksSection.className).toContain('xl:col-start-1');
    expect(bookmarksSection.className).toContain('xl:row-start-1');
    expect(bookmarksSection.className).toContain('xl:row-span-2');
    expect(screen.queryByRole('complementary', { name: 'Phiên đấu thủ' })).not.toBeInTheDocument();
  });

  it('ThemeProvider follows OS prefers-color-scheme and change events until manually overridden', async () => {
    const originalMatchMedia = window.matchMedia;
    let matchesLight = true;
    const listeners = new Set<(event: MediaQueryListEvent) => void>();

    window.matchMedia = vi.fn().mockImplementation((query: string): MediaQueryList => ({
      matches: query.includes('prefers-color-scheme: light') ? matchesLight : false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: (_event: string, listener: EventListenerOrEventListenerObject) => {
        if (typeof listener === 'function') {
          listeners.add(listener as (event: MediaQueryListEvent) => void);
        }
      },
      removeEventListener: (_event: string, listener: EventListenerOrEventListenerObject) => {
        if (typeof listener === 'function') {
          listeners.delete(listener as (event: MediaQueryListEvent) => void);
        }
      },
      dispatchEvent: () => false,
    }));

    try {
      localStorage.clear();
      setupMockApi({ user: null, healthOnline: true });

      render(
        <MemoryRouter>
          <ThemeProvider>
            <AuthProvider>
              <AppShell>
                <div>Theme Probe</div>
              </AppShell>
            </AuthProvider>
          </ThemeProvider>
        </MemoryRouter>
      );

      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      expect(localStorage.getItem('codearena.theme')).toBeNull();

      matchesLight = false;
      for (const listener of listeners) {
        listener({ matches: false, media: '(prefers-color-scheme: light)' } as MediaQueryListEvent);
      }
      await waitFor(() => {
        expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
      });
      expect(localStorage.getItem('codearena.theme')).toBeNull();

      // Manual toggle persists choice and locks against subsequent OS changes
      fireEvent.click(screen.getByRole('button', { name: /switch to light theme/i }));
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      expect(localStorage.getItem('codearena.theme')).toBe('light');

      matchesLight = false;
      for (const listener of listeners) {
        listener({ matches: false, media: '(prefers-color-scheme: light)' } as MediaQueryListEvent);
      }
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });
});
