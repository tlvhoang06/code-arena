import { isAxiosError } from 'axios';
import { ApiClientError, httpClient } from '@/core/api/httpClient';
import { ACCESS_TOKEN_STORAGE_KEY } from '@/core/auth';
import { createStompTopicSubscription, type StompEnvelope } from '@/core/realtime';
import type {
  ActiveSessionResponse,
  AuthUser,
  CreateRoomRequest,
  KickGuestResponse,
  LeaveRoomResponse,
  MatchMode,
  PublicUserProfile,
  RankedConsentResponse,
  RoomDetail,
  RoomMode,
  RoomReadyResponse,
  RoomStatus,
  StartRoomResponse,
} from '@/core/types/api';

export const ROOM_FALLBACK_POLL_MS = 2500;
export const ROOM_CODE_LENGTH = 6;
export const MIN_DURATION_MINUTES = 5;
export const MAX_DURATION_MINUTES = 120;
export const DEFAULT_DURATION_MINUTES = 30;
export const TURN_BASED_DURATION_MINUTES = 60;

export const isRoomMockFlagEnabled = import.meta.env.VITE_ROOM_MOCK === 'true';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Normalizes any raw room code input into uppercase alphanumeric characters capped at 6 chars. */
export function normalizeRoomCode(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, ROOM_CODE_LENGTH);
}

export interface RoomPlayerProfile {
  id: number;
  displayName: string;
  username?: string;
  eloRating: number;
  rankTitle: string;
  avatarUrl?: string | null;
}

export interface RoomTopicData {
  roomCode: string;
  guestId?: number;
  guestDisplayName?: string | null;
  userId?: number;
  role?: 'HOST' | 'GUEST';
  kickedUserId?: number;
  kickedDisplayName?: string | null;
  hostReady?: boolean;
  guestReady?: boolean;
  hostRankedAgreed?: boolean;
  guestRankedAgreed?: boolean;
  isRanked?: boolean;
  matchId?: number;
  mode?: MatchMode;
  roomStatus?: RoomStatus;
  reason?: string;
}

export interface RoomApiError {
  status: number | null;
  message: string;
  retryAfterSeconds: number | null;
}

function parseRetryAfterSeconds(headers: unknown): number | null {
  if (!headers || typeof headers !== 'object') {
    return null;
  }
  const map = headers as Record<string, unknown> & { get?: (key: string) => unknown };
  const raw =
    typeof map.get === 'function'
      ? map.get('retry-after')
      : (map['retry-after'] ?? map['Retry-After']);
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.ceil(raw);
  }
  if (typeof raw === 'string') {
    const parsed = Number(raw.trim());
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.ceil(parsed);
    }
  }
  return null;
}

/**
 * Extracts HTTP status, retry-after seconds, and a crisp Vietnamese error message from Private Room API failures.
 */
