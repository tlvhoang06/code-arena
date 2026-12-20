import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@/core/theme/ThemeProvider';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  DataRow,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  ErrorState,
  GlowingEffect,
  Input,
  Label,
  LoadingState,
  MascotSlot,
  ModeCard,
  ModeCardArtwork,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  Toaster,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/shared/ui';

const OS_EMOJI_PATTERN = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

describe('shared/ui primitives', () => {
  it('Button renders tactile 3D variant, disables when isLoading, and prevents click', () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <Button variant="tactile" onClick={onClick}>
        Enter Arena
      </Button>
    );

    const button = screen.getByRole('button', { name: 'Enter Arena' });
    expect(button.className).toContain('shadow-[0_4px_0_0_var(--ca-brand-lip)]');
    expect(button).toBeEnabled();

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button variant="tactile" isLoading onClick={onClick}>
        Enter Arena
      </Button>
    );

    const loadingButton = screen.getByRole('button', { name: 'Enter Arena' });
    expect(loadingButton).toBeDisabled();
    expect(loadingButton).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(loadingButton);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('Badge applies mono tabular class and semantic tone classes', () => {
    render(
      <div>
        <Badge tone="success" mono>
          AC 100ms
        </Badge>
        <Badge tone="danger">WA</Badge>
        <Badge tone="purple">Grandmaster</Badge>
      </div>
    );

    const acBadge = screen.getByText('AC 100ms');
    expect(acBadge.className).toContain('ca-tabular');
    expect(acBadge.className).toContain('font-mono');
    expect(acBadge.className).toContain('text-success');

    expect(screen.getByText('WA').className).toContain('text-danger');
    expect(screen.getByText('Grandmaster').className).toContain('text-purple');
  });

  it('Input and Textarea expose aria-invalid and error message text when error prop is passed', () => {
    render(
      <div>
        <Label htmlFor="handle">Handle</Label>
        <Input id="handle" error="Handle is required" />
        <Label htmlFor="bio">Bio</Label>
        <Textarea id="bio" error="Bio is too short" />
      </div>
    );

    const input = screen.getByLabelText('Handle');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    const inputError = screen.getByText('Handle is required');
    expect(inputError).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-describedby', inputError.id);

    const textarea = screen.getByLabelText('Bio');
    expect(textarea).toHaveAttribute('aria-invalid', 'true');
    const textareaError = screen.getByText('Bio is too short');
    expect(textareaError).toBeInTheDocument();
    expect(textarea).toHaveAttribute('aria-describedby', textareaError.id);
  });

  it('Dialog opens, traps content, and renders title/description cleanly', () => {
    render(
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline">Open Rules</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Match Rules</DialogTitle>
            <DialogDescription>Solve faster with fewer wrong submissions.</DialogDescription>
          </DialogHeader>
          <p>Standard IO applies to all problems.</p>
          <DialogFooter>
            <Button variant="primary">Acknowledge</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open Rules' }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText('Match Rules')).toBeInTheDocument();
    expect(screen.getByText('Solve faster with fewer wrong submissions.')).toBeInTheDocument();
    expect(screen.getByText('Standard IO applies to all problems.')).toBeInTheDocument();
  });

  it('Tabs switches active tab content on click', () => {
    render(
      <Tabs defaultValue="statement">
        <TabsList>
          <TabsTrigger value="statement">Statement</TabsTrigger>
          <TabsTrigger value="submissions">Submissions</TabsTrigger>
        </TabsList>
        <TabsContent value="statement">Find the shortest path.</TabsContent>
        <TabsContent value="submissions">3 accepted runs.</TabsContent>
      </Tabs>
    );

    expect(screen.getByText('Find the shortest path.')).toBeVisible();
    expect(screen.queryByText('3 accepted runs.')).not.toBeInTheDocument();

    const submissionsTab = screen.getByRole('tab', { name: 'Submissions' });
    fireEvent.mouseDown(submissionsTab);
    fireEvent.click(submissionsTab);

    expect(screen.getByText('3 accepted runs.')).toBeVisible();
  });

  it('MascotSlot renders all 5 moods cleanly with accessible svg/label and accepts custom asset override', () => {
    const moods = ['idle', 'waiting', 'celebrate', 'error', 'empty'] as const;

    const { rerender } = render(
      <div>
        {moods.map((mood) => (
          <MascotSlot key={mood} mood={mood} size="md" />
        ))}
      </div>
    );

    for (const mood of moods) {
      const slot = screen.getByRole('img', { name: new RegExp(mood, 'i') });
      expect(slot).toBeInTheDocument();
      expect(slot).toHaveAttribute('data-mood', mood);
      expect(slot.querySelector('svg, canvas')).not.toBeNull();
    }

    rerender(
      <MascotSlot
        mood="idle"
        avatarState="working"
        avatarMood="happy"
        size="xl"
      />
    );

    const interactiveSlot = screen.getByRole('img', { name: /CodeArena mascot idle/i });
    expect(interactiveSlot.className).toContain('size-32');
    expect(interactiveSlot).toHaveAttribute('data-avatar-state', 'working');
    expect(interactiveSlot).toHaveAttribute('data-avatar-mood', 'happy');

    rerender(
      <MascotSlot
        mood="celebrate"
        size="lg"
        asset={<span data-testid="custom-mascot">Custom Victory Emblem</span>}
      />
    );

    expect(screen.getByTestId('custom-mascot')).toBeInTheDocument();
  });

  it('LoadingState, EmptyState (with mascot slot), and ErrorState (invoking onRetry) render expected content without OS emojis', () => {
    const onRetry = vi.fn();

    const { container } = render(
      <div>
        <LoadingState label="Compiling solution…" variant="spinner" />
        <LoadingState variant="skeleton" rows={2} />
        <EmptyState
          title="No matches yet"
          description="Queue up for a 1v1 duel to populate your history."
          action={<Button size="sm">Find Match</Button>}
        />
        <ErrorState
          title="Judge Unavailable"
          message="Could not reach sandbox service."
          onRetry={onRetry}
        />
      </div>
    );

    expect(screen.getByText('Compiling solution…')).toBeInTheDocument();
    expect(screen.getByText('No matches yet')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /empty/i })).toBeInTheDocument();
    expect(screen.getByText('Judge Unavailable')).toBeInTheDocument();
    expect(screen.getByText('Could not reach sandbox service.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    expect(OS_EMOJI_PATTERN.test(container.textContent ?? '')).toBe(false);
  });

  it('Card, Table, Select, DropdownMenu, Tooltip, and Toaster compose cleanly', () => {
    render(
      <ThemeProvider>
        <TooltipProvider>
          <Card>
            <CardHeader>
              <CardTitle>Leaderboard</CardTitle>
              <CardDescription>Top competitors this season</CardDescription>
            </CardHeader>
            <CardContent>
              <Table caption="Top competitors">
                <TableHeader>
                  <TableRow>
                    <TableHead>Rank</TableHead>
                    <TableHead>Handle</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell>1</TableCell>
                    <TableCell>tourist</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
              <Select defaultValue="cpp">
                <SelectTrigger aria-label="Language">
                  <SelectValue placeholder="Language" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cpp">C++20</SelectItem>
                  <SelectItem value="py">Python 3</SelectItem>
                </SelectContent>
              </Select>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm">
                    Actions
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem>Inspect</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem>Report</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="secondary" size="sm">
                    Rating Info
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Elo updated after each duel</TooltipContent>
              </Tooltip>
            </CardContent>
            <CardFooter>
              <span>Season 1</span>
            </CardFooter>
          </Card>
          <Toaster />
        </TooltipProvider>
      </ThemeProvider>
    );

    expect(screen.getByText('Leaderboard')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Top competitors' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Rank' })).toHaveAttribute('scope', 'col');
    expect(screen.getByText('tourist')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Language' })).toHaveTextContent('C++20');
    expect(screen.getByRole('button', { name: 'Actions' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rating Info' })).toBeInTheDocument();
  });

  it('Button with asChild forwards onClick when enabled and blocks click when isLoading or disabled', () => {
    const onClick = vi.fn((event: React.MouseEvent) => event.preventDefault());

    const { rerender } = render(
      <Button asChild onClick={onClick}>
        <a href="#arena">Join Match</a>
      </Button>
    );

    const link = screen.getByRole('link', { name: 'Join Match' });
    fireEvent.click(link);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button asChild isLoading onClick={onClick}>
        <a href="#arena">Join Match</a>
      </Button>
    );
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(link);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button asChild disabled onClick={onClick}>
        <a href="#arena">Join Match</a>
      </Button>
    );
    expect(link).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(link);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('Button asChild disabled blocks child onClick and Enter/Space keyboard activation, sets tabIndex=-1, and tactile includes aria-[disabled=true]:shadow-none', () => {
    const childSpy = vi.fn((event: React.MouseEvent) => event.preventDefault());
    const childKeyDownSpy = vi.fn();

    render(
      <Button asChild variant="tactile" disabled>
        <a href="/target" onClick={childSpy} onKeyDown={childKeyDownSpy}>
          Go
        </a>
      </Button>
    );

    const link = screen.getByText('Go').closest('a')!;
    expect(link.className).toContain('aria-[disabled=true]:shadow-none');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).toHaveAttribute('tabindex', '-1');

    const enterNotPrevented = fireEvent.keyDown(link, { key: 'Enter' });
    const spaceNotPrevented = fireEvent.keyDown(link, { key: ' ' });
    fireEvent.click(link);

    expect(enterNotPrevented).toBe(false);
    expect(spaceNotPrevented).toBe(false);
    expect(childKeyDownSpy).not.toHaveBeenCalled();
    expect(childSpy).not.toHaveBeenCalled();
  });

  it('Input and Textarea preserve DOM element and focus across error toggling and respect aria-invalid="false"', () => {
    const { rerender } = render(
      <div>
        <Label htmlFor="room-code">Room Code</Label>
        <Input id="room-code" aria-invalid="false" />
        <Label htmlFor="notes">Notes</Label>
        <Textarea id="notes" aria-invalid="false" />
      </div>
    );

    const inputEl = screen.getByLabelText('Room Code');
    const textareaEl = screen.getByLabelText('Notes');

    expect(inputEl).toHaveAttribute('aria-invalid', 'false');
    expect(inputEl.className).not.toContain('border-danger');
    expect(textareaEl).toHaveAttribute('aria-invalid', 'false');
    expect(textareaEl.className).not.toContain('border-danger');

    inputEl.focus();
    expect(document.activeElement).toBe(inputEl);

    rerender(
      <div>
        <Label htmlFor="room-code">Room Code</Label>
        <Input id="room-code" error="Invalid room code" />
        <Label htmlFor="notes">Notes</Label>
        <Textarea id="notes" error="Notes too long" />
      </div>
    );

    expect(screen.getByLabelText('Room Code')).toBe(inputEl);
    expect(document.activeElement).toBe(inputEl);
    expect(inputEl).toHaveAttribute('aria-invalid', 'true');
    expect(inputEl.className).toContain('border-danger');
    expect(screen.getByText('Invalid room code')).toBeInTheDocument();

    expect(screen.getByLabelText('Notes')).toBe(textareaEl);
    expect(textareaEl).toHaveAttribute('aria-invalid', 'true');
    expect(textareaEl.className).toContain('border-danger');
    expect(screen.getByText('Notes too long')).toBeInTheDocument();

    rerender(
      <div>
        <Label htmlFor="room-code">Room Code</Label>
        <Input id="room-code" />
        <Label htmlFor="notes">Notes</Label>
        <Textarea id="notes" />
      </div>
    );

    expect(screen.getByLabelText('Room Code')).toBe(inputEl);
    expect(document.activeElement).toBe(inputEl);
    expect(inputEl).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByText('Invalid room code')).not.toBeInTheDocument();
  });

  it('portaled overlay and popover contents apply z-50 stacking class', () => {
    render(
      <TooltipProvider>
        <Dialog open>
          <DialogContent data-testid="dialog-content">
            <DialogHeader>
              <DialogTitle>Stacking Check</DialogTitle>
              <DialogDescription>Ensures overlays sit above sticky headers.</DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>
        <Select open defaultValue="cpp">
          <SelectTrigger aria-label="Overlay Select">
            <SelectValue />
          </SelectTrigger>
          <SelectContent data-testid="select-content">
            <SelectItem value="cpp">C++20</SelectItem>
          </SelectContent>
        </Select>
        <DropdownMenu open>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost">Menu</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent data-testid="dropdown-content">
            <DropdownMenuItem>Action</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Tooltip open>
          <TooltipTrigger asChild>
            <Button variant="ghost">Hint</Button>
          </TooltipTrigger>
          <TooltipContent data-testid="tooltip-content">Tooltip body</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );

    expect(screen.getByTestId('dialog-content').className).toContain('z-50');
    expect(screen.getByTestId('select-content').className).toContain('z-50');
    expect(screen.getByTestId('dropdown-content').className).toContain('z-50');
    expect(screen.getByTestId('tooltip-content').className).toContain('z-50');
  });

  it('Button supports pill variant/shape, Badge supports difficulty tones, and ModeCard + DataRow compose cleanly', () => {
    const onBookmark = vi.fn();
    render(
      <MemoryRouter>
        <TooltipProvider>
          <div>
            <Button variant="pill">Enter Mode</Button>
            <Button variant="secondary" shape="pill">
              View Details
            </Button>
            <Badge tone="easy" mono>
              EASY
            </Badge>
            <Badge tone="medium" mono>
              MEDIUM
            </Badge>
            <Badge tone="hard" mono>
              HARD
            </Badge>
            <ModeCard
              eyebrow="01 / PRACTICE"
              status="available"
              title="Practice Dojo"
              description="Sharpen algorithms."
              infoText="Chấm bài realtime bằng sandbox."
              watermark={<svg data-testid="mode-watermark" aria-hidden="true" />}
              to="/practice"
              ctaLabel="Vào Dojo"
            />
            <ModeCard
              eyebrow="02 / EVENT"
              status="coming_soon"
              title="Solo Ranked 1vs1"
              to="/matches/1"
              ctaLabel="Xem trước"
            />
            <ul>
              <DataRow
                indexLabel="01"
                title="Two Sum"
                subtitle="Arrays · Hashing"
                to="/practice/solve/1"
                difficulty="EASY"
                bookmarked={false}
                onToggleBookmark={onBookmark}
              />
            </ul>
          </div>
        </TooltipProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole('button', { name: 'Enter Mode' }).className).toContain('rounded-full');
    expect(screen.getByRole('button', { name: 'View Details' }).className).toContain('rounded-full');
    expect(screen.getAllByText('EASY')[0].className).toContain('text-diff-easy');
    expect(screen.getByText('MEDIUM').className).toContain('text-diff-medium');
    expect(screen.getByText('HARD').className).toContain('text-diff-hard');

    const dojoLink = screen.getByRole('link', { name: /Vào Dojo/i });
    expect(dojoLink).toHaveAttribute('href', '/practice');
    const dojoCard = dojoLink.closest('article')!;
    expect(dojoCard.className).toContain('border-mode-card-border');
    expect(dojoCard.className).not.toContain('border-brand');
    expect(dojoCard.querySelector('.overflow-clip')).not.toBeNull();
    expect(screen.getByTestId('mode-watermark')).toBeInTheDocument();

    const stretchedLink = screen.getByRole('link', { name: 'Practice Dojo' });
    expect(stretchedLink.className).toContain('ca-card-link');
    expect(stretchedLink.className).toContain('after:inset-0');

    const infoBtn = screen.getByRole('button', { name: 'Thông tin Practice Dojo' });
    expect(infoBtn.closest('a')).toBeNull();
    expect(infoBtn.closest('div')?.className).toContain('backdrop-blur-md');

    const rankedLink = screen.getByRole('link', { name: /Xem trước/i });
    expect(rankedLink).toHaveAttribute('href', '/matches/1');
    expect(rankedLink.closest('article')?.className).toContain('border-mode-card-border');

    fireEvent.click(screen.getByRole('button', { name: 'Ghim Two Sum' }));
    expect(onBookmark).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: /Two Sum/i }).closest('li')?.className).toContain(
      'border-b'
    );
  });

  it('GlowingEffect renders always-visible white glow without hover, static disabled fallback, and respects prefers-reduced-motion', () => {
    const { container, rerender } = render(
      <div className="relative size-48">
        <GlowingEffect
          variant="white"
          glow={true}
          alwaysVisible={true}
          ambientOpacity={0.55}
          restingAngle={315}
          spread={40}
          proximity={64}
          inactiveZone={0.01}
          disabled={false}
        />
      </div>
    );

    const glowEl = container.querySelector('[data-glow-effect="true"]') as HTMLElement;
    expect(glowEl).toBeInTheDocument();
    expect(glowEl).toHaveAttribute('data-glow-variant', 'white');
    expect(glowEl).toHaveAttribute('data-glow-always-visible', 'true');
    expect(parseFloat(glowEl.style.getPropertyValue('--active'))).toBeCloseTo(0.55);
    expect(glowEl.style.getPropertyValue('--start')).toBe('315');

    const rimEl = container.querySelector('[data-glow-rim="true"]') as HTMLElement;
    expect(rimEl.className).not.toContain('!block');

    rerender(
      <div className="relative size-48">
        <GlowingEffect variant="white" glow={true} disabled={true} />
      </div>
    );
    const disabledGlow = container.querySelector('[data-glow-effect="true"]') as HTMLElement;
    expect(disabledGlow.className).toContain('!hidden');
    expect(container.querySelector('[data-glow-rim="true"]')?.className).toContain('!block');

    // Verify prefers-reduced-motion keeps resting angle untouched on pointermove
    const originalMatchMedia = window.matchMedia;
    const matchMediaMock = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    window.matchMedia = matchMediaMock;

    try {
      rerender(
        <div className="relative size-48">
          <GlowingEffect
            variant="white"
            glow={true}
            alwaysVisible={true}
            ambientOpacity={0.5}
            restingAngle={300}
            spread={40}
            proximity={120}
            inactiveZone={0.01}
            disabled={false}
          />
        </div>
      );
      const reducedGlow = container.querySelector('[data-glow-effect="true"]') as HTMLElement;
      expect(reducedGlow.style.getPropertyValue('--start')).toBe('300');
      fireEvent.pointerMove(document.body, { clientX: 220, clientY: 220 });
      expect(reducedGlow.style.getPropertyValue('--start')).toBe('300');
      expect(parseFloat(reducedGlow.style.getPropertyValue('--active'))).toBeCloseTo(0.5);
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it('ModeCard enables always-visible white GlowingEffect by default and omits it when glow=false', () => {
    const { rerender } = render(
      <MemoryRouter>
        <TooltipProvider>
          <ModeCard
            eyebrow="01 / PRACTICE"
            status="available"
            title="Practice Dojo"
            to="/practice"
            ctaLabel="Vào Dojo"
          />
        </TooltipProvider>
      </MemoryRouter>
    );

    const card = screen.getByRole('link', { name: 'Practice Dojo' }).closest('article')!;
    const glowEl = card.querySelector('[data-glow-effect="true"]');
    expect(glowEl).toBeInTheDocument();
    expect(glowEl).toHaveAttribute('data-glow-variant', 'white');
    expect(glowEl).toHaveAttribute('data-glow-always-visible', 'true');

    rerender(
      <MemoryRouter>
        <TooltipProvider>
          <ModeCard
            eyebrow="01 / PRACTICE"
            status="available"
            title="Practice Dojo"
            to="/practice"
            ctaLabel="Vào Dojo"
            glow={false}
          />
        </TooltipProvider>
      </MemoryRouter>
    );

      const cardWithoutGlow = screen.getByRole('link', { name: 'Practice Dojo' }).closest('article')!;
    expect(cardWithoutGlow.querySelector('[data-glow-effect="true"]')).toBeNull();
  });

  it('ModeCard locks its surface/border tokens while Card uses global hairline border-border-subtle and rounded-lg', () => {
    render(
      <MemoryRouter>
        <TooltipProvider>
          <div>
            <Card data-testid="carbon-card">
              <CardContent>Panel body</CardContent>
            </Card>
            <ModeCard
              eyebrow="01 / PRACTICE"
              status="available"
              title="Practice Dojo"
              to="/practice"
              ctaLabel="Vào Dojo"
            />
          </div>
        </TooltipProvider>
      </MemoryRouter>
    );

    const card = screen.getByTestId('carbon-card');
    expect(card.className).toContain('rounded-lg');
    expect(card.className).toContain('bg-surface');
    expect(card.className).toContain('border-border-subtle');

    const modeCard = screen.getByRole('link', { name: 'Practice Dojo' }).closest('article')!;
    expect(modeCard.className).toContain('rounded-lg');
    expect(modeCard.className).toContain('bg-mode-card');
    expect(modeCard.className).toContain('border-mode-card-border');
    expect(modeCard.className).not.toContain('bg-surface');
    expect(modeCard.className).not.toContain('border-border-subtle');
  });

  it('ModeCardArtwork renders all 4 exact inline SVGs with xMaxYMid slice and ModeCard supports tactile CTA, link dock, and click-toggle info tooltip', () => {
    const onCardNavigate = vi.fn();
    const { container } = render(
      <MemoryRouter>
        <TooltipProvider>
          <div>
            {(['dojo', 'pvp', 'room', 'contest'] as const).map((variant) => (
              <ModeCardArtwork key={variant} variant={variant} />
            ))}
            <div onClick={onCardNavigate}>
              <ModeCard
                eyebrow="01 / PRACTICE"
                status="available"
                title="Practice Dojo"
                infoText="Kho bài thuật toán kèm sandbox."
                artwork={<ModeCardArtwork variant="dojo" />}
                to="/practice"
                ctaLabel="Vào Dojo"
                ctaVariant="tactile"
              />
              <ModeCard
                eyebrow="04 / EVENT"
                status="coming_soon"
                title="Contests & Rankings"
                artwork={<ModeCardArtwork variant="contest" />}
                to="/contests"
                ctaLabel="Mở trang Kỳ thi"
                dockStyle="link"
              />
            </div>
          </div>
        </TooltipProvider>
      </MemoryRouter>
    );

    const expectedGradients = [
      ['dojo', 'ca-dojo-glow'],
      ['pvp', 'ca-pvp-glow'],
      ['room', 'ca-room-glow'],
      ['contest', 'ca-contest-glow'],
    ] as const;

    for (const [variant, gradientId] of expectedGradients) {
      const svg = container.querySelector(`svg[data-artwork-variant="${variant}"]`);
      expect(svg).toBeInTheDocument();
      expect(svg).toHaveAttribute('preserveAspectRatio', 'xMaxYMid slice');
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg?.querySelector(`#${gradientId}`)).not.toBeNull();
    }

    const dojoCta = screen.getByRole('link', { name: /Vào Dojo/i });
    expect(dojoCta.className).toContain('shadow-[0_4px_0_0_var(--ca-brand-lip)]');

    const contestDockLink = screen.getByRole('link', { name: /Mở trang Kỳ thi/i });
    expect(contestDockLink).toHaveAttribute('href', '/contests');
    expect(contestDockLink.className).not.toContain('shadow-[0_4px_0_0_var(--ca-brand-lip)]');

    const infoBtn = screen.getByRole('button', { name: 'Thông tin Practice Dojo' });
    fireEvent.click(infoBtn);
    expect(onCardNavigate).not.toHaveBeenCalled();
    expect(screen.getAllByText('Kho bài thuật toán kèm sandbox.').length).toBeGreaterThanOrEqual(1);
  });

  it('ModeCard defaults active Dojo glow to emerald and switches preview glow color strictly on hover', async () => {
    const rafSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback: FrameRequestCallback) => {
        callback(0);
        return 1;
      });

    try {
      render(
        <MemoryRouter>
          <TooltipProvider>
            <div>
              <ModeCard
                eyebrow="01 / PRACTICE"
                status="available"
                title="Practice Dojo"
                to="/practice"
                ctaLabel="Vào Dojo"
              />
              <ModeCard
                eyebrow="02 / 1VS1"
                status="coming_soon"
                title="Solo Ranked 1vs1"
                to="/matches/1"
                ctaLabel="Xem trước"
                hoverGlowColor="var(--ca-glow-pvp)"
              />
            </div>
          </TooltipProvider>
        </MemoryRouter>
      );

      const dojoGlow = screen
        .getByRole('link', { name: 'Practice Dojo' })
        .closest('article')!
        .querySelector('[data-glow-effect="true"]') as HTMLElement;
      expect(dojoGlow.style.getPropertyValue('--glow-current')).toBe('var(--ca-glow-dojo)');
      expect(parseFloat(dojoGlow.style.getPropertyValue('--active'))).toBeCloseTo(0.94);

      const pvpGlow = screen
        .getByRole('link', { name: 'Solo Ranked 1vs1' })
        .closest('article')!
        .querySelector('[data-glow-effect="true"]') as HTMLElement;
      expect(pvpGlow.style.getPropertyValue('--glow-current')).toBe('var(--ca-glow-white-spot)');
      expect(parseFloat(pvpGlow.style.getPropertyValue('--active'))).toBeCloseTo(0.36);
      expect(pvpGlow).toHaveAttribute('data-glow-hovered', 'false');

      vi.spyOn(pvpGlow, 'getBoundingClientRect').mockReturnValue({
        left: 100,
        top: 100,
        width: 240,
        height: 160,
        right: 340,
        bottom: 260,
        x: 100,
        y: 100,
        toJSON: () => ({}),
      });

      document.body.dispatchEvent(
        new MouseEvent('pointermove', { clientX: 180, clientY: 160, bubbles: true })
      );
      expect(pvpGlow).toHaveAttribute('data-glow-hovered', 'true');
      expect(pvpGlow.style.getPropertyValue('--glow-current')).toBe('var(--ca-glow-pvp)');
      expect(pvpGlow.style.getPropertyValue('--active')).toBe('1');

      document.body.dispatchEvent(
        new MouseEvent('pointermove', { clientX: 10, clientY: 10, bubbles: true })
      );
      expect(pvpGlow).toHaveAttribute('data-glow-hovered', 'false');
      expect(pvpGlow.style.getPropertyValue('--glow-current')).toBe('var(--ca-glow-white-spot)');
      expect(parseFloat(pvpGlow.style.getPropertyValue('--active'))).toBeCloseTo(0.36);
    } finally {
      rafSpy.mockRestore();
    }
  });
});
