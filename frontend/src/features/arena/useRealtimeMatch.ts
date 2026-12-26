import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiClientError } from '@/core/api/httpClient';
import { useServerClock } from '@/core/realtime';
import type {
  AuthUser,
  MatchDetail,
  ProblemDetail,
  SubmissionLanguage,
  SubmissionStatus,
  SubmissionSummary,
  SubmissionVerdict,
} from '@/core/types/api';
import { getLanguageConfig } from '@/features/practice/languageTemplates';
import { watchSubmission } from '@/features/practice/submissionRealtime';
import { toast } from '@/shared/ui';
import {
  createMockMatchRealtimeApi,
  DISCONNECT_FORFEIT_MS,
  httpMatchRealtimeApi,
  isMatchMockFlagEnabled,
  MATCH_HEARTBEAT_INTERVAL_MS,
  TAB_LEAVE_FORFEIT_MS,
  type EloSettlement,
  type MatchRealtimeApi,
  type PlayerEloChange,
} from './matchRealtimeApi';

export type MatchWorkspacePhase =
  | 'invalid'
  | 'loading'
  | 'ready'
  | 'wrong-mode'
  | 'error';

export interface OpponentAlertState {
  kind: 'DISCONNECTED' | 'TAB_LEAVE';
  deadlineMs: number;
}

export interface MatchJudgeState {
  submissionId: number;
  status: SubmissionStatus;
  verdict: SubmissionVerdict | null;
  executionTimeMs: number | null;
  memoryUsedKb: number | null;
  passedTestCases: number | null;
  totalTestCases: number | null;
  compileOutput: string | null;
  errorMessage: string | null;
  timedOut: boolean;
}

export interface UseRealtimeMatchOptions {
  matchId: number;
  validMatchId: boolean;
  user: AuthUser | null;
  isDevMockSession?: boolean;
  onRefreshUser?: () => Promise<void>;
  apiOverride?: MatchRealtimeApi;
}

function getDraftKey(userId: number, matchId: number, language: SubmissionLanguage): string {
  return `codearena_match_draft_v1_${userId}_${matchId}_${language}`;
}

function readMatchDraft(
  userId: number | null,
  matchId: number,
  language: SubmissionLanguage
): string | null {
  if (userId === null) {
    return null;
  }
  try {
    return window.sessionStorage.getItem(getDraftKey(userId, matchId, language));
  } catch {
    return null;
  }
}

function writeMatchDraft(
  userId: number | null,
  matchId: number,
  language: SubmissionLanguage,
  code: string
): void {
  if (userId === null) {
    return;
  }
  try {
    window.sessionStorage.setItem(getDraftKey(userId, matchId, language), code);
  } catch {
    // Ignore storage quota errors
  }
}

function getErrorInfo(err: unknown, fallback: string): { status: number | null; message: string } {
  if (err instanceof ApiClientError) {
    return { status: err.status, message: err.message || fallback };
  }
  return { status: null, message: fallback };
}

/**
 * Manages the full 1vs1 realtime battle lifecycle (`READY → IN_PROGRESS → FINISHED/CANCELLED`):
 * server clock sync via 10s heartbeat, visibility `tab-leave`, honest opponent activity tracking,
 * sessionStorage drafts, live submission judging, and ELO result hydration with REST fallback.
 */