export function extractRoomApiError(error: unknown): RoomApiError {
  let status: number | null = null;
  let serverMessage = '';
  let retryAfterSeconds: number | null = null;

  if (error instanceof ApiClientError) {
    if (error.isNetworkError) {
      return {
        status: null,
        message: 'Không thể kết nối tới máy chủ. Vui lòng thử lại.',
        retryAfterSeconds: null,
      };
    }
    status = error.status || null;
    serverMessage = error.message;
    retryAfterSeconds = error.retryAfterSeconds;
  } else if (isAxiosError<{ message?: string }>(error)) {
    status = error.response?.status ?? null;
    serverMessage =
      typeof error.response?.data?.message === 'string' ? error.response.data.message : '';
    retryAfterSeconds = parseRetryAfterSeconds(error.response?.headers);
  } else {
    return {
      status: null,
      message:
        error instanceof Error && error.message
          ? error.message
          : 'Đã có lỗi xảy ra. Vui lòng thử lại.',
      retryAfterSeconds: null,
    };
  }

  if (status === 429) {
    return {
      status,
      message: retryAfterSeconds
        ? `Bạn thao tác quá nhanh. Vui lòng chờ ${retryAfterSeconds} giây trước khi thử lại.`
        : 'Bạn đã nhập sai mã phòng quá nhiều lần. Vui lòng chờ một lát rồi thử lại.',
      retryAfterSeconds,
    };
  }
  if (status === 404) {
    return {
      status,
      message: 'Không tìm thấy phòng với mã này. Vui lòng kiểm tra lại mã 6 ký tự.',
      retryAfterSeconds,
    };
  }
  if (status === 403) {
    if (/kicked/i.test(serverMessage)) {
      return {
        status,
        message: 'Bạn đã bị mời khỏi phòng này và không thể tham gia lại.',
        retryAfterSeconds,
      };
    }
    return {
      status,
      message: 'Bạn không có quyền thực hiện thao tác này trong phòng.',
      retryAfterSeconds,
    };
  }
  if (status === 409) {
    if (/active match/i.test(serverMessage)) {
      return {
        status,
        message: /player of this room/i.test(serverMessage)
          ? 'Một trong hai đấu thủ đang có trận đấu chưa kết thúc.'
          : 'Bạn đang có trận đấu chưa kết thúc. Hãy hoàn tất trận hiện tại trước.',
        retryAfterSeconds,
      };
    }
    if (/already in a private room/i.test(serverMessage)) {
      return {
        status,
        message: 'Bạn đang ở trong một phòng riêng khác. Hãy rời phòng đó trước.',
        retryAfterSeconds,
      };
    }
    if (/matchmaking queue/i.test(serverMessage)) {
      return {
        status,
        message: 'Bạn đang ở trong hàng chờ tìm trận 1vs1. Hãy hủy tìm trận trước.',
        retryAfterSeconds,
      };
    }
    if (/already started/i.test(serverMessage)) {
      return {
        status,
        message: 'Trận đấu của phòng này đã bắt đầu.',
        retryAfterSeconds,
      };
    }
    if (/not ready/i.test(serverMessage)) {
      return {
        status,
        message: 'Cả hai đấu thủ cần nhấn Sẵn sàng trước khi bắt đầu trận đấu.',
        retryAfterSeconds,
      };
    }
    if (/no eligible problem/i.test(serverMessage)) {
      return {
        status,
        message: 'Hiện chưa có đề bài phù hợp cho cả hai đấu thủ. Vui lòng thử lại sau.',
        retryAfterSeconds,
      };
    }
    if (/room code/i.test(serverMessage)) {
      return {
        status,
        message: 'Không thể cấp phát mã phòng lúc này. Vui lòng thử lại.',
        retryAfterSeconds,
      };
    }
    return {
      status,
      message: serverMessage || 'Phòng đã đầy hoặc không còn ở trạng thái chờ.',
      retryAfterSeconds,
    };
  }
  if (status === 400) {
    if (/own room/i.test(serverMessage) || /host/i.test(serverMessage)) {
      return {
        status,
        message: 'Bạn đã là chủ phòng của phòng này.',
        retryAfterSeconds,
      };
    }
    return {
      status,
      message: serverMessage || 'Dữ liệu phòng không hợp lệ. Vui lòng kiểm tra lại.',
      retryAfterSeconds,
    };
  }

  return {
    status,
    message: serverMessage || 'Không thể kết nối tới máy chủ. Vui lòng thử lại.',
    retryAfterSeconds,
  };
}

export interface PrivateRoomApi {
  readonly isMock: boolean;
  createRoom: (request: CreateRoomRequest) => Promise<RoomDetail>;
  joinRoom: (roomCode: string) => Promise<RoomDetail>;
  getRoom: (roomCode: string) => Promise<RoomDetail>;
  leaveRoom: (roomCode: string) => Promise<LeaveRoomResponse>;
  kickGuest: (roomCode: string) => Promise<KickGuestResponse>;
  setReady: (roomCode: string, ready: boolean) => Promise<RoomReadyResponse>;
  setRankedConsent: (roomCode: string, agreed: boolean) => Promise<RankedConsentResponse>;
  startRoom: (roomCode: string) => Promise<StartRoomResponse>;
  getActiveSession: () => Promise<ActiveSessionResponse>;
  getPlayerProfile: (userId: number) => Promise<RoomPlayerProfile | null>;
  subscribeRoom: (
    roomCode: string,
    handlers: {
      onMessage: (envelope: StompEnvelope<RoomTopicData>) => void;
      onPoll: () => void | Promise<void>;
      onConnectionChange?: (connected: boolean) => void;
    }
  ) => () => void;
}

