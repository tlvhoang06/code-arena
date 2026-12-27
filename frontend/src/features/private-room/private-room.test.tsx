import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { httpClient } from '@/core/api/httpClient';
import { ACCESS_TOKEN_STORAGE_KEY, AuthProvider } from '@/core/auth';
import { ThemeProvider } from '@/core/theme/ThemeProvider';
import type { AuthUser, PublicUserProfile, RoomDetail } from '@/core/types/api';
import { Toaster, TooltipProvider } from '@/shared/ui';
import { clearRoomPlayerProfileCache } from './privateRoomApi';
import { PrivateRoomAppRoutes } from './PrivateRoomRoutes';

const HOST_USER: AuthUser = {
  id: 10,
  username: 'host_coder',
  displayName: 'Host Coder',
  role: 'CODER',
  eloRating: 1560,
  rankTitle: 'Specialist',
};

const GUEST_PROFILE: PublicUserProfile = {
  id: 22,
  username: 'guest_coder',
  displayName: 'Guest Minh',
  avatarUrl: null,
  role: 'CODER',
  eloRating: 1480,
  rankTitle: 'Pupil',
  winsCount: 5,
  lossesCount: 3,
  drawsCount: 1,
  createdAt: '2026-12-01T00:00:00Z',
  recentMatches: [],
};

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location-probe">{location.pathname}</output>;
}

