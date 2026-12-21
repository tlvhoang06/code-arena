import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, DevRoleSwitcher } from '@/core/auth';
import * as arenaApi from '@/features/arena/arenaApi';
import { resetMockContests } from '@/features/contest/mockContests';
import { toast } from '@/shared/ui';
import { NotificationBell } from './NotificationBell';
import { POLL_INTERVAL_MS } from './useNotifications';

function renderBell() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <NotificationBell />
        <DevRoleSwitcher />
      </AuthProvider>
    </MemoryRouter>
  );
}

async function signIn() {
  fireEvent.click(await screen.findByRole('button', { name: 'CODER' }));
}

function openMenu(name: RegExp) {
  fireEvent.keyDown(screen.getByRole('button', { name }), { key: 'Enter' });
}

beforeEach(() => {
  localStorage.clear();
  resetMockContests(Date.now());
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('notification bell', () => {
  it('stays hidden for a guest', async () => {
    renderBell();

    await screen.findByRole('button', { name: 'CODER' });
    expect(screen.queryByRole('button', { name: /Thông báo/ })).not.toBeInTheDocument();
  });

  it('lists new contests and problems, and clears the count once closed', async () => {
    renderBell();
    await signIn();

    await screen.findByRole('button', { name: /chưa đọc/ });
    openMenu(/Thông báo/);

    expect(screen.getByRole('menuitem', { name: /Weekly Contest #13/ })).toHaveAttribute(
      'href',
      '/contests/4'
    );
    expect(screen.getByRole('menuitem', { name: /Ngoặc hợp lệ/ })).toHaveAttribute(
      'href',
      '/practice/solve/13'
    );
    expect(screen.queryByRole('menuitem', { name: /Newbie Cup/ })).not.toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

    expect(await screen.findByRole('button', { name: 'Thông báo' })).toBeInTheDocument();
    expect(localStorage.getItem('codearena.notifications.read.9001')).toContain('contest-4');
  });

  it('raises a toast only for items that appear after the first load', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const toastSpy = vi.spyOn(toast, 'info').mockImplementation(() => '');
    const problem = (id: number, title: string) => ({
      id,
      title,
      difficulty: 'EASY' as const,
      eloDifficulty: 900,
      createdAt: new Date().toISOString(),
    });
    const problemsSpy = vi
      .spyOn(arenaApi, 'fetchRecentProblems')
      .mockResolvedValue([problem(1, 'Bài cũ')]);

    renderBell();
    await signIn();
    await screen.findByRole('button', { name: /chưa đọc/ });
    expect(toastSpy).not.toHaveBeenCalled();

    problemsSpy.mockResolvedValue([problem(2, 'Bài vừa đăng'), problem(1, 'Bài cũ')]);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
    });

    expect(toastSpy).toHaveBeenCalledTimes(1);
    expect(toastSpy).toHaveBeenCalledWith(
      'Bài toán mới: Bài vừa đăng',
      expect.anything()
    );
  });
});
