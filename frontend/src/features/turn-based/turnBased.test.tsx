import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '@/core/api/httpClient';
import { AuthProvider, DevRoleSwitcher } from '@/core/auth';
import { ThemeProvider } from '@/core/theme/ThemeProvider';
import { Toaster } from '@/shared/ui';
import { TurnBasedWorkspacePage } from './TurnBasedWorkspacePage';
import {
  MOCK_JUDGE_MS,
  MOCK_OPPONENT_THINK_MS,
  createMockTurnBasedApi,
  resetMockTurnBased,
} from './mockTurnBased';
import type { TurnBasedApi } from './turnBasedApi';
import { HEARTBEAT_INTERVAL_MS } from './turnBasedHooks';
import { TURN_LENGTH_MS } from './turnBasedTypes';

const NOW = Date.parse('2026-12-18T08:00:00Z');
/** Dev mock CODER account of `AuthProvider`. */
const ME = { id: 9001, displayName: 'Mock Coder', eloRating: 1200 };

function renderAt(path: string, api?: TurnBasedApi) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ThemeProvider>
        <AuthProvider>
          <DevRoleSwitcher />
          <Routes>
            <Route
              path="/matches/:matchId/turn-based"
              element={<TurnBasedWorkspacePage api={api} />}
            />
          </Routes>
          <Toaster />
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

/** Clicks and lets the promises it starts settle inside `act`. */
async function click(element: HTMLElement) {
  await act(async () => {
    fireEvent.click(element);
  });
}

