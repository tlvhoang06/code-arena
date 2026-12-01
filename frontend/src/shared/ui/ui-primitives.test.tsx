import { fireEvent, render, screen } from '@testing-library/react';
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
  Input,
  Label,
  LoadingState,
  MascotSlot,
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
      expect(slot.tagName.toLowerCase()).toBe('svg');
    }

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
              <Table>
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
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('tourist')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Language' })).toHaveTextContent('C++20');
    expect(screen.getByRole('button', { name: 'Actions' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rating Info' })).toBeInTheDocument();
  });
});