function renderPrivateRoom(initialEntry: string) {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <TooltipProvider>
          <MemoryRouter initialEntries={[initialEntry]}>
            <Routes>
              <Route path="/rooms/*" element={<PrivateRoomAppRoutes />} />
              <Route path="/matches/:matchId" element={<div>Solo Match Route</div>} />
              <Route
                path="/matches/:matchId/turn-based"
                element={<div>Turn Based Match Route</div>}
              />
            </Routes>
            <LocationProbe />
            <Toaster />
          </MemoryRouter>
        </TooltipProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

function makeRoom(overrides: Partial<RoomDetail> = {}): RoomDetail {
  return {
    id: 1,
    roomCode: 'AB12CD',
    hostId: HOST_USER.id,
    guestId: GUEST_PROFILE.id,
    mode: 'SOLO',
    isRanked: false,
    hostRankedAgreed: false,
    guestRankedAgreed: false,
    hostReady: false,
    guestReady: false,
    durationMinutes: 30,
    status: 'WAITING',
    lastActivityAt: '2026-12-26T00:00:00Z',
    createdAt: '2026-12-26T00:00:00Z',
    ...overrides,
  };
}

function okResponse<T>(config: InternalAxiosRequestConfig, data: T, status = 200) {
  return {
    data,
    status,
    statusText: 'OK',
    headers: new AxiosHeaders(),
    config,
  };
}

function failResponse(
  config: InternalAxiosRequestConfig,
  status: number,
  message: string,
  extraHeaders: Record<string, string> = {}
) {
  const headers = new AxiosHeaders(extraHeaders);
  return new AxiosError(message, 'ERR_BAD_REQUEST', config, undefined, {
    data: { message },
    status,
    statusText: String(status),
    headers,
    config,
  });
}

describe('Private Room Hub & Realtime Lobby (Tab 3)', () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeEach(() => {
    localStorage.clear();
    clearRoomPlayerProfileCache();
    localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, 'valid-room-jwt');
    localStorage.setItem('codearena.auth.user', JSON.stringify(HOST_USER));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
    localStorage.clear();
    clearRoomPlayerProfileCache();
  });

  it('creates SOLO (custom duration) and TURN_BASED (locked 60m) rooms and navigates to lobby', async () => {
    let roomState = makeRoom({ guestId: null });
    const createdPayloads: unknown[] = [];

    httpClient.defaults.adapter = async (config) => {
      const url = config.url ?? '';
      if (url === '/users/me') return okResponse(config, HOST_USER);
      if (url === '/matches/active') {
        return okResponse(config, { match: null, room: null, serverTime: '2026-12-26T00:00:00Z' });
      }
      if (url === '/rooms' && config.method === 'post') {
        const body = JSON.parse(String(config.data)) as {
          mode: 'SOLO' | 'TURN_BASED';
          durationMinutes: number;
          isRanked: boolean;
        };
        createdPayloads.push(body);
        roomState = makeRoom({
          roomCode: body.mode === 'TURN_BASED' ? 'TB60MM' : 'SL45MM',
          mode: body.mode,
          durationMinutes: body.durationMinutes,
          hostRankedAgreed: body.isRanked,
          guestId: null,
        });
        return okResponse(config, roomState, 201);
      }
      if (url === `/rooms/${roomState.roomCode}`) return okResponse(config, roomState);
      return okResponse(config, {});
    };

    const soloView = renderPrivateRoom('/rooms');
    fireEvent.click(await screen.findByRole('button', { name: '45m' }));
    fireEvent.click(screen.getByRole('button', { name: /Tạo phòng đấu/i }));

    await waitFor(() => {
      expect(screen.getByTestId('location-probe')).toHaveTextContent('/rooms/SL45MM');
    });
    expect(createdPayloads[0]).toEqual({
      mode: 'SOLO',
      durationMinutes: 45,
      isRanked: false,
    });
    soloView.unmount();

    renderPrivateRoom('/rooms');
    fireEvent.click(await screen.findByRole('radio', { name: /Đấu luân phiên/i }));
    expect(screen.getByText('60 phút (6 lượt × 10 phút)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Tạo phòng đấu/i }));

    await waitFor(() => {
      expect(screen.getByTestId('location-probe')).toHaveTextContent('/rooms/TB60MM');
    });
    expect(createdPayloads[1]).toEqual({
      mode: 'TURN_BASED',
      durationMinutes: 60,
      isRanked: false,
    });
  });

  it('handles RoomCodeInput join errors for 403 kicked and 429 Retry-After', async () => {
    let callCount = 0;

    httpClient.defaults.adapter = async (config) => {
      const url = config.url ?? '';
      if (url === '/users/me') return okResponse(config, HOST_USER);
      if (url === '/matches/active') {
        return okResponse(config, { match: null, room: null, serverTime: '2026-12-26T00:00:00Z' });
      }
      if (url === '/rooms/join') {
        callCount += 1;
        if (callCount === 1) {
          throw failResponse(config, 403, 'User was kicked from this room');
        }
        throw failResponse(config, 429, 'Too many attempts', { 'retry-after': '42' });
      }
      return okResponse(config, {});
    };

    renderPrivateRoom('/rooms');
    const codeInput = await screen.findByLabelText('Mã phòng 6 ký tự');

    fireEvent.change(codeInput, { target: { value: 'KICK01' } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/đã bị mời khỏi phòng/i);

    fireEvent.change(codeInput, { target: { value: 'RATE02' } });
    fireEvent.click(screen.getByRole('button', { name: /Vào phòng/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/42 giây/i);
  });

  it('copies room code, confirms Kick, resets Ready on Ranked consent toggle, and starts SOLO / TURN_BASED matches', async () => {
    let room = makeRoom({ hostReady: true, guestReady: true, status: 'READY' });

    httpClient.defaults.adapter = async (config) => {
      const url = config.url ?? '';
      if (url === '/users/me') return okResponse(config, HOST_USER);
      if (url === `/users/${GUEST_PROFILE.id}/profile`) return okResponse(config, GUEST_PROFILE);
      if (url === `/rooms/${room.roomCode}` && config.method === 'get') {
        return okResponse(config, room);
      }
      if (url === `/rooms/${room.roomCode}/ranked-consent`) {
        const body = JSON.parse(String(config.data)) as { agreed: boolean };
        room = {
          ...room,
          hostRankedAgreed: body.agreed,
          guestRankedAgreed: true,
          isRanked: body.agreed,
          hostReady: false,
          guestReady: false,
          status: 'WAITING',
        };
        return okResponse(config, {
          roomCode: room.roomCode,
          hostRankedAgreed: room.hostRankedAgreed,
          guestRankedAgreed: room.guestRankedAgreed,
          isRanked: room.isRanked,
          hostReady: room.hostReady,
          guestReady: room.guestReady,
          roomStatus: room.status,
        });
      }
      if (url === `/rooms/${room.roomCode}/ready`) {
        const body = JSON.parse(String(config.data)) as { ready: boolean };
        room = {
          ...room,
          hostReady: body.ready,
          guestReady: true,
          status: body.ready ? 'READY' : 'WAITING',
        };
        return okResponse(config, {
          roomCode: room.roomCode,
          hostReady: room.hostReady,
          guestReady: room.guestReady,
          roomStatus: room.status,
        });
      }
      if (url === `/rooms/${room.roomCode}/start`) {
        room = { ...room, status: 'IN_PROGRESS' };
        return okResponse(config, {
          roomCode: room.roomCode,
          matchId: 777,
          roomStatus: 'IN_PROGRESS',
          message: 'Started',
        });
      }
      if (url === `/rooms/${room.roomCode}/kick`) {
        room = { ...room, guestId: null, guestReady: false, guestRankedAgreed: false, isRanked: false, status: 'WAITING' };
        return okResponse(config, {
          roomCode: room.roomCode,
          kickedUserId: GUEST_PROFILE.id,
          message: 'Kicked',
        });
      }
      return okResponse(config, {});
    };

    const view = renderPrivateRoom('/rooms/AB12CD');
    expect(await screen.findByText('Guest Minh')).toBeInTheDocument();

    // Copy invite code
    fireEvent.click(screen.getAllByRole('button', { name: /Sao chép mã/i })[0]);
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('AB12CD');

    // Toggle Ranked consent -> resets Ready flags and disables Start
    const rankedSwitch = screen.getByRole('switch', { name: 'Xác nhận chế độ Ranked' });
    fireEvent.click(rankedSwitch);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Bắt đầu trận đấu/i })).toBeDisabled();
    });

    // Re-ready -> Start enabled -> navigates to SOLO match
    fireEvent.click(screen.getByRole('button', { name: /^Sẵn sàng$/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Bắt đầu trận đấu/i })).toBeEnabled();
    });

    fireEvent.click(screen.getByRole('button', { name: /Bắt đầu trận đấu/i }));
    await waitFor(() => {
      expect(screen.getByTestId('location-probe')).toHaveTextContent('/matches/777');
    });
    view.unmount();

    // TURN_BASED Start navigates to /matches/:id/turn-based, and Kick dialog clears guest slot
    room = makeRoom({
      roomCode: 'TB9999',
      mode: 'TURN_BASED',
      durationMinutes: 60,
      hostReady: true,
      guestReady: true,
      status: 'READY',
    });
    const tbView = renderPrivateRoom('/rooms/TB9999');
    expect(await screen.findByText('Guest Minh')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Kick/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Xác nhận Kick/i }));
    expect(await screen.findByText('Đang chờ đối thủ vào phòng')).toBeInTheDocument();
    tbView.unmount();

    room = makeRoom({
      roomCode: 'TB8888',
      mode: 'TURN_BASED',
      durationMinutes: 60,
      hostReady: true,
      guestReady: true,
      status: 'READY',
    });
    renderPrivateRoom('/rooms/TB8888');
    await screen.findByText('Guest Minh');
    fireEvent.click(screen.getByRole('button', { name: /Bắt đầu trận đấu/i }));
    await waitFor(() => {
      expect(screen.getByTestId('location-probe')).toHaveTextContent('/matches/777/turn-based');
    });
  });

  it('confirms Host Leave and creates inherited room on FINISHED Rematch (D4)', async () => {
    let room = makeRoom({ roomCode: 'FIN123', mode: 'TURN_BASED', durationMinutes: 60, isRanked: true, status: 'FINISHED' });
    let rematchPayload: unknown = null;

    httpClient.defaults.adapter = async (config) => {
      const url = config.url ?? '';
      if (url === '/users/me') return okResponse(config, HOST_USER);
      if (url === `/users/${GUEST_PROFILE.id}/profile`) return okResponse(config, GUEST_PROFILE);
      if (url === '/rooms' && config.method === 'post') {
        rematchPayload = JSON.parse(String(config.data));
        room = makeRoom({ roomCode: 'NEW456', mode: 'TURN_BASED', durationMinutes: 60, guestId: null, status: 'WAITING' });
        return okResponse(config, room, 201);
      }
      if (url === `/rooms/${room.roomCode}`) return okResponse(config, room);
      if (url === '/rooms/OPN123') {
        return okResponse(config, makeRoom({ roomCode: 'OPN123', status: 'WAITING' }));
      }
      if (url === '/rooms/OPN123/leave') {
        return okResponse(config, {
          roomCode: 'OPN123',
          userId: HOST_USER.id,
          action: 'LEFT',
          roomStatus: 'CLOSED',
        });
      }
      return okResponse(config, {});
    };

    const rematchView = renderPrivateRoom('/rooms/FIN123');
    fireEvent.click(await screen.findByRole('button', { name: /Đấu lại \(Rematch\)/i }));
    await waitFor(() => {
      expect(screen.getByTestId('location-probe')).toHaveTextContent('/rooms/NEW456');
    });
    expect(rematchPayload).toEqual({
      mode: 'TURN_BASED',
      durationMinutes: 60,
      isRanked: true,
    });
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('NEW456');
    rematchView.unmount();

    renderPrivateRoom('/rooms/OPN123');
    fireEvent.click(await screen.findByRole('button', { name: /Rời phòng/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Đóng và rời phòng/i }));
    await waitFor(() => {
      expect(screen.getByTestId('location-probe')).toHaveTextContent('/rooms');
    });
  });
});
