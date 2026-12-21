import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { httpClient } from '@/core/api/httpClient';
import { ACCESS_TOKEN_STORAGE_KEY, AuthProvider } from '@/core/auth';
import { ThemeProvider } from '@/core/theme/ThemeProvider';
import type {
  AuthUser,
  EloHistoryItem,
  PageResponse,
  PublicUserProfile,
  UserProfile,
} from '@/core/types/api';
import { Toaster } from '@/shared/ui';
import { ProfileAppRoutes, PublicUserProfilePage } from './ProfileRoutes';
import { RankBadge } from './RankBadge';

const BASE_AUTH_USER: AuthUser = {
  id: 7,
  username: 'quang_fe',
  displayName: 'Quang Nguyen',
  role: 'CODER',
  eloRating: 1520,
  rankTitle: 'Specialist',
};

const BASE_ME_PROFILE: UserProfile = {
  id: 7,
  username: 'quang_fe',
  email: 'quang@codearena.dev',
  displayName: 'Quang Nguyen',
  avatarUrl: null,
  role: 'CODER',
  eloRating: 1520,
  rankTitle: 'Specialist',
  winsCount: 18,
  lossesCount: 7,
  drawsCount: 3,
  isLocked: false,
  lockedReason: null,
  createdAt: '2026-01-10T08:00:00Z',
  updatedAt: '2026-12-06T12:00:00Z',
};

const BASE_PUBLIC_PROFILE: PublicUserProfile = {
  id: 7,
  username: 'quang_fe',
  displayName: 'Quang Nguyen',
  avatarUrl: null,
  role: 'CODER',
  eloRating: 1520,
  rankTitle: 'Specialist',
  winsCount: 18,
  lossesCount: 7,
  drawsCount: 3,
  createdAt: '2026-01-10T08:00:00Z',
  recentMatches: [
    {
      matchId: 101,
      mode: 'SOLO_RANKED',
      opponentId: 12,
      opponentDisplayName: 'Minh Tuan',
      outcome: 'PLAYER_A_WIN',
      result: 'WIN',
      eloDelta: 24,
      endedAt: '2026-12-06T11:30:00Z',
    },
    {
      matchId: 99,
      mode: 'SOLO_RANKED',
      opponentId: 15,
      opponentDisplayName: 'Lan Anh',
      outcome: 'PLAYER_B_WIN',
      result: 'LOSS',
      eloDelta: -14,
      endedAt: '2026-12-05T19:00:00Z',
    },
  ],
};

function makeEloPage(page: number): PageResponse<EloHistoryItem> {
  if (page === 0) {
    return {
      content: [
        {
          id: 201,
          matchId: 101,
          eloBefore: 1496,
          eloAfter: 1520,
          eloDelta: 24,
          createdAt: '2026-12-06T11:30:00Z',
        },
        {
          id: 200,
          matchId: 99,
          eloBefore: 1510,
          eloAfter: 1496,
          eloDelta: -14,
          createdAt: '2026-12-05T19:00:00Z',
        },
      ],
      page: 0,
      size: 20,
      totalElements: 22,
      totalPages: 2,
    };
  }
  return {
    content: [
      {
        id: 180,
        matchId: 80,
        eloBefore: 1480,
        eloAfter: 1510,
        eloDelta: 30,
        createdAt: '2026-12-01T10:00:00Z',
      },
    ],
    page: 1,
    size: 20,
    totalElements: 22,
    totalPages: 2,
  };
}

