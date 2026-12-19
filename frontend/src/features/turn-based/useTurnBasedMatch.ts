import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CreateSubmissionResponse,
  MatchMode,
  SubmissionDetail,
  SubmissionLanguage,
} from '@/core/types/api';
import { getErrorMessage, getErrorStatus, type TurnBasedApi } from './turnBasedApi';
import type { OwnSubmission, TurnBasedState } from './turnBasedTypes';
import { applyMatchEvent, buildTurnState } from './turnState';

/** How often a submission still being judged is checked (no `/topic/submission` yet). */
export const VERDICT_POLL_MS = 1_500;

export type LoadPhase =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'wrong-mode'; mode: MatchMode }
  | { kind: 'error'; message: string; status: number | null };

function isPending(submission: OwnSubmission): boolean {
  return submission.status === 'QUEUED' || submission.status === 'RUNNING';
}

function toOwnSubmission(detail: SubmissionDetail): OwnSubmission {
  return {
    id: detail.id,
    status: detail.status,
    verdict: detail.verdict,
    submittedAt: detail.submittedAt,
    passedTestCases: detail.passedTestCases,
    totalTestCases: detail.totalTestCases,
  };
}

/** Merges the history from the server into what is known locally, keeping judged results. */
function mergeSubmissions(local: OwnSubmission[], fromServer: OwnSubmission[]): OwnSubmission[] {
  const byId = new Map(local.map((submission) => [submission.id, submission]));
  for (const submission of fromServer) {
    const known = byId.get(submission.id);
    if (!known || (isPending(known) && !isPending(submission))) {
      byId.set(submission.id, submission);
    }
  }
  return [...byId.values()].sort(
    (a, b) => Date.parse(a.submittedAt) - Date.parse(b.submittedAt) || a.id - b.id
  );
}

export interface UseTurnBasedMatchOptions {
  /** Called once per own submission when its verdict arrives. */
  onJudged?: (submission: OwnSubmission) => void;
}

/**
 * State of one turn-based match for the signed-in player. The REST state is loaded first
 * and reloaded whenever the event source asks (timer, reconnect) or an event cannot be
 * applied safely; events patch it in between. Out-of-order REST answers are dropped.
 */
export function useTurnBasedMatch(
  api: TurnBasedApi,
  matchId: number,
  meId: number,
  { onJudged }: UseTurnBasedMatchOptions = {}
) {
  const [phase, setPhase] = useState<LoadPhase>({ kind: 'loading' });
  const [match, setMatch] = useState<TurnBasedState | null>(null);
  const [submissions, setSubmissions] = useState<OwnSubmission[]>([]);
  const [syncLost, setSyncLost] = useState(false);
  const latestRequest = useRef(0);
  const hasData = useRef(false);
  const notified = useRef(new Set<number>());
  const onJudgedRef = useRef(onJudged);

  useEffect(() => {
    onJudgedRef.current = onJudged;
  }, [onJudged]);

  const load = useCallback(
    async (silent: boolean) => {
      const request = ++latestRequest.current;
      try {
        const detail = await api.fetchMatch(matchId);
        if (detail.mode !== 'TURN_BASED') {
          if (request === latestRequest.current) {
            setPhase({ kind: 'wrong-mode', mode: detail.mode });
          }
          return;
        }
        const snapshot = await api.fetchTurns(matchId);
        if (request !== latestRequest.current) {
          return;
        }
        hasData.current = true;
        setMatch((previous) => buildTurnState(detail, snapshot, meId, previous));
        setPhase({ kind: 'ready' });
        setSyncLost(false);
      } catch (error) {
        if (request !== latestRequest.current) {
          return;
        }
        if (silent && hasData.current) {
          // Keep the last known state on screen and try again on the next resync.
          setSyncLost(true);
          return;
        }
        setPhase({
          kind: 'error',
          message: getErrorMessage(error, 'Không tải được trận đấu.'),
          status: getErrorStatus(error),
        });
      }
    },
    [api, matchId, meId]
  );

  const loadSubmissions = useCallback(async () => {
    try {
      const fromServer = await api.fetchOwnSubmissions(matchId);
      setSubmissions((local) => mergeSubmissions(local, fromServer));
    } catch {
      // The list is a convenience; submitting still works without it.
    }
  }, [api, matchId]);

  useEffect(() => {
    hasData.current = false;
    notified.current = new Set();
    setPhase({ kind: 'loading' });
    setMatch(null);
    setSubmissions([]);
    void load(false);
    void loadSubmissions();
  }, [load, loadSubmissions]);

  useEffect(
    () =>
      api.events.connect(matchId, {
        onEvent: (event) =>
          setMatch((previous) => (previous ? applyMatchEvent(previous, event) : previous)),
        onResync: () => void load(true),
      }),
    [api, matchId, load]
  );

  const needsResync = match?.needsResync ?? false;
  useEffect(() => {
    if (needsResync) {
      void load(true);
    }
  }, [needsResync, load]);

  const pendingIds = submissions
    .filter(isPending)
    .map((submission) => submission.id)
    .join(',');

  useEffect(() => {
    if (!pendingIds) {
      return undefined;
    }
    const ids = pendingIds.split(',').map(Number);
    let disposed = false;

    const poll = async () => {
      for (const id of ids) {
        try {
          const detail = await api.fetchSubmission(id);
          if (disposed) {
            return;
          }
          const own = toOwnSubmission(detail);
          setSubmissions((list) => list.map((item) => (item.id === id ? own : item)));
          if (!isPending(own) && !notified.current.has(id)) {
            notified.current.add(id);
            onJudgedRef.current?.(own);
            // The verdict closes or keeps the turn: fetch the new turn state.
            void load(true);
          }
        } catch {
          // Checked again on the next tick.
        }
      }
    };

    const timer = window.setInterval(() => void poll(), VERDICT_POLL_MS);
    return () => {
      disposed = true;
      window.clearInterval(timer);
    };
  }, [pendingIds, api, load]);

  const submit = useCallback(
    async (language: SubmissionLanguage, sourceCode: string): Promise<CreateSubmissionResponse> => {
      if (!match?.problemId) {
        throw new Error('Trận chưa có đề bài.');
      }
      const response = await api.submit({
        matchId,
        problemId: match.problemId,
        language,
        sourceCode,
      });
      setSubmissions((list) =>
        mergeSubmissions(list, [
          {
            id: response.id,
            status: response.status,
            verdict: null,
            submittedAt: response.submittedAt,
            passedTestCases: null,
            totalTestCases: null,
          },
        ])
      );
      return response;
    },
    [api, matchId, match?.problemId]
  );

  const reload = useCallback(() => {
    setPhase({ kind: 'loading' });
    void load(false);
  }, [load]);

  const resync = useCallback(() => void load(true), [load]);

  return { phase, match, submissions, syncLost, submit, reload, resync };
}
