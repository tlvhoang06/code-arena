import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/core/auth';
import { ThemeProvider } from '@/core/theme/ThemeProvider';
import { Toaster } from '@/shared/ui';
import { ContestAppRoutes } from './ContestRoutes';
import { ContestWorkspacePage } from './ContestWorkspacePage';
import { formatCountdown, getContestPhase, getSubmitLock } from './contestTime';
import { mockSubmit, resetMockContests } from './mockContests';

const NOW = Date.parse('2026-12-16T08:00:00Z');
const MINUTE = 60_000;

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ThemeProvider>
        <AuthProvider>
          <Routes>
            <Route path="/contests/*" element={<ContestAppRoutes />} />
            <Route
              path="/contests/:contestId/problems/:problemId"
              element={<ContestWorkspacePage />}
            />
          </Routes>
          <Toaster />
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
  resetMockContests(NOW);
  sessionStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('contest time rules', () => {
  const window = {
    startTime: new Date(NOW).toISOString(),
    endTime: new Date(NOW + 10 * MINUTE).toISOString(),
  };

  it('treats the start instant as active and the end instant as closed', () => {
    expect(getContestPhase(window, NOW - 1)).toBe('UPCOMING');
    expect(getContestPhase(window, NOW)).toBe('ACTIVE');
    expect(getContestPhase(window, NOW + 10 * MINUTE - 1)).toBe('ACTIVE');
    expect(getContestPhase(window, NOW + 10 * MINUTE)).toBe('CLOSED');
  });

  it('locks submitting outside the window or without registration', () => {
    const registered = { ...window, isRegistered: true };
    expect(getSubmitLock(registered, NOW - 1)).toBe('NOT_STARTED');
    expect(getSubmitLock(registered, NOW)).toBeNull();
    expect(getSubmitLock(registered, NOW + 10 * MINUTE)).toBe('ENDED');
    expect(getSubmitLock({ ...window, isRegistered: false }, NOW)).toBe('NOT_REGISTERED');
  });

  it('formats the remaining time', () => {
    expect(formatCountdown(3_723_000)).toBe('01:02:03');
    expect(formatCountdown(2 * 86_400_000 + 1000)).toBe('2 ngày 00:00:01');
    expect(formatCountdown(1)).toBe('00:00:01');
    expect(formatCountdown(-5000)).toBe('00:00:00');
  });
});

describe('contest list', () => {
  it('shows active contests first and switches tabs', async () => {
    renderAt('/contests');

    expect(await screen.findByText('Weekly Contest #12')).toBeInTheDocument();
    expect(screen.queryByText('Weekly Contest #13')).not.toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Sắp diễn ra' }), { button: 0 });
    expect(await screen.findByText('Weekly Contest #13')).toBeInTheDocument();
    expect(screen.queryByText('Weekly Contest #12')).not.toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Đã kết thúc' }), { button: 0 });
    expect(await screen.findByText('Newbie Cup')).toBeInTheDocument();
  });

  it('drops a contest from the active tab when its time runs out', async () => {
    renderAt('/contests');
    expect(await screen.findByText('Sprint 30 phút')).toBeInTheDocument();

    await advance(2 * MINUTE + 1000);

    expect(screen.queryByText('Sprint 30 phút')).not.toBeInTheDocument();
    expect(screen.getByText('Weekly Contest #12')).toBeInTheDocument();
  });
});

describe('contest detail', () => {
  it('reveals the problems after registering', async () => {
    renderAt('/contests/1');

    expect(await screen.findByText('Đề đang được khoá')).toBeInTheDocument();
    expect(screen.queryByText('Two Sum')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Đăng ký tham gia' }));

    expect(await screen.findByText('Two Sum')).toBeInTheDocument();
    expect(screen.getByText('Đã đăng ký')).toBeInTheDocument();
    expect(screen.getByText('43')).toBeInTheDocument();
  });

  it('opens the problems when an upcoming contest starts', async () => {
    renderAt('/contests/3');
    expect(await screen.findByText('Đề bài sẽ mở khi kỳ thi bắt đầu.')).toBeInTheDocument();

    await advance(91_000);

    expect(await screen.findByText('Two Sum')).toBeInTheDocument();
  });

  it('offers no registration for a finished contest', async () => {
    renderAt('/contests/6');

    expect(await screen.findByText('Two Sum')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đăng ký tham gia' })).not.toBeInTheDocument();
    expect(
      screen.getByText('Kỳ thi đã kết thúc. Bạn vẫn xem được đề nhưng không nộp bài được.')
    ).toBeInTheDocument();
  });

  it('shows an error for an unknown contest', async () => {
    renderAt('/contests/999');

    expect(await screen.findByText('Không tìm thấy kỳ thi.')).toBeInTheDocument();
  });
});

describe('contest workspace', () => {
  it('submits while the contest runs', async () => {
    renderAt('/contests/2/problems/10');
    const editor = await screen.findByLabelText('Mã nguồn');

    fireEvent.change(editor, { target: { value: 'int main() {}' } });
    fireEvent.click(screen.getByRole('button', { name: 'Nộp bài' }));

    expect(
      await screen.findByText('Đã nộp bài A (dữ liệu mẫu, chưa chấm thật).')
    ).toBeInTheDocument();
  });

  it('locks submitting at the end time and keeps the draft', async () => {
    renderAt('/contests/2/problems/10');
    const editor = await screen.findByLabelText('Mã nguồn');
    fireEvent.change(editor, { target: { value: 'print(1)' } });
    expect(screen.getByRole('button', { name: 'Nộp bài' })).toBeEnabled();

    await advance(2 * MINUTE + 1000);

    expect(screen.getByRole('button', { name: 'Nộp bài' })).toBeDisabled();
    expect(screen.getByText('Kỳ thi đã hết giờ, không thể nộp bài nữa.')).toBeInTheDocument();
    expect(screen.getByLabelText('Mã nguồn')).toHaveValue('print(1)');
  });

  it('keeps one draft per problem across switching and leaving', async () => {
    const view = renderAt('/contests/2/problems/10');
    fireEvent.change(await screen.findByLabelText('Mã nguồn'), {
      target: { value: 'bai A' },
    });

    fireEvent.click(screen.getByRole('link', { name: 'Bài B: Binary Search' }));
    expect(screen.getByLabelText('Mã nguồn')).toHaveValue('');
    fireEvent.change(screen.getByLabelText('Mã nguồn'), { target: { value: 'bai B' } });
    fireEvent.click(screen.getByRole('link', { name: 'Bài A: Two Sum' }));
    expect(screen.getByLabelText('Mã nguồn')).toHaveValue('bai A');

    view.unmount();
    renderAt('/contests/2/problems/11');
    expect(await screen.findByLabelText('Mã nguồn')).toHaveValue('bai B');
  });

  it('highlights the countdown as the end approaches', async () => {
    renderAt('/contests/2/problems/10');
    await screen.findByLabelText('Mã nguồn');
    expect(screen.getByRole('timer')).toHaveAttribute('data-urgency', 'soon');

    await advance(MINUTE + 1000);

    expect(screen.getByRole('timer')).toHaveAttribute('data-urgency', 'critical');
  });

  it('rejects a late submission in the data layer as well', async () => {
    vi.setSystemTime(NOW + 2 * MINUTE);

    await expect(
      mockSubmit({ contestId: 2, problemId: 10, language: 'CPP17', sourceCode: 'x' })
    ).rejects.toMatchObject({ status: 400 });
  });
});
