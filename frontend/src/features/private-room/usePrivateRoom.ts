import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AuthUser, MatchMode, RoomDetail } from '@/core/types/api';
import { toast } from '@/shared/ui';
import {
  createMockPrivateRoomApi,
  extractRoomApiError,
  httpPrivateRoomApi,
  isRoomMockFlagEnabled,
  normalizeRoomCode,
  type PrivateRoomApi,
  type RoomApiError,
  type RoomPlayerProfile,
} from './privateRoomApi';

export interface StartedRoomMatch {
  matchId: number;
  mode: MatchMode;
}

export interface UsePrivateRoomOptions {
  roomCode: string | undefined;
  user: AuthUser | null;
  isDevMockSession: boolean;
}

function userToProfile(user: AuthUser): RoomPlayerProfile {
  return {
    id: user.id,
    displayName: user.displayName,
    username: user.username,
    eloRating: user.eloRating,
    rankTitle: user.rankTitle,
    avatarUrl: user.avatarUrl ?? null,
  };
}

/**
 * Manages a Private Room lobby lifecycle with STOMP subscription, REST polling fallback,
 * profile hydration, kick detection, Ranked consent reset notices, and D4 rematch creation.
 */
export function usePrivateRoom({
  roomCode,
  user,
  isDevMockSession,
}: UsePrivateRoomOptions) {
  const normalizedCode = useMemo(() => normalizeRoomCode(roomCode ?? ''), [roomCode]);
  const api: PrivateRoomApi = useMemo(
    () =>
      isDevMockSession || isRoomMockFlagEnabled
        ? createMockPrivateRoomApi(user)
        : httpPrivateRoomApi,
    [isDevMockSession, user]
  );

  const [room, setRoom] = useState<RoomDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<RoomApiError | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [connected, setConnected] = useState<boolean>(false);
  const [kickedMe, setKickedMe] = useState<boolean>(false);
  const [expiredNotice, setExpiredNotice] = useState<boolean>(false);
  const [startedMatch, setStartedMatch] = useState<StartedRoomMatch | null>(null);
  const [profiles, setProfiles] = useState<Record<number, RoomPlayerProfile>>(() =>
    user ? { [user.id]: userToProfile(user) } : {}
  );

  const prevRoomRef = useRef<RoomDetail | null>(null);
  const selfLeavingRef = useRef<boolean>(false);

  const hydrateProfile = useCallback(
    async (userId: number | null) => {
      if (!userId) {
        return;
      }
      if (user && userId === user.id) {
        setProfiles((prev) => ({ ...prev, [userId]: userToProfile(user) }));
        return;
      }
      const fetched = await api.getPlayerProfile(userId);
      if (fetched) {
        setProfiles((prev) => ({ ...prev, [userId]: fetched }));
      }
    },
    [api, user]
  );

  const applyFetchedRoom = useCallback(
    async (next: RoomDetail) => {
      const prev = prevRoomRef.current;
      prevRoomRef.current = next;
      setRoom(next);
      setLoadError(null);

      if (
        user &&
        prev &&
        prev.guestId === user.id &&
        next.guestId === null &&
        next.status === 'WAITING' &&
        !selfLeavingRef.current
      ) {
        setKickedMe(true);
      }

      if (prev && prev.isRanked !== next.isRanked && !next.hostReady && !next.guestReady) {
        toast('Cấu hình Ranked thay đổi — trạng thái Sẵn sàng đã được đặt lại.');
      }

      void hydrateProfile(next.hostId);
      void hydrateProfile(next.guestId);

      if (next.status === 'IN_PROGRESS') {
        try {
          const active = await api.getActiveSession();
          if (active.room?.roomCode === next.roomCode && active.room.matchId !== null) {
            setStartedMatch({
              matchId: active.room.matchId,
              mode: next.mode === 'TURN_BASED' ? 'TURN_BASED' : 'PRIVATE_ROOM',
            });
          } else if (active.match) {
            setStartedMatch({
              matchId: active.match.id,
              mode: active.match.mode,
            });
          }
        } catch {
          // Next poll tick will retry resolving active matchId.
        }
      }
    },
    [api, hydrateProfile, user]
  );

  const reload = useCallback(async () => {
    if (normalizedCode.length !== 6) {
      setLoading(false);
      setRoom(null);
      setLoadError({
        status: 400,
        message: 'Mã phòng không hợp lệ. Vui lòng nhập đúng 6 ký tự.',
        retryAfterSeconds: null,
      });
      return;
    }

    try {
      const fetched = await api.getRoom(normalizedCode);
      await applyFetchedRoom(fetched);
    } catch (error) {
      setLoadError(extractRoomApiError(error));
    } finally {
      setLoading(false);
    }
  }, [api, applyFetchedRoom, normalizedCode]);

  useEffect(() => {
    prevRoomRef.current = null;
    selfLeavingRef.current = false;
    setRoom(null);
    setLoading(true);
    setLoadError(null);
    setActionError(null);
    setKickedMe(false);
    setExpiredNotice(false);
    setStartedMatch(null);
    void reload();
  }, [reload]);

  useEffect(() => {
    if (user) {
      setProfiles((prev) => ({ ...prev, [user.id]: userToProfile(user) }));
    }
  }, [user]);

  useEffect(() => {
    if (normalizedCode.length !== 6) {
      return undefined;
    }

    return api.subscribeRoom(normalizedCode, {
      onConnectionChange: (isOnline) => setConnected(isOnline),
      onPoll: () => {
        void reload();
      },
      onMessage: (envelope) => {
        const { type, data } = envelope;
        if (!data || normalizeRoomCode(data.roomCode) !== normalizedCode) {
          return;
        }

        if (type === 'PLAYER_JOINED' && typeof data.guestId === 'number') {
          const guestId = data.guestId;
          setRoom((prev) => {
            if (!prev) return prev;
            const next: RoomDetail = {
              ...prev,
              guestId,
              status: data.roomStatus ?? 'WAITING',
            };
            prevRoomRef.current = next;
            return next;
          });
          if (data.guestDisplayName) {
            setProfiles((prev) => ({
              ...prev,
              [guestId]: prev[guestId] ?? {
                id: guestId,
                displayName: data.guestDisplayName as string,
                eloRating: 1200,
                rankTitle: 'Pupil',
              },
            }));
          }
          void hydrateProfile(guestId);
          toast.success(`${data.guestDisplayName ?? 'Đối thủ'} đã tham gia phòng.`);
          return;
        }

        if (type === 'PLAYER_LEFT') {
          setRoom((prev) => {
            if (!prev) return prev;
            const next: RoomDetail =
              data.role === 'HOST'
                ? { ...prev, status: data.roomStatus ?? 'CLOSED' }
                : {
                    ...prev,
                    guestId: null,
                    guestReady: false,
                    hostReady: false,
                    guestRankedAgreed: false,
                    isRanked: false,
                    status: data.roomStatus ?? 'WAITING',
                  };
            prevRoomRef.current = next;
            return next;
          });
          if (data.role === 'HOST') {
            toast('Chủ phòng đã rời đi — phòng đã được đóng.');
          } else {
            toast('Đối thủ đã rời phòng.');
          }
          return;
        }

        if (type === 'PLAYER_KICKED') {
          if (user && data.kickedUserId === user.id) {
            setKickedMe(true);
          }
          setRoom((prev) => {
            if (!prev) return prev;
            const next: RoomDetail = {
              ...prev,
              guestId: null,
              guestReady: false,
              guestRankedAgreed: false,
              isRanked: false,
              status: data.roomStatus ?? 'WAITING',
            };
            prevRoomRef.current = next;
            return next;
          });
          if (!user || data.kickedUserId !== user.id) {
            toast(`Đã mời ${data.kickedDisplayName ?? 'khách'} khỏi phòng.`);
          }
          return;
        }

        if (type === 'ROOM_READY_UPDATED') {
          setRoom((prev) => {
            if (!prev) return prev;
            const next: RoomDetail = {
              ...prev,
              hostReady: typeof data.hostReady === 'boolean' ? data.hostReady : prev.hostReady,
              guestReady: typeof data.guestReady === 'boolean' ? data.guestReady : prev.guestReady,
              status: data.roomStatus ?? prev.status,
            };
            prevRoomRef.current = next;
            return next;
          });
          return;
        }

        if (type === 'RANKED_CONSENT_UPDATED') {
          setRoom((prev) => {
            if (!prev) return prev;
            const nextIsRanked = typeof data.isRanked === 'boolean' ? data.isRanked : prev.isRanked;
            const nextHostReady =
              typeof data.hostReady === 'boolean' ? data.hostReady : prev.hostReady;
            const nextGuestReady =
              typeof data.guestReady === 'boolean' ? data.guestReady : prev.guestReady;
            const next: RoomDetail = {
              ...prev,
              hostRankedAgreed:
                typeof data.hostRankedAgreed === 'boolean'
                  ? data.hostRankedAgreed
                  : prev.hostRankedAgreed,
              guestRankedAgreed:
                typeof data.guestRankedAgreed === 'boolean'
                  ? data.guestRankedAgreed
                  : prev.guestRankedAgreed,
              isRanked: nextIsRanked,
              hostReady: nextHostReady,
              guestReady: nextGuestReady,
              status: data.roomStatus ?? prev.status,
            };
            if (prev.isRanked !== nextIsRanked) {
              toast('Cấu hình Ranked thay đổi — trạng thái Sẵn sàng đã được đặt lại.');
            }
            prevRoomRef.current = next;
            return next;
          });
          return;
        }

        if (type === 'ROOM_MATCH_STARTED' && typeof data.matchId === 'number') {
          setRoom((prev) => {
            if (!prev) return prev;
            const next: RoomDetail = { ...prev, status: data.roomStatus ?? 'IN_PROGRESS' };
            prevRoomRef.current = next;
            return next;
          });
          setStartedMatch({
            matchId: data.matchId,
            mode: data.mode ?? 'PRIVATE_ROOM',
          });
          return;
        }

        if (type === 'ROOM_EXPIRED') {
          setExpiredNotice(true);
          setRoom((prev) => {
            if (!prev) return prev;
            const next: RoomDetail = { ...prev, status: data.roomStatus ?? 'CLOSED' };
            prevRoomRef.current = next;
            return next;
          });
          toast('Phòng đã tự đóng do không hoạt động quá 15 phút.');
        }
      },
    });
  }, [api, hydrateProfile, normalizedCode, reload, user]);

  const runAction = useCallback(
    async <T,>(key: string, fn: () => Promise<T>): Promise<T | null> => {
      if (busyAction !== null) {
        return null;
      }
      setBusyAction(key);
      setActionError(null);
      try {
        return await fn();
      } catch (error) {
        const parsed = extractRoomApiError(error);
        setActionError(parsed.message);
        return null;
      } finally {
        setBusyAction(null);
      }
    },
    [busyAction]
  );

  const joinThisRoom = useCallback(async () => {
    return runAction('join', async () => {
      const joined = await api.joinRoom(normalizedCode);
      await applyFetchedRoom(joined);
      toast.success(`Đã vào phòng ${joined.roomCode}.`);
      return joined;
    });
  }, [api, applyFetchedRoom, normalizedCode, runAction]);

  const toggleReady = useCallback(
    async (nextReady: boolean) => {
      return runAction('ready', async () => {
        const res = await api.setReady(normalizedCode, nextReady);
        setRoom((prev) => {
          if (!prev) return prev;
          const next: RoomDetail = {
            ...prev,
            hostReady: res.hostReady,
            guestReady: res.guestReady,
            status: res.roomStatus,
          };
          prevRoomRef.current = next;
          return next;
        });
        return res;
      });
    },
    [api, normalizedCode, runAction]
  );

  const toggleRankedConsent = useCallback(
    async (agreed: boolean) => {
      return runAction('ranked', async () => {
        const res = await api.setRankedConsent(normalizedCode, agreed);
        setRoom((prev) => {
          if (!prev) return prev;
          const changed = prev.isRanked !== res.isRanked;
          const next: RoomDetail = {
            ...prev,
            hostRankedAgreed: res.hostRankedAgreed,
            guestRankedAgreed: res.guestRankedAgreed,
            isRanked: res.isRanked,
            hostReady: res.hostReady,
            guestReady: res.guestReady,
            status: res.roomStatus,
          };
          if (changed) {
            toast('Cấu hình Ranked thay đổi — trạng thái Sẵn sàng đã được đặt lại.');
          }
          prevRoomRef.current = next;
          return next;
        });
        return res;
      });
    },
    [api, normalizedCode, runAction]
  );

  const kickGuest = useCallback(async () => {
    return runAction('kick', async () => {
      const res = await api.kickGuest(normalizedCode);
      setRoom((prev) => {
        if (!prev) return prev;
        const next: RoomDetail = {
          ...prev,
          guestId: null,
          guestReady: false,
          guestRankedAgreed: false,
          isRanked: false,
          status: 'WAITING',
        };
        prevRoomRef.current = next;
        return next;
      });
      toast.success('Đã mời đối thủ khỏi phòng.');
      return res;
    });
  }, [api, normalizedCode, runAction]);

  const leaveRoom = useCallback(async () => {
    selfLeavingRef.current = true;
    const res = await runAction('leave', () => api.leaveRoom(normalizedCode));
    if (!res) {
      selfLeavingRef.current = false;
    }
    return res;
  }, [api, normalizedCode, runAction]);

  const startMatch = useCallback(async () => {
    return runAction('start', async () => {
      const res = await api.startRoom(normalizedCode);
      const matchMode: MatchMode =
        room?.mode === 'TURN_BASED' ? 'TURN_BASED' : 'PRIVATE_ROOM';
      setRoom((prev) => {
        if (!prev) return prev;
        const next: RoomDetail = { ...prev, status: res.roomStatus };
        prevRoomRef.current = next;
        return next;
      });
      setStartedMatch({ matchId: res.matchId, mode: matchMode });
      return res;
    });
  }, [api, normalizedCode, room?.mode, runAction]);

  const rematch = useCallback(async () => {
    if (!room) {
      return null;
    }
    return runAction('rematch', async () => {
      const created = await api.createRoom({
        mode: room.mode,
        durationMinutes: room.durationMinutes,
        isRanked: room.isRanked,
      });
      try {
        await navigator.clipboard?.writeText(created.roomCode);
      } catch {
        // Clipboard permission can be unavailable in headless browsers.
      }
      toast.success(`Đã tạo phòng đấu lại ${created.roomCode} và sao chép mã.`);
      return created.roomCode;
    });
  }, [api, room, runAction]);

  return {
    api,
    roomCode: normalizedCode,
    room,
    loading,
    loadError,
    actionError,
    setActionError,
    busyAction,
    connected,
    kickedMe,
    expiredNotice,
    startedMatch,
    profiles,
    reload,
    joinThisRoom,
    toggleReady,
    toggleRankedConsent,
    kickGuest,
    leaveRoom,
    startMatch,
    rematch,
  };
}
