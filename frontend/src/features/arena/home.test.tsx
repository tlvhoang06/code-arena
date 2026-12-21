import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthProvider, DevRoleSwitcher } from '@/core/auth';
import { resetMockContests } from '@/features/contest/mockContests';
import { HomeHighlights } from './HomeHighlights';

function renderHighlights() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <HomeHighlights />
        <DevRoleSwitcher />
      </AuthProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  localStorage.clear();
  resetMockContests(Date.now());
});

describe('home page highlights', () => {
  it('asks a guest to sign in instead of listing data', async () => {
    renderHighlights();

    expect(await screen.findByRole('link', { name: 'Đăng nhập để xem' })).toHaveAttribute(
      'href',
      '/login'
    );
    expect(screen.queryByText('Weekly Contest #13')).not.toBeInTheDocument();
  });

  it('lists running and upcoming contests plus new problems for a signed-in user', async () => {
    renderHighlights();
    fireEvent.click(await screen.findByRole('button', { name: 'CODER' }));

    expect(await screen.findByRole('link', { name: 'Weekly Contest #12' })).toHaveAttribute(
      'href',
      '/contests/1'
    );
    expect(screen.getByRole('link', { name: 'Weekly Contest #13' })).toBeInTheDocument();
    expect(screen.queryByText('Newbie Cup')).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Ngoặc hợp lệ' })).toHaveAttribute(
      'href',
      '/practice/solve/13'
    );
  });
});
