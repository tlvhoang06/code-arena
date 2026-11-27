import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App';

describe('App shell', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders CodeArena branding and all four core modes', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        status: 'UP',
        service: 'codearena-backend',
        sandbox: 'go-judge',
        version: '0.1.0',
      }),
    } as Response);

    render(<App />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('CodeArena');
    expect(screen.getByText('Luyện tập (Practice Dojo)')).toBeInTheDocument();
    expect(screen.getByText('Đấu trường Solo Ranked 1vs1')).toBeInTheDocument();
    expect(screen.getByText('Phòng riêng (Private Room)')).toBeInTheDocument();
    expect(screen.getByText('Contest & Leaderboard')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('backend-status')).toHaveTextContent('API UP · Sandbox: go-judge');
    });
  });

  it('shows offline badge gracefully when backend is unreachable', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network error'));

    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('backend-status')).toHaveTextContent(
        'Backend chưa kết nối (Offline)'
      );
    });
  });
});