export interface MockPrivateRoomApi extends PrivateRoomApi {
  readonly isMock: true;
  simulateGuestJoin: (roomCode: string) => void;
  simulateOpponentReady: (roomCode: string, ready?: boolean) => void;
  simulateOpponentRankedConsent: (roomCode: string, agreed?: boolean) => void;
  simulateMatchFinished: (roomCode: string) => void;
}

export function isMockPrivateRoomApi(api: PrivateRoomApi): api is MockPrivateRoomApi {
  return api.isMock && 'simulateGuestJoin' in api;
}

const playerProfileCache = new Map<number, RoomPlayerProfile>();

/** Clears the session-scoped user profile cache (useful between tests). */
export function clearRoomPlayerProfileCache(): void {
  playerProfileCache.clear();
}

export const httpPrivateRoomApi: PrivateRoomApi = {
  isMock: false,
  createRoom: async (request) => {
    const response = await httpClient.post<RoomDetail>('/rooms', request);
    return response.data;
  },
  joinRoom: async (roomCode) => {
    const response = await httpClient.post<RoomDetail>('/rooms/join', {
      roomCode: normalizeRoomCode(roomCode),
    });
    return response.data;
  },
  getRoom: async (roomCode) => {
    const response = await httpClient.get<RoomDetail>(`/rooms/${normalizeRoomCode(roomCode)}`);
    return response.data;
  },
  leaveRoom: async (roomCode) => {
    const response = await httpClient.post<LeaveRoomResponse>(
      `/rooms/${normalizeRoomCode(roomCode)}/leave`
    );
    return response.data;
  },
  kickGuest: async (roomCode) => {
    const response = await httpClient.post<KickGuestResponse>(
      `/rooms/${normalizeRoomCode(roomCode)}/kick`
    );
    return response.data;
  },
  setReady: async (roomCode, ready) => {
    const response = await httpClient.post<RoomReadyResponse>(
      `/rooms/${normalizeRoomCode(roomCode)}/ready`,
      { ready }
    );
    return response.data;
  },
  setRankedConsent: async (roomCode, agreed) => {
    const response = await httpClient.patch<RankedConsentResponse>(
      `/rooms/${normalizeRoomCode(roomCode)}/ranked-consent`,
      { agreed }
    );
    return response.data;
  },
  startRoom: async (roomCode) => {
    const response = await httpClient.post<StartRoomResponse>(
      `/rooms/${normalizeRoomCode(roomCode)}/start`
    );
    return response.data;
  },
  getActiveSession: async () => {
    const response = await httpClient.get<ActiveSessionResponse>('/matches/active');
    return response.data;
  },
  getPlayerProfile: async (userId) => {
    const cached = playerProfileCache.get(userId);
    if (cached) {
      return cached;
    }
    try {
      const response = await httpClient.get<PublicUserProfile>(`/users/${userId}/profile`);
      const data = response.data;
      const profile: RoomPlayerProfile = {
        id: data.id,
        displayName: data.displayName,
        username: data.username,
        eloRating: data.eloRating,
        rankTitle: data.rankTitle,
        avatarUrl: data.avatarUrl,
      };
      playerProfileCache.set(userId, profile);
      return profile;
    } catch {
      return null;
    }
  },
  subscribeRoom: (roomCode, handlers) =>
    createStompTopicSubscription<RoomTopicData>({
      destination: `/topic/room/${normalizeRoomCode(roomCode)}`,
      getAccessToken: () => {
        try {
          return localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
        } catch {
          return null;
        }
      },
      fallbackPollMs: ROOM_FALLBACK_POLL_MS,
      onMessage: handlers.onMessage,
      onPoll: handlers.onPoll,
      onConnectionChange: handlers.onConnectionChange,
    }),
};