async function signIn() {
  await click(await screen.findByRole('button', { name: 'CODER' }));
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

function submitButton() {
  return screen.getByRole('button', { name: /Nộp bài/ });
}

function typeSource(code: string) {
  fireEvent.change(screen.getByLabelText('Mã nguồn'), { target: { value: code } });
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
  resetMockTurnBased();
  sessionStorage.clear();
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('sample match engine', () => {
  it('opens turn 1 for the player with a 10-minute deadline', async () => {
    const api = createMockTurnBasedApi(ME);
    const turns = await api.fetchTurns(7);
    expect(turns.currentTurnUserId).toBe(ME.id);
    expect(turns.currentTurnNumber).toBe(1);
    expect(Date.parse(turns.turnDeadline ?? '')).toBe(NOW + TURN_LENGTH_MS);
  });

  it('rejects a submission outside the player turn with the server 409 messages', async () => {
    const api = createMockTurnBasedApi(ME);
    const request = { matchId: 7, problemId: 1, language: 'CPP17' as const, sourceCode: 'x' };
    await api.submit(request);
    await expect(api.submit(request)).rejects.toMatchObject({
      status: 409,
      message: 'You already submitted in this turn',
    });
    vi.setSystemTime(NOW + MOCK_JUDGE_MS);
    await expect(api.submit(request)).rejects.toMatchObject({ message: 'It is not your turn' });
  });

  it('forfeits a player who skips two of their turns', async () => {
    const api = createMockTurnBasedApi(ME);
    await api.fetchTurns(7);
    // Turn 1 skipped, the opponent plays turn 2, turn 3 skipped as well.
    vi.setSystemTime(NOW + TURN_LENGTH_MS + MOCK_OPPONENT_THINK_MS + MOCK_JUDGE_MS + TURN_LENGTH_MS);
    const match = await api.fetchMatch(7);
    const turns = await api.fetchTurns(7);
    expect(match.status).toBe('FINISHED');
    expect(match.outcome).toBe('FORFEIT_A');
    expect(turns.turns.map((t) => t.status)).toEqual(['SKIPPED', 'SUBMITTED', 'SKIPPED']);
  });
});

describe('turn-based workspace', () => {
  it('plays a sample match from the first turn to the win', async () => {
    renderAt('/matches/7/turn-based');
    await signIn();

    const timer = await screen.findByRole('timer');
    expect(timer).toHaveTextContent('Lượt của bạn');
    expect(timer).toHaveTextContent('10:00');
    expect(screen.getByText(/Tới lượt bạn/)).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Tổng hai số' })).toBeInTheDocument();
    expect(submitButton()).toBeEnabled();

    await click(submitButton());
    expect(await screen.findByText('Bạn chưa nhập mã nguồn.')).toBeInTheDocument();

    // Turn 1: Wrong Answer, the turn passes to the opponent.
    typeSource('int main() { return 0; }');
    await click(submitButton());
    expect(await screen.findByText(/Đã nộp bài \(trận mẫu\)/)).toBeInTheDocument();
    await waitFor(() => expect(submitButton()).toBeDisabled());

    await advance(MOCK_JUDGE_MS + 2_000);
    expect(await screen.findByText(/Wrong Answer \(3\/10 test\)/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('timer')).toHaveTextContent('Lượt của Coder B'));
    expect(screen.getByText(/Đang chờ Coder B nộp bài/)).toBeInTheDocument();
    expect(submitButton()).toBeDisabled();

    // Turn 2: the opponent submits and fails; turn 3 is the player's again.
    await advance(MOCK_OPPONENT_THINK_MS + MOCK_JUDGE_MS + 2_000);
    await waitFor(() => expect(screen.getByRole('timer')).toHaveTextContent('Lượt của bạn'));
    expect(screen.getByText('Đã nộp 1 bài')).toBeInTheDocument();
    const turns = within(screen.getByRole('list', { name: 'Các lượt đấu' })).getAllByRole('listitem');
    expect(turns[0]).toHaveTextContent('Đã nộp');
    expect(turns[1]).toHaveTextContent('Đã nộp');
    expect(turns[2]).toHaveAttribute('aria-current', 'step');

    // Turn 3: Accepted wins the match at once.
    await click(submitButton());
    await advance(MOCK_JUDGE_MS + 2_000);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Bạn thắng')).toBeInTheDocument();
    expect(within(dialog).getByText('Bài nộp của bạn được chấm Accepted.')).toBeInTheDocument();
    expect(within(dialog).getByText(/Trận không xếp hạng/)).toBeInTheDocument();

    await click(within(dialog).getByRole('button', { name: 'Xem lại trận' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByText('Trận đã kết thúc')).toBeInTheDocument();
    expect(submitButton()).toBeDisabled();
  });

  it('keeps the draft across a reload of the screen', async () => {
    const first = renderAt('/matches/7/turn-based');
    await signIn();
    await screen.findByRole('timer');
    typeSource('print(42)');
    first.unmount();

    renderAt('/matches/7/turn-based');
    await signIn();
    await screen.findByRole('timer');
    expect(screen.getByLabelText('Mã nguồn')).toHaveValue('print(42)');
  });

  it('sends heartbeats during the match and reports leaving the tab', async () => {
    const api = createMockTurnBasedApi(ME);
    const heartbeat = vi.spyOn(api, 'heartbeat');
    const tabLeave = vi.spyOn(api, 'tabLeave');
    renderAt('/matches/7/turn-based', api);
    await signIn();
    await screen.findByRole('timer');

    await waitFor(() => expect(heartbeat).toHaveBeenCalledTimes(1));
    await advance(HEARTBEAT_INTERVAL_MS);
    expect(heartbeat).toHaveBeenCalledTimes(2);

    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(tabLeave).toHaveBeenLastCalledWith(7, 'LEAVE');
    visibility.mockReturnValue('visible');
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(tabLeave).toHaveBeenLastCalledWith(7, 'RETURN');
    expect(heartbeat).toHaveBeenCalledTimes(3);
  });

  it('shows a server 409 in Vietnamese and reloads the turn state', async () => {
    const api = createMockTurnBasedApi(ME);
    vi.spyOn(api, 'submit').mockRejectedValue(
      new ApiClientError({
        status: 409,
        error: 'Conflict',
        message: 'Your turn is over',
        path: '/api/submissions',
        timestamp: new Date(NOW).toISOString(),
        isNetworkError: false,
      })
    );
    const fetchTurns = vi.spyOn(api, 'fetchTurns');
    renderAt('/matches/7/turn-based', api);
    await signIn();
    await screen.findByRole('timer');
    const callsBefore = fetchTurns.mock.calls.length;

    typeSource('code');
    await click(submitButton());
    expect(
      await screen.findByText('Lượt của bạn đã hết giờ, đang chờ server chuyển lượt.')
    ).toBeInTheDocument();
    await waitFor(() => expect(fetchTurns.mock.calls.length).toBeGreaterThan(callsBefore));
  });

  it('rejects an invalid match id', async () => {
    renderAt('/matches/abc/turn-based');
    expect(await screen.findByText('Mã trận không hợp lệ')).toBeInTheDocument();
  });

  it('points a 1vs1 match to its own screen', async () => {
    const api = createMockTurnBasedApi(ME);
    const real = await api.fetchMatch(7);
    vi.spyOn(api, 'fetchMatch').mockResolvedValue({ ...real, mode: 'SOLO_RANKED' });
    renderAt('/matches/7/turn-based', api);
    await signIn();
    expect(await screen.findByText('Đây không phải trận Turn-based')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mở phòng đấu 1vs1' })).toHaveAttribute(
      'href',
      '/matches/7'
    );
  });

  it('tells a non-participant they cannot open the match', async () => {
    const api = createMockTurnBasedApi(ME);
    vi.spyOn(api, 'fetchMatch').mockRejectedValue(
      new ApiClientError({
        status: 403,
        error: 'Forbidden',
        message: 'You are not a participant of this match',
        path: '/api/matches/7',
        timestamp: new Date(NOW).toISOString(),
        isNetworkError: false,
      })
    );
    renderAt('/matches/7/turn-based', api);
    await signIn();
    expect(await screen.findByText('Bạn không tham gia trận này')).toBeInTheDocument();
  });

  it('offers a retry when the match cannot be loaded', async () => {
    const api = createMockTurnBasedApi(ME);
    const fetchMatch = vi
      .spyOn(api, 'fetchMatch')
      .mockRejectedValueOnce(
        new ApiClientError({
          status: 0,
          error: 'Network Error',
          message: 'Network Error',
          path: '/api/matches/7',
          timestamp: new Date(NOW).toISOString(),
          isNetworkError: true,
        })
      );
    renderAt('/matches/7/turn-based', api);
    await signIn();
    expect(await screen.findByText('Không tải được trận đấu')).toBeInTheDocument();
    await click(screen.getByRole('button', { name: /Retry/ }));
    expect(await screen.findByRole('timer')).toHaveTextContent('Lượt của bạn');
    expect(fetchMatch.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});