export function useRealtimeMatch({
  matchId,
  validMatchId,
  user,
  isDevMockSession = false,
  onRefreshUser,
  apiOverride,
}: UseRealtimeMatchOptions) {
  const api = useMemo<MatchRealtimeApi>(() => {
    if (apiOverride) {
      return apiOverride;
    }
    if ((isMatchMockFlagEnabled || isDevMockSession) && user) {
      return createMockMatchRealtimeApi(
        { id: user.id, displayName: user.displayName, eloRating: user.eloRating },
        matchId
      );
    }
    return httpMatchRealtimeApi;
  }, [apiOverride, isDevMockSession, matchId, user?.displayName, user?.eloRating, user?.id]);

  const clock = useServerClock(250);

  const [phase, setPhase] = useState<MatchWorkspacePhase>(
    validMatchId ? 'loading' : 'invalid'
  );
  const [match, setMatch] = useState<MatchDetail | null>(null);
  const [problem, setProblem] = useState<ProblemDetail | null>(null);
  const [problemLoading, setProblemLoading] = useState(false);
  const [submissions, setSubmissions] = useState<SubmissionSummary[]>([]);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [syncLost, setSyncLost] = useState(false);
  const [opponentSubmissionCount, setOpponentSubmissionCount] = useState(0);
  const [opponentAlert, setOpponentAlert] = useState<OpponentAlertState | null>(null);
  const [selfTabWarningDeadlineMs, setSelfTabWarningDeadlineMs] = useState<number | null>(null);
  const [finishReason, setFinishReason] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState<string | null>(null);
  const [eloSettlement, setEloSettlement] = useState<EloSettlement | null>(null);
  const [fallbackMyEloChange, setFallbackMyEloChange] = useState<PlayerEloChange | null>(null);
  const [readySubmitting, setReadySubmitting] = useState(false);

  const [language, setLanguageState] = useState<SubmissionLanguage>('CPP17');
  const [code, setCodeState] = useState<string>(
    () => readMatchDraft(user?.id ?? null, matchId, 'CPP17') ?? getLanguageConfig('CPP17').starterCode
  );
  const [submitting, setSubmitting] = useState(false);
  const [judgeState, setJudgeState] = useState<MatchJudgeState | null>(null);

  const isMountedRef = useRef(true);
  const watchCleanupRef = useRef<(() => void) | null>(null);
  const loadedProblemIdRef = useRef<number | null>(null);
  const eloFallbackFetchedRef = useRef(false);
  const userRefreshedRef = useRef(false);
  const myUserIdRef = useRef<number | null>(user?.id ?? null);
  myUserIdRef.current = user?.id ?? null;

  const stopWatching = useCallback(() => {
    if (watchCleanupRef.current) {
      watchCleanupRef.current();
      watchCleanupRef.current = null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopWatching();
    };
  }, [stopWatching]);

  // Reset draft when switching user/match
  useEffect(() => {
    setCodeState(
      readMatchDraft(user?.id ?? null, matchId, language) ?? getLanguageConfig(language).starterCode
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, matchId]);

  const setLanguage = useCallback(
    (next: SubmissionLanguage) => {
      setLanguageState(next);
      const saved = readMatchDraft(myUserIdRef.current, matchId, next);
      setCodeState(saved ?? getLanguageConfig(next).starterCode);
    },
    [matchId]
  );

  const setCode = useCallback(
    (nextCode: string) => {
      setCodeState(nextCode);
      writeMatchDraft(myUserIdRef.current, matchId, language, nextCode);
    },
    [language, matchId]
  );

  const resetTemplate = useCallback(() => {
    const starter = getLanguageConfig(language).starterCode;
    setCodeState(starter);
    writeMatchDraft(myUserIdRef.current, matchId, language, starter);
  }, [language, matchId]);

  const loadProblemIfNeeded = useCallback(
    async (problemId: number | null) => {
      if (problemId === null || loadedProblemIdRef.current === problemId) {
        return;
      }
      loadedProblemIdRef.current = problemId;
      setProblemLoading(true);
      try {
        const detail = await api.getProblemDetail(problemId);
        if (isMountedRef.current) {
          setProblem(detail);
        }
      } catch {
        if (isMountedRef.current) {
          loadedProblemIdRef.current = null;
        }
      } finally {
        if (isMountedRef.current) {
          setProblemLoading(false);
        }
      }
    },
    [api]
  );

  const refreshSubmissions = useCallback(async () => {
    try {
      const list = await api.listOwnMatchSubmissions(matchId);
      if (isMountedRef.current) {
        setSubmissions(list);
      }
    } catch {
      // Keep current list on transient polling errors.
    }
  }, [api, matchId]);

  const loadMatch = useCallback(
    async (isInitial = false) => {
      if (!validMatchId) {
        setPhase('invalid');
        return;
      }
      if (isInitial) {
        setPhase('loading');
        setErrorStatus(null);
        setErrorMessage(null);
      }
      try {
        const detail = await api.getMatchDetail(matchId);
        if (!isMountedRef.current) {
          return;
        }
        setSyncLost(false);
        if (detail.mode === 'TURN_BASED') {
          setMatch(detail);
          setPhase('wrong-mode');
          return;
        }
        setMatch(detail);
        setPhase('ready');
        if (detail.problemId !== null) {
          void loadProblemIfNeeded(detail.problemId);
        }
      } catch (err: unknown) {
        if (!isMountedRef.current) {
          return;
        }
        if (isInitial) {
          const info = getErrorInfo(err, 'Không thể tải thông tin trận đấu.');
          setErrorStatus(info.status);
          setErrorMessage(info.message);
          setPhase('error');
        } else {
          setSyncLost(true);
        }
      }
    },
    [api, loadProblemIfNeeded, matchId, validMatchId]
  );

  useEffect(() => {
    if (!validMatchId || !user) {
      return;
    }
    void loadMatch(true);
    void refreshSubmissions();
  }, [loadMatch, refreshSubmissions, user?.id, validMatchId]);

  // Subscribe STOMP / polling fallback while match is active
  useEffect(() => {
    if (phase !== 'ready' || !match || match.status === 'FINISHED' || match.status === 'CANCELLED') {
      return undefined;
    }

    const unsubscribe = api.subscribeMatch(matchId, {
      onMessage: (envelope) => {
        if (!isMountedRef.current) {
          return;
        }
        clock.syncFromServer(envelope.serverTime, Date.now(), Date.now());
        setSyncLost(false);
        const data = envelope.data;

        if (envelope.type === 'PLAYER_READY') {
          setMatch((prev) => {
            if (!prev) return prev;
            const isA = data.userId === prev.playerA.id;
            return {
              ...prev,
              playerA: isA ? { ...prev.playerA, isReady: Boolean(data.ready) } : prev.playerA,
              playerB: !isA ? { ...prev.playerB, isReady: Boolean(data.ready) } : prev.playerB,
            };
          });
          if (data.bothReady) {
            void loadMatch(false);
          }
          return;
        }

        if (envelope.type === 'MATCH_STARTED') {
          void loadMatch(false);
          return;
        }

        if (envelope.type === 'OPPONENT_SUBMITTED') {
          if (data.opponentId && data.opponentId !== myUserIdRef.current) {
            setOpponentSubmissionCount((prev) =>
              typeof data.submissionCount === 'number'
                ? Math.max(prev, data.submissionCount)
                : prev + 1
            );
          }
          return;
        }

        if (envelope.type === 'OPPONENT_DISCONNECTED') {
          if (data.disconnectedUserId && data.disconnectedUserId !== myUserIdRef.current) {
            const baseMs = data.disconnectedAt ? Date.parse(data.disconnectedAt) : Date.now();
            setOpponentAlert({
              kind: 'DISCONNECTED',
              deadlineMs: (Number.isFinite(baseMs) ? baseMs : Date.now()) + DISCONNECT_FORFEIT_MS,
            });
          }
          return;
        }

        if (envelope.type === 'TAB_LEAVE_WARNING') {
          if (data.userId && data.userId !== myUserIdRef.current) {
            const parsed = data.warningDeadline ? Date.parse(data.warningDeadline) : NaN;
            setOpponentAlert({
              kind: 'TAB_LEAVE',
              deadlineMs: Number.isFinite(parsed) ? parsed : Date.now() + TAB_LEAVE_FORFEIT_MS,
            });
          }
          return;
        }

        if (envelope.type === 'MATCH_FINISHED') {
          setFinishReason(data.reason ?? null);
          if (data.eloChanges) {
            setEloSettlement(data.eloChanges);
          }
          setOpponentAlert(null);
          void loadMatch(false);
          void refreshSubmissions();
          return;
        }

        if (envelope.type === 'MATCH_CANCELLED') {
          setCancelReason(data.reason ?? 'READY_TIMEOUT');
          setOpponentAlert(null);
          void loadMatch(false);
        }
      },
      onPoll: () => loadMatch(false),
    });

    return unsubscribe;
  }, [api, clock.syncFromServer, loadMatch, match?.status, matchId, phase, refreshSubmissions]);

  // 10s heartbeat & visibility tab-leave tracking while IN_PROGRESS
  useEffect(() => {
    if (phase !== 'ready' || match?.status !== 'IN_PROGRESS') {
      return undefined;
    }
    let disposed = false;

    const beat = async () => {
      const sentAt = Date.now();
      try {
        const res = await api.sendHeartbeat(matchId);
        if (!disposed && isMountedRef.current) {
          clock.syncFromServer(res.serverTime, sentAt, Date.now());
          setSyncLost(false);
        }
      } catch (err: unknown) {
        if (!disposed && isMountedRef.current) {
          if (err instanceof ApiClientError && err.status === 409) {
            void loadMatch(false);
          } else {
            setSyncLost(true);
          }
        }
      }
    };

    const handleVisibilityChange = () => {
      const leaving = document.visibilityState === 'hidden';
      void api.reportTabLeave(matchId, leaving ? 'LEAVE' : 'RETURN').catch(() => undefined);
      if (leaving) {
        setSelfTabWarningDeadlineMs(Date.now() + TAB_LEAVE_FORFEIT_MS);
      } else {
        setSelfTabWarningDeadlineMs(null);
        void beat();
      }
    };

    void beat();
    const timer = window.setInterval(() => void beat(), MATCH_HEARTBEAT_INTERVAL_MS);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [api, clock.syncFromServer, loadMatch, match?.status, matchId, phase]);

  // Clear expired alerts automatically when clock advances
  useEffect(() => {
    if (opponentAlert && clock.now >= opponentAlert.deadlineMs) {
      setOpponentAlert(null);
    }
  }, [clock.now, opponentAlert]);

  // Hydrate ELO history fallback & refresh user HUD once match finishes
  useEffect(() => {
    if (!match || (match.status !== 'FINISHED' && match.status !== 'CANCELLED')) {
      return;
    }

    stopWatching();

    if (match.status === 'FINISHED' && !userRefreshedRef.current) {
      userRefreshedRef.current = true;
      void onRefreshUser?.();
    }

    if (
      match.status === 'FINISHED' &&
      match.isRanked &&
      !eloSettlement &&
      !eloFallbackFetchedRef.current
    ) {
      eloFallbackFetchedRef.current = true;
      void api
        .getMyEloHistory()
        .then((items) => {
          if (!isMountedRef.current) {
            return;
          }
          const found = items.find((item) => item.matchId === match.id);
          if (found) {
            setFallbackMyEloChange({
              eloBefore: found.eloBefore,
              eloAfter: found.eloAfter,
              eloDelta: found.eloDelta,
            });
          }
        })
        .catch(() => undefined);
    }
  }, [api, eloSettlement, match, onRefreshUser, stopWatching]);

  const confirmReady = useCallback(async () => {
    if (readySubmitting || !match) {
      return;
    }
    setReadySubmitting(true);
    try {
      const res = await api.confirmReady(match.id);
      if (!isMountedRef.current) {
        return;
      }
      if (res.bothReady) {
        void loadMatch(false);
      } else {
        setMatch((prev) => {
          if (!prev) return prev;
          const isA = myUserIdRef.current === prev.playerA.id;
          return {
            ...prev,
            playerA: isA ? { ...prev.playerA, isReady: true } : prev.playerA,
            playerB: !isA ? { ...prev.playerB, isReady: true } : prev.playerB,
          };
        });
      }
    } catch (err: unknown) {
      toast.error(getErrorInfo(err, 'Không thể xác nhận sẵn sàng.').message);
      void loadMatch(false);
    } finally {
      if (isMountedRef.current) {
        setReadySubmitting(false);
      }
    }
  }, [api, loadMatch, match, readySubmitting]);

  const submitCode = useCallback(async () => {
    if (!match || match.problemId === null || match.status !== 'IN_PROGRESS' || submitting) {
      return;
    }
    stopWatching();
    setSubmitting(true);
    try {
      const created = await api.submitSolution({
        problemId: match.problemId,
        language,
        sourceCode: code,
        matchId: match.id,
      });
      if (!isMountedRef.current) {
        return;
      }
      setJudgeState({
        submissionId: created.id,
        status: created.status,
        verdict: null,
        executionTimeMs: null,
        memoryUsedKb: null,
        passedTestCases: null,
        totalTestCases: null,
        compileOutput: null,
        errorMessage: null,
        timedOut: false,
      });
      toast.success(
        api.isMock ? 'Đã nộp bài (chế độ mẫu), đang chấm...' : 'Đã nộp bài, đang chấm go-judge...'
      );
      void refreshSubmissions();

      if (api.isMock) {
        const pollMock = async () => {
          try {
            const detail = await api.getSubmissionDetail(created.id);
            if (!isMountedRef.current) return;
            setJudgeState({
              submissionId: detail.id,
              status: detail.status,
              verdict: detail.verdict,
              executionTimeMs: detail.executionTimeMs,
              memoryUsedKb: detail.memoryUsedKb,
              passedTestCases: detail.passedTestCases,
              totalTestCases: detail.totalTestCases,
              compileOutput: detail.compileOutput,
              errorMessage: detail.errorMessage,
              timedOut: false,
            });
            if (detail.status === 'COMPLETED' || detail.status === 'SYSTEM_ERROR') {
              stopWatching();
              void refreshSubmissions();
              if (detail.verdict === 'ACCEPTED') {
                toast.success('Accepted! Đang chốt kết quả trận đấu...');
                void loadMatch(false);
              } else {
                toast.error(`Kết quả: ${detail.verdict ?? detail.status}`);
              }
            }
          } catch {
            stopWatching();
          }
        };
        const timer = window.setInterval(() => void pollMock(), 350);
        watchCleanupRef.current = () => window.clearInterval(timer);
      } else {
        watchCleanupRef.current = watchSubmission(created.id, {
          onUpdate: (update) => {
            if (!isMountedRef.current) return;
            setJudgeState((prev) => ({
              submissionId: update.id,
              status: update.status,
              verdict: update.verdict ?? prev?.verdict ?? null,
              executionTimeMs: update.executionTimeMs ?? prev?.executionTimeMs ?? null,
              memoryUsedKb: update.memoryUsedKb ?? prev?.memoryUsedKb ?? null,
              passedTestCases: update.passedTestCases ?? prev?.passedTestCases ?? null,
              totalTestCases: update.totalTestCases ?? prev?.totalTestCases ?? null,
              compileOutput: update.compileOutput ?? prev?.compileOutput ?? null,
              errorMessage: update.errorMessage ?? prev?.errorMessage ?? null,
              timedOut: false,
            }));
            if (update.status === 'COMPLETED' || update.status === 'SYSTEM_ERROR') {
              stopWatching();
              void refreshSubmissions();
              if (update.verdict === 'ACCEPTED') {
                toast.success('Accepted! Đang chốt kết quả trận đấu...');
                void loadMatch(false);
              } else if (update.verdict) {
                toast.error(`Kết quả: ${update.verdict}`);
              }
            }
          },
          onTimeout: () => {
            if (!isMountedRef.current) return;
            setJudgeState((prev) => (prev ? { ...prev, timedOut: true } : prev));
            void refreshSubmissions();
          },
        });
      }
    } catch (err: unknown) {
      const info = getErrorInfo(err, 'Không thể nộp bài lúc này.');
      toast.error(info.message);
      if (info.status === 409) {
        void loadMatch(false);
      }
    } finally {
      if (isMountedRef.current) {
        setSubmitting(false);
      }
    }
  }, [api, code, language, loadMatch, match, refreshSubmissions, stopWatching, submitting]);

  const myEloChange: PlayerEloChange | null = useMemo(() => {
    if (!match || !user) {
      return null;
    }
    if (eloSettlement) {
      return match.playerA.id === user.id ? eloSettlement.playerA : eloSettlement.playerB;
    }
    return fallbackMyEloChange;
  }, [eloSettlement, fallbackMyEloChange, match, user]);

  return {
    isMock: api.isMock,
    phase,
    match,
    problem,
    problemLoading,
    submissions,
    errorStatus,
    errorMessage,
    syncLost,
    opponentSubmissionCount,
    opponentAlert,
    selfTabWarningDeadlineMs,
    finishReason,
    cancelReason,
    myEloChange,
    readySubmitting,
    language,
    setLanguage,
    code,
    setCode,
    resetTemplate,
    submitting,
    judgeState,
    now: clock.now,
    reload: () => void loadMatch(true),
    confirmReady,
    submitCode,
  };
}
