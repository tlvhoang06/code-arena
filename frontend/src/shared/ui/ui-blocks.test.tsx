import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { buildMatchHeatmapDataset } from '@/shared/lib/heatmapData';
import {
  AccountMenu,
  EloSegmentedRing,
  FlipCountdownTimer,
  GridBeamBackdrop,
  HeatmapCells,
  HeatmapChart,
  HeatmapInteractionBoundary,
  HeatmapInteractionProvider,
  HeatmapLegend,
  HeatmapTooltip,
  HeatmapXAxis,
  HeatmapYAxis,
  JudgeProgressBar,
  MatchmakingRadar,
  MorphSubmitButton,
  OdometerNumber,
  PaginationBar,
  ProfileUserCard,
  RankMedal,
  RollingNumber,
  RoomCodeInput,
  ShapeTrailBackdrop,
  StreakFlameBadge,
  computePaginationSlots,
  type RoomCodeStatus,
} from './index';

describe('CodeArena interactive UI blocks (Lucian Wave 1)', () => {
  it('GridBeamBackdrop renders children and handles pointer events safely without canvas context', () => {
    const { container } = render(
      <GridBeamBackdrop data-testid="grid-backdrop">
        <span>Arena Hero Content</span>
      </GridBeamBackdrop>
    );

    expect(screen.getByText('Arena Hero Content')).toBeInTheDocument();
    const wrapper = screen.getByTestId('grid-backdrop');
    fireEvent.pointerMove(wrapper, { clientX: 80, clientY: 60 });
    expect(wrapper.style.getPropertyValue('--mx')).not.toBe('');
    fireEvent.pointerLeave(wrapper);
    expect(wrapper.style.getPropertyValue('--mx')).toBe('-240px');
    expect(container.querySelector('canvas')).toBeInTheDocument();
  });

  it('RoomCodeInput normalizes alphanumeric input, supports 6-char paste onComplete, and marks aria-invalid on error', async () => {
    const onComplete = vi.fn();

    function Harness({ status = 'idle' }: { status?: RoomCodeStatus }) {
      const [code, setCode] = useState('');
      return (
        <RoomCodeInput
          value={code}
          onChange={setCode}
          onComplete={onComplete}
          status={status}
          message={status === 'error' ? 'Invalid room code' : undefined}
        />
      );
    }

    const { rerender } = render(<Harness />);
    const input = screen.getByRole('textbox', { name: 'Room code' }) as HTMLInputElement;

    fireEvent.paste(input, {
      clipboardData: {
        getData: () => 'ab-12!cd',
      },
    });

    expect(input.value).toBe('AB12CD');
    expect(onComplete).toHaveBeenCalledWith('AB12CD');

    rerender(<Harness status="error" />);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid room code');
  });

  it('JudgeProgressBar switches from indeterminate QUEUED to determinate RUNNING/COMPLETED with steps', () => {
    const { rerender } = render(<JudgeProgressBar status="QUEUED" total={10} />);
    const bar = screen.getByRole('progressbar');
    expect(bar).not.toHaveAttribute('aria-valuenow');
    expect(screen.getByText('Queued')).toBeInTheDocument();

    rerender(
      <JudgeProgressBar
        status="RUNNING"
        passed={4}
        total={10}
        steps={[{ id: '1', label: 'Compile C++17', time: '00:01', state: 'done' }]}
      />
    );
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '40');
    expect(screen.getByText('4/10 test cases')).toBeInTheDocument();
    expect(screen.getByText('Compile C++17')).toBeInTheDocument();

    rerender(
      <JudgeProgressBar status="COMPLETED" verdict="ACCEPTED" passed={10} total={10} />
    );
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByText('ACCEPTED')).toBeInTheDocument();
  });

  it('RollingNumber renders formatted numeric value and signed delta indicator', () => {
    const { rerender } = render(
      <RollingNumber value={1420} delta={16} deltaLabel="1v1 Ranked" />
    );
    expect(screen.getByRole('img', { name: '1,420' })).toBeInTheDocument();
    expect(screen.getByText('+16')).toBeInTheDocument();
    expect(screen.getByText('1v1 Ranked')).toBeInTheDocument();

    rerender(<RollingNumber value={1406} delta={-14} />);
    expect(screen.getByRole('img', { name: '1,406' })).toBeInTheDocument();
    expect(screen.getByText('-14')).toBeInTheDocument();
  });

  it('FlipCountdownTimer formats MM:SS and HH:MM:SS, clamps negative values, and shifts color thresholds', () => {
    const { rerender } = render(
      <FlipCountdownTimer remainingSeconds={300} totalSeconds={600} showProgress />
    );
    expect(screen.getByRole('timer')).toHaveAttribute('aria-label', 'Time remaining: 05:00');

    rerender(<FlipCountdownTimer remainingSeconds={3905} />);
    expect(screen.getByRole('timer')).toHaveAttribute('aria-label', 'Time remaining: 01:05:05');

    rerender(<FlipCountdownTimer remainingSeconds={-12} />);
    expect(screen.getByRole('timer')).toHaveAttribute('aria-label', 'Time remaining: 00:00');
  });

  it('MatchmakingRadar renders ELO tolerance, status text, and triggers candidate selection', () => {
    const onSelect = vi.fn();

    render(
      <MatchmakingRadar
        eloRating={1420}
        tolerance={150}
        elapsedSeconds={32}
        candidates={[
          { id: 'c1', label: 'coder_b', elo: 1445, angleDeg: 45, distanceRatio: 0.6, state: 'detected' },
        ]}
        onCandidateSelect={onSelect}
      />
    );

    expect(screen.getByText('ELO 1420 ±150')).toBeInTheDocument();
    expect(screen.getByText('00:32')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'coder_b (ELO 1445)' }));
    expect(onSelect).toHaveBeenCalledWith('c1');
  });

  it('ShapeTrailBackdrop renders children and canvas cleanly with pointer/click events and interactive toggle', () => {
    const { container, rerender } = render(
      <ShapeTrailBackdrop data-testid="shape-trail">
        <span>Hero Layer</span>
      </ShapeTrailBackdrop>
    );

    expect(screen.getByText('Hero Layer')).toBeInTheDocument();
    expect(container.querySelector('canvas')).toBeInTheDocument();

    const backdrop = screen.getByTestId('shape-trail');
    fireEvent.pointerMove(backdrop, { clientX: 50, clientY: 50 });
    fireEvent.click(backdrop, { clientX: 50, clientY: 50 });
    fireEvent.pointerLeave(backdrop);

    rerender(
      <ShapeTrailBackdrop interactive={false} data-testid="shape-trail">
        <span>Static Hero</span>
      </ShapeTrailBackdrop>
    );
    expect(screen.getByText('Static Hero')).toBeInTheDocument();
  });

  it('MorphSubmitButton transitions cleanly across idle, loading, success, and error states with screen-reader status', () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <MorphSubmitButton
        state="idle"
        idleLabel="Đăng nhập"
        loadingLabel="Đang xử lý"
        successLabel="Thành công"
        errorLabel="Thử lại"
        onClick={onClick}
      />
    );

    const btn = screen.getByRole('button', { name: 'Đăng nhập' });
    expect(btn).toBeEnabled();
    expect(btn).toHaveAttribute('data-state', 'idle');
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <MorphSubmitButton
        state="loading"
        idleLabel="Đăng nhập"
        loadingLabel="Đang xử lý"
        successLabel="Thành công"
        errorLabel="Thử lại"
      />
    );
    const busyBtn = screen.getByRole('button');
    expect(busyBtn).toBeDisabled();
    expect(busyBtn).toHaveAttribute('aria-busy', 'true');
    expect(busyBtn).toHaveAttribute('data-state', 'loading');
    expect(screen.getByRole('status')).toHaveTextContent('Đang xử lý');

    rerender(
      <MorphSubmitButton
        state="success"
        idleLabel="Đăng nhập"
        loadingLabel="Đang xử lý"
        successLabel="Thành công"
        errorLabel="Thử lại"
      />
    );
    const okBtn = screen.getByRole('button');
    expect(okBtn).toBeDisabled();
    expect(okBtn).toHaveAttribute('data-state', 'success');
    expect(screen.getByRole('status')).toHaveTextContent('Thành công');

    rerender(
      <MorphSubmitButton
        state="error"
        idleLabel="Đăng nhập"
        loadingLabel="Đang xử lý"
        successLabel="Thành công"
        errorLabel="Thử lại"
      />
    );
    const errBtn = screen.getByRole('button', { name: 'Thử lại' });
    expect(errBtn).toBeEnabled();
    expect(errBtn).toHaveAttribute('data-state', 'error');
  });

  it('PaginationBar computes exact slots and handles sliding window, disabled ends, and live status', () => {
    expect(computePaginationSlots(1, 1)).toEqual([1]);
    expect(computePaginationSlots(2, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(computePaginationSlots(1, 20)).toEqual([1, 2, 3, 4, 5, '', 20]);
    expect(computePaginationSlots(10, 20)).toEqual([1, '', 9, 10, 11, '', 20]);
    expect(computePaginationSlots(19, 20)).toEqual([1, '', 16, 17, 18, 19, 20]);

    function Harness({ initialPage = 1, total = 20 }: { initialPage?: number; total?: number }) {
      const [page, setPage] = useState(initialPage);
      return (
        <PaginationBar
          page={page}
          totalPages={total}
          onPageChange={setPage}
          ariaLabel="Training Dojo pages"
        />
      );
    }

    const { unmount } = render(<Harness initialPage={1} total={1} />);
    expect(screen.getByRole('navigation', { name: 'Training Dojo pages' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trang trước' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Trang sau' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Trang 1' })).toHaveAttribute('aria-current', 'page');
    unmount();

    render(<Harness initialPage={1} total={20} />);
    expect(screen.getByRole('button', { name: 'Trang trước' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Trang sau' })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
    expect(screen.getByRole('button', { name: 'Trang 2' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('status')).toHaveTextContent('Trang 2 / 20');
    expect(screen.getByRole('button', { name: 'Trang trước' })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'Trang 20' }));
    expect(screen.getByRole('button', { name: 'Trang 20' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Trang sau' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Trang 16' })).toBeInTheDocument();
  });

  it('AccountMenu opens from circular avatar, supports keyboard navigation, outside click dismiss, and item callbacks', () => {
    const onProfile = vi.fn();
    const onBookmarks = vi.fn();
    const onSettings = vi.fn();
    const onHelp = vi.fn();
    const onLogout = vi.fn();

    render(
      <div>
        <button type="button">Outside target</button>
        <AccountMenu
          displayName="Dev Coder"
          username="dev_coder"
          rankTitle="Specialist"
          eloRating={1520}
          online
          items={[
            { id: 'profile', label: 'Hồ sơ', icon: <span aria-hidden="true" />, onSelect: onProfile },
            { id: 'bookmarks', label: 'Bookmarks', icon: <span aria-hidden="true" />, onSelect: onBookmarks },
            { id: 'settings', label: 'Cài đặt', icon: <span aria-hidden="true" />, onSelect: onSettings },
            { id: 'help', label: 'Trợ giúp', icon: <span aria-hidden="true" />, onSelect: onHelp },
            { id: 'logout', label: 'Đăng xuất', icon: <span aria-hidden="true" />, danger: true, separatorBefore: true, onSelect: onLogout },
          ]}
        />
      </div>
    );

    const trigger = screen.getByRole('button', { name: 'Mở menu tài khoản' });
    const menu = screen.getByRole('menu', { name: 'Menu tài khoản' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveAttribute('aria-controls', menu.id);

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Dev Coder')).toBeInTheDocument();
    expect(screen.getByText('@dev_coder')).toBeInTheDocument();
    expect(screen.getByText('Specialist')).toBeInTheDocument();
    expect(screen.getByText('1520')).toBeInTheDocument();

    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    const profileItem = screen.getByRole('menuitem', { name: 'Hồ sơ' });
    expect(document.activeElement).toBe(profileItem);

    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Bookmarks' }));

    fireEvent.keyDown(menu, { key: 'End' });
    const logoutItem = screen.getByRole('menuitem', { name: 'Đăng xuất' });
    expect(document.activeElement).toBe(logoutItem);

    fireEvent.keyDown(menu, { key: 'Home' });
    expect(document.activeElement).toBe(profileItem);

    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside target' }));
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Đăng xuất' }));
    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(trigger);
    fireEvent.keyDown(menu, { key: 'Tab' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('RankMedal renders registered static SVG assets with accessible and decorative modes', () => {
    const { rerender, container } = render(<RankMedal tier="expert" size={40} />);
    const img = screen.getByRole('img', { name: 'Huy hiệu EXPERT' });
    expect(img).toHaveAttribute('width', '40');
    expect(img).toHaveAttribute('height', '40');
    expect(img).toHaveAttribute('src');

    rerender(<RankMedal tier="pupil" size={18} decorative />);
    const decorativeImg = container.querySelector('img');
    expect(decorativeImg).toHaveAttribute('aria-hidden', 'true');
    expect(decorativeImg).toHaveAttribute('alt', '');
  });

  it('EloSegmentedRing renders 8 segmented tracks, keeps center children interactive, and shows matte ELO pill', () => {
    const onCenterClick = vi.fn();
    render(
      <EloSegmentedRing elo={1900} progress={0.5} segments={8} size={204}>
        <button type="button" onClick={onCenterClick}>
          Mascot
        </button>
      </EloSegmentedRing>
    );

    const svg = screen.getByLabelText('Tiến trình ELO: 1,900');
    expect(svg.querySelectorAll('g')).toHaveLength(8);
    expect(svg.getAttribute('class')).toContain('pointer-events-none');
    expect(svg).toHaveAttribute('data-target-progress', '0.500');

    const pill = screen.getByLabelText('ELO 1900');
    const digits = Array.from(pill.querySelectorAll('.u426-col > span')).map((node) =>
      node.getAttribute('data-d')
    );
    expect(digits).toEqual(['1', '9', '0', '0']);
    expect(pill.querySelector('i')?.textContent).toBe(',');
    expect(pill.textContent?.endsWith('ELO')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Mascot' }));
    expect(onCenterClick).toHaveBeenCalledTimes(1);
  });

  it('OdometerNumber (#426) settles digits immediately in reduced-motion/jsdom and updates on value change', () => {
    const { rerender } = render(
      <OdometerNumber value={1520} ariaLabel="ELO 1520" suffix="ELO" />
    );

    const root = screen.getByTestId('odometer-number');
    expect(root).toHaveAttribute('aria-label', 'ELO 1520');
    const cols = () => Array.from(root.querySelectorAll('.u426-col > span'));
    expect(cols().map((n) => n.getAttribute('data-d'))).toEqual(['1', '5', '2', '0']);
    expect(cols().map((n) => (n as HTMLElement).style.getPropertyValue('--d'))).toEqual([
      '11',
      '15',
      '12',
      '10',
    ]);
    fireEvent.pointerEnter(root);

    rerender(<OdometerNumber value={2105} ariaLabel="ELO 2105" suffix="ELO" />);
    expect(cols().map((n) => n.getAttribute('data-d'))).toEqual(['2', '1', '0', '5']);
    expect(cols().map((n) => (n as HTMLElement).style.getPropertyValue('--d'))).toEqual([
      '12',
      '11',
      '10',
      '15',
    ]);
  });

  it('StreakFlameBadge renders muted inactive state at 0 and glowing scaling active state when count > 0', () => {
    const { rerender } = render(<StreakFlameBadge count={0} doneDays={0} size={32} />);
    const inactive = screen.getByLabelText('Chuỗi 0 ngày liên tiếp');
    expect(inactive).toHaveAttribute('data-active', 'false');
    expect(inactive).toHaveAttribute('data-done-days', '0');
    expect(inactive.querySelector('.u379-badge-glow')).toBeNull();
    expect((inactive.querySelector('.u379-fl-wrap') as HTMLElement).style.transform).toBe(
      'scale(1)'
    );
    expect(inactive).toHaveTextContent('0');

    rerender(<StreakFlameBadge count={5} doneDays={4} size={32} />);
    const active = screen.getByLabelText('Chuỗi 5 ngày liên tiếp');
    expect(active).toHaveAttribute('data-active', 'true');
    expect(active).toHaveAttribute('data-done-days', '4');
    expect(active.querySelector('.u379-badge-glow')).not.toBeNull();
    expect((active.querySelector('.u379-fl-wrap') as HTMLElement).style.transform).toBe(
      'scale(0.98)'
    );
    expect(active).toHaveTextContent('5');
  });

  it('ProfileUserCard renders IllustratedAvatar fallback, falls back on image error, and shows W/D/L stats', () => {
    const { rerender } = render(
      <ProfileUserCard
        displayName="Dev Coder"
        username="dev_coder"
        email="dev@codearena.dev"
        avatarUrl={null}
        rankBadge={<span>Pupil</span>}
        eloRating={1420}
        winsCount={10}
        lossesCount={4}
        drawsCount={2}
        createdAtFormatted="10/01/2026"
      />
    );

    expect(screen.getByText('Dev Coder')).toBeInTheDocument();
    expect(screen.getByText('@dev_coder')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'User avatar illustration' })).toBeInTheDocument();
    expect(screen.getByTestId('stat-wins')).toHaveTextContent('10');
    expect(screen.getByTestId('stat-draws')).toHaveTextContent('2');
    expect(screen.getByTestId('stat-losses')).toHaveTextContent('4');

    rerender(
      <ProfileUserCard
        displayName="Dev Coder"
        username="dev_coder"
        avatarUrl="https://invalid.example.local/avatar.png"
        rankBadge={<span>Pupil</span>}
        eloRating={1420}
        winsCount={10}
        lossesCount={4}
        drawsCount={2}
        createdAtFormatted="10/01/2026"
      />
    );

    const img = screen.getByRole('img', { name: 'Dev Coder' });
    fireEvent.error(img);
    expect(screen.getByRole('img', { name: 'User avatar illustration' })).toBeInTheDocument();
  });

  it('ActivityHeatmap deduplicates matches across sources, shows tooltip on hover/focus, and dims via legend', () => {
    const refDate = new Date('2026-12-21T12:00:00Z');
    const dataset = buildMatchHeatmapDataset(
      [
        { id: 1, matchId: 101, eloBefore: 1400, eloAfter: 1420, eloDelta: 20, createdAt: '2026-12-20T10:00:00Z' },
        { id: 2, matchId: 102, eloBefore: 1420, eloAfter: 1405, eloDelta: -15, createdAt: '2026-12-19T10:00:00Z' },
      ],
      [
        {
          matchId: 101,
          mode: 'SOLO_RANKED',
          opponentId: 2,
          opponentDisplayName: 'Opponent',
          outcome: 'PLAYER_A_WIN',
          result: 'WIN',
          eloDelta: 20,
          endedAt: '2026-12-20T10:00:00Z',
        },
      ],
      refDate
    );

    expect(dataset.columns).toHaveLength(53);
    expect(dataset.totalCount).toBe(2);

    render(
      <HeatmapInteractionProvider>
        <HeatmapInteractionBoundary>
          <HeatmapChart data={dataset.columns}>
            <HeatmapXAxis />
            <HeatmapYAxis tickFilter="even" />
            <HeatmapCells inactiveOpacity={0.35} unitLabel="Match" />
            <HeatmapTooltip unitLabel="Match" />
          </HeatmapChart>
          <HeatmapLegend inactiveOpacity={0.35} />
        </HeatmapInteractionBoundary>
      </HeatmapInteractionProvider>
    );

    const activeCell = screen.getByRole('button', { name: '1 Match ngày 20/12/2026' });
    fireEvent.focus(activeCell);
    expect(screen.getByTestId('heatmap-tooltip')).toHaveTextContent('1 Match');

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Mức 4' }));
    expect(activeCell.style.opacity).toBe('0.35');
  });
});