// ---------------------------------------------------------------------------
// Controlled DEV/Mock store (active ONLY when `isDevMockSession` or `VITE_ROOM_MOCK=true`)
// ---------------------------------------------------------------------------

const MOCK_OPPONENT: RoomPlayerProfile = {
  id: 9202,
  displayName: 'Gia Huy',
  username: 'gia_huy',
  eloRating: 1460,
  rankTitle: 'Specialist',
  avatarUrl: null,
};

const MOCK_SEED_CODE = 'DEMO26';

let mockRoomSeq = 100;
const mockRooms = new Map<string, RoomDetail>();
const mockKickedUsers = new Map<string, Set<number>>();
const mockListeners = new Map<string, Set<(envelope: StompEnvelope<RoomTopicData>) => void>>();
const mockStartedMatches = new Map<string, { matchId: number; mode: MatchMode }>();

function ensureSeedRoom(): void {
  if (mockRooms.has(MOCK_SEED_CODE)) {
    return;
  }
  const now = new Date().toISOString();
  mockRooms.set(MOCK_SEED_CODE, {
    id: 1,
    roomCode: MOCK_SEED_CODE,
    hostId: MOCK_OPPONENT.id,
    guestId: null,
    mode: 'SOLO',
    isRanked: false,
    hostRankedAgreed: false,
    guestRankedAgreed: false,
    hostReady: false,
    guestReady: false,
    durationMinutes: DEFAULT_DURATION_MINUTES,
    status: 'WAITING',
    lastActivityAt: now,
    createdAt: now,
  });
}

function generateMockRoomCode(): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    let code = '';
    for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
      code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
    }
    if (!mockRooms.has(code)) {
      return code;
    }
  }
  return `RM${String(mockRoomSeq).slice(-4).padStart(4, '0')}`;
}

function emitMockRoomEvent(code: string, type: string, data: RoomTopicData): void {
  const listeners = mockListeners.get(code);
  if (!listeners) {
    return;
  }
  const envelope: StompEnvelope<RoomTopicData> = {
    type,
    serverTime: new Date().toISOString(),
    data,
  };
  listeners.forEach((fn) => fn(envelope));
}

function makeMockHttpError(status: number, message: string, retryAfter?: number): never {
  const headers = retryAfter ? { 'retry-after': String(retryAfter) } : {};
  const err = Object.assign(new Error(message), {
    isAxiosError: true,
    response: { status, data: { message }, headers },
  });
  throw err;
}

/** Resets in-memory mock room store (for isolated unit tests). */
export function resetMockPrivateRooms(): void {
  mockRooms.clear();
  mockKickedUsers.clear();
  mockListeners.clear();
  mockStartedMatches.clear();
  ensureSeedRoom();
}

/**
 * In-memory DEV/mock implementation activated ONLY when `VITE_ROOM_MOCK=true`
 * or when a developer switches to a mock role via `DevRoleSwitcher`.
 */