function renderProfileRoute(initialEntry: string) {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Toaster />
          <Routes>
            <Route path="/profile/*" element={<ProfileAppRoutes />} />
            <Route path="/users/:userId" element={<PublicUserProfilePage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

describe('Profile feature (ProfilePage & PublicUserProfilePage)', () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeAll(() => {
    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = vi.fn();
    }
  });

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, 'jwt-profile-test');
    localStorage.setItem('codearena.auth.user', JSON.stringify(BASE_AUTH_USER));
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
    localStorage.clear();
  });

  it('fetches /users/me, /users/me/elo-history, /users/{id}/profile and renders metrics, sparkline, matches, and ELO pagination', async () => {
    const requestedUrls: string[] = [];
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const url = config.url ?? '';
      requestedUrls.push(url);
      const pageParam = Number((config.params as { page?: number } | undefined)?.page ?? 0);

      if (url === '/users/me' && config.method === 'get') {
        return { data: BASE_ME_PROFILE, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      if (url === '/users/me/elo-history') {
        return { data: makeEloPage(pageParam), status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      if (url === '/users/7/profile') {
        return { data: BASE_PUBLIC_PROFILE, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    renderProfileRoute('/profile');

    expect(await screen.findByText('Quang Nguyen')).toBeInTheDocument();
    expect(screen.getByText('@quang_fe')).toBeInTheDocument();
    expect(screen.getByText('Specialist')).toBeInTheDocument();
    expect(screen.getByTestId('stat-wins')).toHaveTextContent('18');
    expect(screen.getByTestId('stat-losses')).toHaveTextContent('7');
    expect(screen.getByTestId('stat-draws')).toHaveTextContent('3');

    // RollingNumber uses aria-label for full ELO value
    expect(screen.getByLabelText(/^ELO 1,?520$/i)).toBeInTheDocument();

    // GitHub-style left card uses IllustratedAvatar fallback when avatarUrl is null
    expect(screen.getByRole('img', { name: 'User avatar illustration' })).toBeInTheDocument();

    // Deduplicated Match heatmap across eloHistory (#101, #99) and recentMatches (#101, #99)
    expect(screen.getByTestId('heatmap-headline')).toHaveTextContent('2 Match in the last year');
    const localMatchDay = new Date('2026-12-06T11:30:00Z');
    const expectedDayText = `${String(localMatchDay.getDate()).padStart(2, '0')}/${String(
      localMatchDay.getMonth() + 1
    ).padStart(2, '0')}/${localMatchDay.getFullYear()}`;
    const secondMatchDay = new Date('2026-12-05T19:00:00Z');
    const sameLocalDay =
      secondMatchDay.getFullYear() === localMatchDay.getFullYear() &&
      secondMatchDay.getMonth() === localMatchDay.getMonth() &&
      secondMatchDay.getDate() === localMatchDay.getDate();
    const expectedCount = sameLocalDay ? 2 : 1;
    const activeCell = screen.getByRole('button', {
      name: new RegExp(`${expectedCount} Match ngày ${expectedDayText}`, 'i'),
    });
    fireEvent.mouseEnter(activeCell);
    expect(screen.getByTestId('heatmap-tooltip')).toHaveTextContent(
      new RegExp(`${expectedCount} Match.*${expectedDayText}`, 'i')
    );

    // Switch heatmap dropdown from Match to Solved -> honest 0 count
    const metricTrigger = screen.getByRole('combobox', { name: 'Chọn dữ liệu biểu đồ hoạt động' });
    fireEvent.keyDown(metricTrigger, { key: 'Enter' });
    const solvedOption = await screen.findByRole('option', { name: 'Solved' });
    fireEvent.click(solvedOption);
    expect(screen.getByTestId('heatmap-headline')).toHaveTextContent('0 Solved in the last year');

    // Sparkline SVG polyline rendered
    const sparkline = screen.getByTestId('elo-sparkline');
    expect(sparkline.querySelector('polyline')).not.toBeNull();

    // Recent match opponent visible
    expect(screen.getAllByText('Minh Tuan').length).toBeGreaterThan(0);

    // Contract requests called
    expect(requestedUrls).toContain('/users/me');
    expect(requestedUrls).toContain('/users/me/elo-history');
    expect(requestedUrls).toContain('/users/7/profile');

    // ELO history pagination
    const nextBtn = screen.getByRole('button', { name: /trang sau/i });
    fireEvent.click(nextBtn);
    expect(await screen.findByText('1480 → 1510')).toBeInTheDocument();
  });

  it('validates profile edit form and sends PATCH /users/me then refreshes user context', async () => {
    let meProfile = { ...BASE_ME_PROFILE };
    let patchCount = 0;
    let getMeCount = 0;

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const url = config.url ?? '';
      if (url === '/users/me' && config.method === 'get') {
        getMeCount += 1;
        return { data: meProfile, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      if (url === '/users/me' && config.method === 'patch') {
        patchCount += 1;
        const body = JSON.parse(String(config.data)) as { displayName?: string; avatarUrl?: string | null };
        const nextAvatarUrl =
          body.avatarUrl === ''
            ? null
            : body.avatarUrl !== undefined
              ? body.avatarUrl
              : meProfile.avatarUrl;
        meProfile = {
          ...meProfile,
          displayName: body.displayName ?? meProfile.displayName,
          avatarUrl: nextAvatarUrl,
        };
        return { data: meProfile, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      if (url === '/users/me/elo-history') {
        return { data: makeEloPage(0), status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      if (url === '/users/7/profile') {
        return { data: BASE_PUBLIC_PROFILE, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    renderProfileRoute('/profile');

    const editBtn = await screen.findByRole('button', { name: /chỉnh sửa hồ sơ/i });
    fireEvent.click(editBtn);

    const displayNameInput = screen.getByLabelText(/tên hiển thị/i);
    fireEvent.change(displayNameInput, { target: { value: '   ' } });
    fireEvent.submit(displayNameInput.closest('form')!);
    expect(await screen.findByRole('alert')).toHaveTextContent(/1 đến 100 ký tự/i);
    expect(patchCount).toBe(0);

    const avatarInput = screen.getByLabelText(/avatar url/i);
    fireEvent.change(displayNameInput, { target: { value: 'Quang Updated' } });
    fireEvent.change(avatarInput, { target: { value: `https://example.com/${'a'.repeat(490)}.png` } });
    fireEvent.submit(displayNameInput.closest('form')!);
    expect(await screen.findByRole('alert')).toHaveTextContent(/500 ký tự/i);
    expect(patchCount).toBe(0);

    fireEvent.change(avatarInput, { target: { value: 'https://assets.example.org/avatar.png' } });
    const countBeforeSave = getMeCount;
    fireEvent.submit(displayNameInput.closest('form')!);

    await waitFor(() => {
      expect(patchCount).toBe(1);
    });
    await waitFor(() => {
      expect(getMeCount).toBeGreaterThan(countBeforeSave);
    });
    expect(await screen.findByText('Quang Updated')).toBeInTheDocument();
  });

  it('renders read-only public profile for valid /users/:userId without edit form', async () => {
    const otherPublic: PublicUserProfile = {
      ...BASE_PUBLIC_PROFILE,
      id: 42,
      username: 'other_coder',
      displayName: 'Other Coder',
      eloRating: 1840,
      rankTitle: 'Expert',
    };

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/users/42/profile') {
        return { data: otherPublic, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    renderProfileRoute('/users/42');

    expect(await screen.findByText('Other Coder')).toBeInTheDocument();
    expect(screen.getAllByText('@other_coder').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Expert')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'User avatar illustration' })).toBeInTheDocument();
    expect(screen.getByTestId('heatmap-headline')).toHaveTextContent('2 Match in the last year');
    expect(screen.queryByRole('button', { name: /chỉnh sửa hồ sơ/i })).not.toBeInTheDocument();
  });

  it('shows ErrorState with zero API calls for invalid /users/abc and ErrorState on 404 /users/999', async () => {
    localStorage.clear();
    let apiCalls = 0;
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      apiCalls += 1;
      throw new AxiosError('Not Found', 'ERR_BAD_REQUEST', config, undefined, {
        data: {
          timestamp: '2026-12-07T00:00:00Z',
          status: 404,
          error: 'Not Found',
          message: 'Không tìm thấy người dùng',
          path: config.url ?? '',
        },
        status: 404,
        statusText: 'Not Found',
        headers: new AxiosHeaders(),
        config,
      });
    };

    const invalidRender = renderProfileRoute('/users/abc');
    const invalidAlert = await within(invalidRender.container).findByRole('alert');
    expect(invalidAlert).toHaveTextContent(/id người dùng không hợp lệ/i);
    expect(apiCalls).toBe(0);
    invalidRender.unmount();

    const notFoundRender = renderProfileRoute('/users/999');
    const notFoundAlert = await within(notFoundRender.container).findByRole('alert');
    expect(notFoundAlert).toHaveTextContent(/không tìm thấy người dùng/i);
    expect(apiCalls).toBe(1);
    notFoundRender.unmount();
  });

  it('supports live avatar preview, onError monogram fallback, clear avatar button, Esc cancel, dirty save guard, and ELO sparkline tooltip/empty mascot', async () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const url = config.url ?? '';
      if (url === '/users/me') {
        return {
          data: { ...BASE_ME_PROFILE, winsCount: 0, lossesCount: 0, drawsCount: 0 },
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          config,
        };
      }
      if (url === '/users/me/elo-history') {
        return {
          data: makeEloPage(0),
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          config,
        };
      }
      if (url === '/users/7/profile') {
        return {
          data: { ...BASE_PUBLIC_PROFILE, recentMatches: [] },
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          config,
        };
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    renderProfileRoute('/profile');

    // Empty match history shows MascotSlot empty state
    expect(await screen.findByText(/chưa có trận đấu nào/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/CodeArena mascot empty/i)).toBeInTheDocument();

    // Hovering sparkline data point reveals tooltip
    const pointBtn = screen.getByRole('button', { name: /Trận #101: 1520 ELO/i });
    fireEvent.mouseEnter(pointBtn);
    expect(screen.getByTestId('elo-sparkline-tooltip')).toHaveTextContent(/Trận #101.*1520 ELO.*\+24/i);

    // Edit form dirty guard + live preview + onError fallback + clear button + Esc cancel
    fireEvent.click(screen.getByRole('button', { name: /chỉnh sửa hồ sơ/i }));
    const saveBtn = screen.getByRole('button', { name: /lưu thay đổi/i });
    expect(saveBtn).toBeDisabled();

    const avatarInput = screen.getByLabelText(/avatar url/i);
    fireEvent.change(avatarInput, { target: { value: 'https://cdn.invalid.local/avatar.png' } });
    expect(saveBtn).not.toBeDisabled();

    const previewImg = await screen.findByTestId('avatar-live-preview');
    fireEvent.error(previewImg);
    expect(screen.getByTestId('avatar-live-preview-fallback')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /xóa ảnh đại diện/i }));
    expect(avatarInput).toHaveValue('');
    expect(saveBtn).toBeDisabled();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('button', { name: /lưu thay đổi/i })).not.toBeInTheDocument();
  }, 15_000);

  it('renders /profile gracefully when GET /users/me/elo-history returns 404', async () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const url = config.url ?? '';
      if (url === '/users/me') {
        return { data: BASE_ME_PROFILE, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      if (url === '/users/me/elo-history') {
        throw new AxiosError(
          'Not Found',
          'ERR_BAD_REQUEST',
          config,
          undefined,
          {
            status: 404,
            statusText: 'Not Found',
            headers: new AxiosHeaders(),
            config,
            data: { message: 'Endpoint not available' },
          }
        );
      }
      if (url === '/users/7/profile') {
        return { data: BASE_PUBLIC_PROFILE, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    renderProfileRoute('/profile');

    expect(await screen.findByText('Quang Nguyen')).toBeInTheDocument();
    expect((await screen.findAllByText('Minh Tuan')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /thử lại/i })).not.toBeInTheDocument();
  });

  it('sends empty string avatarUrl to PATCH /users/me when clearing an existing avatar', async () => {
    const patchBodies: Array<{ displayName?: string; avatarUrl?: string | null }> = [];
    let meProfile: UserProfile = {
      ...BASE_ME_PROFILE,
      avatarUrl: 'https://cdn.example.org/old-avatar.png',
    };

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const url = config.url ?? '';
      if (url === '/users/me' && config.method === 'get') {
        return { data: meProfile, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      if (url === '/users/me' && config.method === 'patch') {
        const body = JSON.parse(String(config.data)) as { displayName?: string; avatarUrl?: string | null };
        patchBodies.push(body);
        const nextAvatar =
          body.avatarUrl !== undefined && body.avatarUrl !== null
            ? body.avatarUrl.trim() || null
            : meProfile.avatarUrl;
        meProfile = {
          ...meProfile,
          displayName: body.displayName ?? meProfile.displayName,
          avatarUrl: nextAvatar,
        };
        return { data: meProfile, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      if (url === '/users/me/elo-history') {
        return { data: makeEloPage(0), status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      if (url === '/users/7/profile') {
        return { data: BASE_PUBLIC_PROFILE, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    renderProfileRoute('/profile');

    fireEvent.click(await screen.findByRole('button', { name: /chỉnh sửa hồ sơ/i }));
    fireEvent.click(screen.getByRole('button', { name: /xóa ảnh đại diện/i }));
    fireEvent.click(screen.getByRole('button', { name: /lưu thay đổi/i }));

    await waitFor(() => {
      expect(patchBodies).toHaveLength(1);
    });
    expect(patchBodies[0]).toEqual({
      displayName: 'Quang Nguyen',
      avatarUrl: '',
    });
    expect(meProfile.avatarUrl).toBeNull();
  });

  it('syncs RankBadge pill tones with the registered SVG rank medal colors', () => {
    const { rerender } = render(<RankBadge rankTitle="Apprentice" eloRating={1280} />);
    expect(screen.getByText('Apprentice').parentElement).toHaveClass('text-success');
    expect(screen.getByText('(1280)')).toBeInTheDocument();

    rerender(<RankBadge rankTitle="Specialist" eloRating={1680} />);
    expect(screen.getByText('Specialist').parentElement).toHaveClass('text-warning');

    rerender(<RankBadge rankTitle="Expert" eloRating={1900} />);
    expect(screen.getByText('Expert').parentElement).toHaveClass('text-info');

    rerender(<RankBadge rankTitle="Master" eloRating={2200} />);
    expect(screen.getByText('Master').parentElement).toHaveClass('text-purple');
  });
});
