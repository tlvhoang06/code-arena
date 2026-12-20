import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '@/core/theme/ThemeProvider';
import { SettingsPage } from './SettingsPage';

const mockLogout = vi.fn().mockResolvedValue(undefined);

vi.mock('@/core/auth', () => ({
  useAuth: () => ({
    user: {
      id: 7,
      username: 'quang_coder',
      displayName: 'Quang Coder',
      role: 'CODER',
      eloRating: 1680,
      rankTitle: 'Specialist',
    },
    status: 'authenticated',
    accessToken: 'token',
    sessionNotice: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: mockLogout,
    refreshUser: vi.fn(),
    hasRole: () => false,
    clearSessionNotice: vi.fn(),
  }),
}));

function renderSettings() {
  return render(
    <MemoryRouter initialEntries={['/settings']}>
      <ThemeProvider>
        <SettingsPage />
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('SettingsPage', () => {
  beforeEach(() => {
    mockLogout.mockClear();
    localStorage.clear();
    document.documentElement.setAttribute('data-theme', 'dark');
    document.documentElement.removeAttribute('data-palette');
  });

  it('renders left navigation with 4 sections and switches active item on click', () => {
    renderSettings();

    const nav = screen.getByRole('navigation', { name: 'Điều hướng cài đặt' });
    const mascotBtn = within(nav).getByRole('button', { name: 'Mascot' });
    const colorBtn = within(nav).getByRole('button', { name: 'Màu sắc' });
    const appearanceBtn = within(nav).getByRole('button', { name: 'Giao diện' });
    const accountBtn = within(nav).getByRole('button', { name: 'Tài khoản' });

    expect(mascotBtn).toHaveAttribute('aria-current', 'true');
    expect(colorBtn).toBeInTheDocument();
    expect(appearanceBtn).toBeInTheDocument();
    expect(accountBtn).toBeInTheDocument();

    fireEvent.click(colorBtn);
    expect(colorBtn).toHaveAttribute('aria-current', 'true');
    expect(mascotBtn).not.toHaveAttribute('aria-current');
  });

  it('renders minimalist Mascot studio without Export/Copy/Generate/Import controls', () => {
    renderSettings();

    expect(screen.queryByRole('button', { name: /export/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /copy/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/generate/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/import/i)).not.toBeInTheDocument();

    expect(screen.getByRole('radio', { name: 'Neon Citrus Orb' })).toHaveAttribute(
      'aria-checked',
      'true'
    );

    const happyMood = screen.getByRole('radio', { name: 'Happy' });
    const neutralMood = screen.getByRole('radio', { name: 'Neutral' });
    expect(happyMood).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(neutralMood);
    expect(neutralMood).toHaveAttribute('aria-checked', 'true');

    const blockedState = screen.getByRole('radio', { name: 'Blocked' });
    fireEvent.click(blockedState);
    expect(blockedState).toHaveAttribute('aria-checked', 'true');
  });

  it('switches color schema to Sunset, updates data-palette, syncs Mascot gradient, and persists in localStorage', () => {
    const { container } = renderSettings();

    const emeraldOption = screen.getByRole('radio', { name: /Emerald/i });
    const sunsetOption = screen.getByRole('radio', { name: /Sunset/i });
    const gameOption = screen.getByRole('radio', { name: /Game Green/i });
    const legacyOption = screen.getByRole('radio', { name: /Tensor Olive/i });

    expect(emeraldOption).toHaveAttribute('aria-checked', 'true');
    expect(sunsetOption).toHaveAttribute('aria-checked', 'false');
    expect(gameOption).toBeInTheDocument();
    expect(legacyOption).toBeInTheDocument();

    const getMascotSlots = () =>
      Array.from(container.querySelectorAll('[data-mascot-palette]'));

    expect(getMascotSlots().length).toBeGreaterThan(0);
    expect(
      getMascotSlots().every((el) => el.getAttribute('data-mascot-palette') === 'emerald')
    ).toBe(true);
    expect(container.querySelector('#mascot')?.innerHTML).toContain('#F4FF61');

    fireEvent.click(sunsetOption);
    expect(sunsetOption).toHaveAttribute('aria-checked', 'true');
    expect(emeraldOption).toHaveAttribute('aria-checked', 'false');
    expect(document.documentElement.getAttribute('data-palette')).toBe('sunset');
    expect(localStorage.getItem('codearena.palette')).toBe('sunset');
    expect(
      getMascotSlots().every((el) => el.getAttribute('data-mascot-palette') === 'sunset')
    ).toBe(true);
    expect(container.querySelector('#mascot')?.innerHTML).toContain('#F88F22');
    expect(container.querySelector('#mascot')?.innerHTML).toContain('#EA6113');

    fireEvent.click(gameOption);
    expect(
      getMascotSlots().every((el) => el.getAttribute('data-mascot-palette') === 'game')
    ).toBe(true);
    expect(container.querySelector('#mascot')?.innerHTML).toContain('#5DD62C');

    fireEvent.click(legacyOption);
    expect(
      getMascotSlots().every((el) => el.getAttribute('data-mascot-palette') === 'legacy')
    ).toBe(true);
    expect(container.querySelector('#mascot')?.innerHTML).toContain('#7AC943');

    fireEvent.click(emeraldOption);
    expect(document.documentElement.hasAttribute('data-palette')).toBe(false);
    expect(localStorage.getItem('codearena.palette')).toBe('emerald');
    expect(
      getMascotSlots().every((el) => el.getAttribute('data-mascot-palette') === 'emerald')
    ).toBe(true);
    expect(container.querySelector('#mascot')?.innerHTML).toContain('#F4FF61');
  });

  it('switches Dark/Light theme and shows honest account summary', () => {
    renderSettings();

    const lightBtn = screen.getByRole('radio', { name: 'Sáng (Light)' });
    fireEvent.click(lightBtn);
    expect(lightBtn).toHaveAttribute('aria-checked', 'true');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    expect(screen.getByText('Quang Coder')).toBeInTheDocument();
    expect(screen.getByText('@quang_coder')).toBeInTheDocument();
    expect(screen.getByText('1,680')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mở hồ sơ cá nhân' })).toHaveAttribute(
      'href',
      '/profile'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });
});