export function createMockPrivateRoomApi(me: AuthUser | null): MockPrivateRoomApi {
  ensureSeedRoom();
  const meId = me?.id ?? 1;
  const meProfile: RoomPlayerProfile = {
    id: meId,
    displayName: me?.displayName ?? 'Dev Coder',
    username: me?.username,
    eloRating: me?.eloRating ?? 1420,
    rankTitle: me?.rankTitle ?? 'Pupil',
    avatarUrl: me?.avatarUrl ?? null,
  };

  const requireRoom = (rawCode: string): RoomDetail => {
    const code = normalizeRoomCode(rawCode);
    const room = mockRooms.get(code);
    if (!room) {
      makeMockHttpError(404, 'Room not found');
    }
    return room;
  };

  const updateRoom = (room: RoomDetail): RoomDetail => {
    const next: RoomDetail = { ...room, lastActivityAt: new Date().toISOString() };
    mockRooms.set(next.roomCode, next);
    return next;
  };

  return {
    isMock: true,
    createRoom: async (request) => {
      const mode: RoomMode = request.mode ?? 'SOLO';
      const durationMinutes =
        mode === 'TURN_BASED'
          ? TURN_BASED_DURATION_MINUTES
          : Math.min(
              MAX_DURATION_MINUTES,
              Math.max(MIN_DURATION_MINUTES, request.durationMinutes ?? DEFAULT_DURATION_MINUTES)
            );
      const code = generateMockRoomCode();
      const now = new Date().toISOString();
      const room: RoomDetail = {
        id: mockRoomSeq++,
        roomCode: code,
        hostId: meId,
        guestId: null,
        mode,
        isRanked: false,
        hostRankedAgreed: Boolean(request.isRanked),
        guestRankedAgreed: false,
        hostReady: false,
        guestReady: false,
        durationMinutes,
        status: 'WAITING',
        lastActivityAt: now,
        createdAt: now,
      };
      mockRooms.set(code, room);
      return { ...room };
    },
    joinRoom: async (rawCode) => {
      const room = requireRoom(rawCode);
      if (mockKickedUsers.get(room.roomCode)?.has(meId)) {
        makeMockHttpError(403, 'User was kicked from this room');
      }
      if (room.hostId === meId) {
        return { ...room };
      }
      if (room.guestId !== null && room.guestId !== meId) {
        makeMockHttpError(409, 'Room is full');
      }
      const next = updateRoom({ ...room, guestId: meId, status: 'WAITING' });
      emitMockRoomEvent(next.roomCode, 'PLAYER_JOINED', {
        roomCode: next.roomCode,
        guestId: meId,
        guestDisplayName: meProfile.displayName,
      });
      return { ...next };
    },
    getRoom: async (rawCode) => ({ ...requireRoom(rawCode) }),
    leaveRoom: async (rawCode) => {
      const room = requireRoom(rawCode);
      if (room.hostId === meId) {
        const next = updateRoom({ ...room, status: 'CLOSED' });
        emitMockRoomEvent(next.roomCode, 'PLAYER_LEFT', {
          roomCode: next.roomCode,
          userId: meId,
          role: 'HOST',
          roomStatus: next.status,
        });
        return { roomCode: next.roomCode, userId: meId, action: 'LEFT', roomStatus: next.status };
      }
      const next = updateRoom({
        ...room,
        guestId: null,
        guestReady: false,
        hostReady: false,
        guestRankedAgreed: false,
        isRanked: false,
        status: 'WAITING',
      });
      emitMockRoomEvent(next.roomCode, 'PLAYER_LEFT', {
        roomCode: next.roomCode,
        userId: meId,
        role: 'GUEST',
        roomStatus: next.status,
      });
      return { roomCode: next.roomCode, userId: meId, action: 'LEFT', roomStatus: next.status };
    },
    kickGuest: async (rawCode) => {
      const room = requireRoom(rawCode);
      if (room.guestId === null) {
        makeMockHttpError(409, 'No guest in room');
      }
      const kickedId = room.guestId;
      const set = mockKickedUsers.get(room.roomCode) ?? new Set<number>();
      set.add(kickedId);
      mockKickedUsers.set(room.roomCode, set);
      const next = updateRoom({
        ...room,
        guestId: null,
        guestReady: false,
        guestRankedAgreed: false,
        isRanked: false,
        status: 'WAITING',
      });
      emitMockRoomEvent(next.roomCode, 'PLAYER_KICKED', {
        roomCode: next.roomCode,
        kickedUserId: kickedId,
        kickedDisplayName: MOCK_OPPONENT.displayName,
        roomStatus: next.status,
      });
      return { roomCode: next.roomCode, kickedUserId: kickedId, message: 'Guest kicked' };
    },
    setReady: async (rawCode, ready) => {
      const room = requireRoom(rawCode);
      const isHost = room.hostId === meId;
      const hostReady = isHost ? ready : room.hostReady;
      const guestReady = isHost ? room.guestReady : ready;
      const status: RoomStatus =
        room.guestId !== null && hostReady && guestReady ? 'READY' : 'WAITING';
      const next = updateRoom({ ...room, hostReady, guestReady, status });
      const payload: RoomReadyResponse = {
        roomCode: next.roomCode,
        hostReady: next.hostReady,
        guestReady: next.guestReady,
        roomStatus: next.status,
      };
      emitMockRoomEvent(next.roomCode, 'ROOM_READY_UPDATED', payload);
      return payload;
    },
    setRankedConsent: async (rawCode, agreed) => {
      const room = requireRoom(rawCode);
      const isHost = room.hostId === meId;
      const hostRankedAgreed = isHost ? agreed : room.hostRankedAgreed;
      const guestRankedAgreed = isHost ? room.guestRankedAgreed : agreed;
      const nextIsRanked = hostRankedAgreed && guestRankedAgreed;
      const rankedChanged = nextIsRanked !== room.isRanked;
      const hostReady = rankedChanged ? false : room.hostReady;
      const guestReady = rankedChanged ? false : room.guestReady;
      const status: RoomStatus =
        room.guestId !== null && hostReady && guestReady ? 'READY' : 'WAITING';
      const next = updateRoom({
        ...room,
        hostRankedAgreed,
        guestRankedAgreed,
        isRanked: nextIsRanked,
        hostReady,
        guestReady,
        status,
      });
      const payload: RankedConsentResponse = {
        roomCode: next.roomCode,
        hostRankedAgreed: next.hostRankedAgreed,
        guestRankedAgreed: next.guestRankedAgreed,
        isRanked: next.isRanked,
        hostReady: next.hostReady,
        guestReady: next.guestReady,
        roomStatus: next.status,
      };
      emitMockRoomEvent(next.roomCode, 'RANKED_CONSENT_UPDATED', payload);
      return payload;
    },
    startRoom: async (rawCode) => {
      const room = requireRoom(rawCode);
      if (room.status !== 'READY') {
        makeMockHttpError(409, 'Room is not ready');
      }
      const matchId = room.mode === 'TURN_BASED' ? 9002 : 9001;
      const matchMode: MatchMode = room.mode === 'TURN_BASED' ? 'TURN_BASED' : 'PRIVATE_ROOM';
      const next = updateRoom({ ...room, status: 'IN_PROGRESS' });
      mockStartedMatches.set(next.roomCode, { matchId, mode: matchMode });
      emitMockRoomEvent(next.roomCode, 'ROOM_MATCH_STARTED', {
        roomCode: next.roomCode,
        matchId,
        mode: matchMode,
        roomStatus: 'IN_PROGRESS',
      });
      return {
        roomCode: next.roomCode,
        matchId,
        roomStatus: 'IN_PROGRESS',
        message: 'Match started',
      };
    },
    getActiveSession: async () => {
      for (const room of mockRooms.values()) {
        if (
          (room.hostId === meId || room.guestId === meId) &&
          (room.status === 'WAITING' || room.status === 'READY' || room.status === 'IN_PROGRESS')
        ) {
          const started = mockStartedMatches.get(room.roomCode);
          return {
            match: null,
            room: {
              roomCode: room.roomCode,
              role: room.hostId === meId ? 'HOST' : 'GUEST',
              status: room.status,
              mode: room.mode,
              matchId: started?.matchId ?? null,
            },
            serverTime: new Date().toISOString(),
          };
        }
      }
      return { match: null, room: null, serverTime: new Date().toISOString() };
    },
    getPlayerProfile: async (userId) => {
      if (userId === meId) {
        return meProfile;
      }
      if (userId === MOCK_OPPONENT.id) {
        return MOCK_OPPONENT;
      }
      return {
        id: userId,
        displayName: `Đấu thủ #${userId}`,
        eloRating: 1350,
        rankTitle: 'Pupil',
        avatarUrl: null,
      };
    },
    subscribeRoom: (rawCode, handlers) => {
      const code = normalizeRoomCode(rawCode);
      const set = mockListeners.get(code) ?? new Set();
      set.add(handlers.onMessage);
      mockListeners.set(code, set);
      handlers.onConnectionChange?.(true);
      return () => {
        set.delete(handlers.onMessage);
        if (set.size === 0) {
          mockListeners.delete(code);
        }
      };
    },
    simulateGuestJoin: (rawCode) => {
      const room = mockRooms.get(normalizeRoomCode(rawCode));
      if (!room || room.guestId !== null || room.status !== 'WAITING') {
        return;
      }
      const next = updateRoom({ ...room, guestId: MOCK_OPPONENT.id });
      emitMockRoomEvent(next.roomCode, 'PLAYER_JOINED', {
        roomCode: next.roomCode,
        guestId: MOCK_OPPONENT.id,
        guestDisplayName: MOCK_OPPONENT.displayName,
      });
    },
    simulateOpponentReady: (rawCode, ready = true) => {
      const room = mockRooms.get(normalizeRoomCode(rawCode));
      if (!room || room.guestId === null || room.status === 'IN_PROGRESS' || room.status === 'CLOSED') {
        return;
      }
      const oppIsHost = room.hostId !== meId;
      const hostReady = oppIsHost ? ready : room.hostReady;
      const guestReady = oppIsHost ? room.guestReady : ready;
      const status: RoomStatus = hostReady && guestReady ? 'READY' : 'WAITING';
      const next = updateRoom({ ...room, hostReady, guestReady, status });
      emitMockRoomEvent(next.roomCode, 'ROOM_READY_UPDATED', {
        roomCode: next.roomCode,
        hostReady: next.hostReady,
        guestReady: next.guestReady,
        roomStatus: next.status,
      });
    },
    simulateOpponentRankedConsent: (rawCode, agreed = true) => {
      const room = mockRooms.get(normalizeRoomCode(rawCode));
      if (!room || room.guestId === null || room.status === 'IN_PROGRESS' || room.status === 'CLOSED') {
        return;
      }
      const oppIsHost = room.hostId !== meId;
      const hostRankedAgreed = oppIsHost ? agreed : room.hostRankedAgreed;
      const guestRankedAgreed = oppIsHost ? room.guestRankedAgreed : agreed;
      const nextIsRanked = hostRankedAgreed && guestRankedAgreed;
      const rankedChanged = nextIsRanked !== room.isRanked;
      const hostReady = rankedChanged ? false : room.hostReady;
      const guestReady = rankedChanged ? false : room.guestReady;
      const status: RoomStatus = hostReady && guestReady ? 'READY' : 'WAITING';
      const next = updateRoom({
        ...room,
        hostRankedAgreed,
        guestRankedAgreed,
        isRanked: nextIsRanked,
        hostReady,
        guestReady,
        status,
      });
      emitMockRoomEvent(next.roomCode, 'RANKED_CONSENT_UPDATED', {
        roomCode: next.roomCode,
        hostRankedAgreed: next.hostRankedAgreed,
        guestRankedAgreed: next.guestRankedAgreed,
        isRanked: next.isRanked,
        hostReady: next.hostReady,
        guestReady: next.guestReady,
        roomStatus: next.status,
      });
    },
    simulateMatchFinished: (rawCode) => {
      const room = mockRooms.get(normalizeRoomCode(rawCode));
      if (!room) {
        return;
      }
      updateRoom({ ...room, status: 'FINISHED' });
      emitMockRoomEvent(room.roomCode, 'ROOM_READY_UPDATED', {
        roomCode: room.roomCode,
        hostReady: room.hostReady,
        guestReady: room.guestReady,
        roomStatus: 'FINISHED',
      });
    },
  };
}
