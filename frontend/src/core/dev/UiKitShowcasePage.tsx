import { useEffect, useState } from 'react';
import {
  Bell,
  ChevronDown,
  Code2,
  Info,
  Moon,
  Play,
  Sparkles,
  Sun,
  Swords,
  Trash2,
} from 'lucide-react';
import { useTheme } from '@/core/theme/ThemeProvider';
import { brandLogoUrl } from '@/shared/assets';
import { MagazineLayout, PageHeader } from '@/shared/layouts';
import uiCatalog from '@/shared/ui/ui-catalog.json';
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
  DialogClose,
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
  FlipCountdownTimer,
  GlowingEffect,
  GridBeamBackdrop,
  Input,
  JudgeProgressBar,
  Label,
  LoadingState,
  MascotSlot,
  MatchmakingRadar,
  ModeCard,
  MorphSubmitButton,
  RollingNumber,
  RoomCodeInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  ShapeTrailBackdrop,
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
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  toast,
  type JudgeProgressStatus,
  type MascotMood,
  type RoomCodeStatus,
} from '@/shared/ui';

const MASCOT_MOODS: MascotMood[] = ['idle', 'waiting', 'celebrate', 'error', 'empty'];

const SAMPLE_PROBLEMS = [
  { id: 'P-101', title: 'Two Sum Arena', difficulty: 'Easy', verdict: 'AC', timeMs: '18 ms' },
  { id: 'P-204', title: 'Shortest Path Duel', difficulty: 'Medium', verdict: 'TLE', timeMs: '1000 ms' },
  { id: 'P-309', title: 'Segment Tree Blitz', difficulty: 'Hard', verdict: 'WA', timeMs: '44 ms' },
] as const;

const SCROLLABLE_RULES = Array.from({ length: 14 }, (_, index) => ({
  id: index + 1,
  title: `Quy tắc chấm bài #${index + 1}`,
  detail:
    'Sandbox go-judge thực thi mã nguồn trong container cô lập, áp dụng giới hạn thời gian và bộ nhớ theo đề bài.',
}));

/**
 * Dev-only showcase of all CodeArena UI primitives, MascotSlot moods, DoD states,
 * theme switching, and Dialog dark thin scrollbar styling.
 */
export default function UiKitShowcasePage() {
  const { theme, toggleTheme } = useTheme();
  const [language, setLanguage] = useState('cpp');
  const [activeTab, setActiveTab] = useState('statement');
  const [dialogOpen, setDialogOpen] = useState(false);

  const [demoElo, setDemoElo] = useState(1420);
  const [demoDelta, setDemoDelta] = useState(16);
  const [roomCode, setRoomCode] = useState('');
  const [roomStatus, setRoomStatus] = useState<RoomCodeStatus>('idle');
  const [judgeStage, setJudgeStage] = useState<0 | 1 | 2 | 3>(1);
  const [timerSeconds, setTimerSeconds] = useState(15);
  const [timerRunning, setTimerRunning] = useState(false);
  const [radarScanning, setRadarScanning] = useState(true);
  const [matchedId, setMatchedId] = useState<string | null>(null);
  const [shapeTrailInteractive, setShapeTrailInteractive] = useState(true);

  useEffect(() => {
    if (!timerRunning || timerSeconds <= 0) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerSeconds]);

  const judgeConfigs: ReadonlyArray<{
    status: JudgeProgressStatus;
    verdict?: string;
    passed: number;
    total: number;
  }> = [
    { status: 'QUEUED', passed: 0, total: 10 },
    { status: 'RUNNING', passed: 4, total: 10 },
    { status: 'COMPLETED', verdict: 'ACCEPTED', passed: 10, total: 10 },
    { status: 'COMPLETED', verdict: 'WRONG_ANSWER', passed: 6, total: 10 },
  ];
  const currentJudge = judgeConfigs[judgeStage];

  const handleRoomComplete = (code: string) => {
    setRoomStatus('checking');
    window.setTimeout(() => {
      setRoomStatus(code === 'CODE99' ? 'valid' : 'error');
    }, 500);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="CodeArena UI Kit"
        description="Dev-only catalog showcase: 14 shared primitives, 5 MascotSlot moods, DoD states, and token geometry."
        breadcrumbs={[
          { label: 'Arena', to: '/' },
          { label: 'UI Kit' },
        ]}
        actions={
          <>
            <Button type="button" variant="outline" size="sm" onClick={toggleTheme}>
              {theme === 'dark' ? (
                <Sun aria-hidden="true" />
              ) : (
                <Moon aria-hidden="true" />
              )}
              <span>{theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}</span>
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => toast.success('UI Kit notification synced to active theme')}
            >
              <Bell aria-hidden="true" />
              <span>Trigger Toast</span>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Button & Badge Variants</CardTitle>
            <CardDescription>
              Tactile 3D CTA, standard button hierarchy, loading spinner, and semantic badges.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="tactile">
                <Play aria-hidden="true" />
                Tactile Primary
              </Button>
              <Button type="button" variant="primary">
                Primary
              </Button>
              <Button type="button" variant="secondary">
                Secondary
              </Button>
              <Button type="button" variant="outline">
                Outline
              </Button>
              <Button type="button" variant="ghost">
                Ghost
              </Button>
              <Button type="button" variant="danger">
                Danger
              </Button>
              <Button type="button" variant="primary" isLoading>
                Submitting
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neutral">Neutral</Badge>
              <Badge tone="brand">Brand</Badge>
              <Badge tone="success">AC</Badge>
              <Badge tone="warning">TLE</Badge>
              <Badge tone="danger">WA</Badge>
              <Badge tone="info" mono>
                ELO 1840
              </Badge>
              <Badge tone="purple">Grandmaster</Badge>
            </div>
          </CardContent>
          <CardFooter className="text-xs text-ink-muted">
            Sharp radii: --ca-radius-sm / md / lg
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Form Controls & Select</CardTitle>
            <CardDescription>
              Accessible Label, Input, Textarea, validation error alerts, and Radix Select.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ui-kit-room">Room Code</Label>
                <Input id="ui-kit-room" defaultValue="ARENA9" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ui-kit-lang">Language</Label>
                <Select value={language} onValueChange={setLanguage}>
                  <SelectTrigger id="ui-kit-lang" aria-label="Compiler language">
                    <SelectValue placeholder="Choose language" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cpp">C++ 20 (g++)</SelectItem>
                    <SelectItem value="java">Java 21</SelectItem>
                    <SelectItem value="python">Python 3.12</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ui-kit-notes">Submission Note (Error example)</Label>
              <Textarea
                id="ui-kit-notes"
                rows={2}
                defaultValue="Sample input mismatch"
                error="Test case #2 expects newline-delimited output."
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Tabs, Tooltip, DropdownMenu & Dialog</CardTitle>
            <CardDescription>
              Interactive Radix overlays with focus trap and custom thin dark scrollbar.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList>
                <TabsTrigger value="statement">Statement</TabsTrigger>
                <TabsTrigger value="submissions">Submissions</TabsTrigger>
                <TabsTrigger value="editorial">Editorial</TabsTrigger>
              </TabsList>
              <TabsContent value="statement" className="rounded-md border border-border-subtle bg-subtle p-3 text-sm text-ink-secondary">
                Given an array of integers nums and an integer target, return indices of the two numbers.
              </TabsContent>
              <TabsContent value="submissions" className="rounded-md border border-border-subtle bg-subtle p-3 text-sm text-ink-secondary">
                Latest submission: AC in 18 ms using C++ 20.
              </TabsContent>
              <TabsContent value="editorial" className="rounded-md border border-border-subtle bg-subtle p-3 text-sm text-ink-secondary">
                Use a hash map for O(n) single-pass lookup.
              </TabsContent>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2">
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button type="button" variant="outline">
                    Open Scrollable Dialog
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Arena Judge & Scrollbar Preview</DialogTitle>
                    <DialogDescription>
                      Demonstrates focus trapping, Escape close, and thin dark scrollbar on overflow.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="flex flex-col gap-2 text-sm text-ink-secondary">
                    {SCROLLABLE_RULES.map((rule) => (
                      <div
                        key={rule.id}
                        className="rounded-md border border-border-subtle bg-subtle p-3"
                      >
                        <p className="font-medium text-ink-primary">{rule.title}</p>
                        <p className="mt-1 text-xs text-ink-muted">{rule.detail}</p>
                      </div>
                    ))}
                  </div>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button type="button" variant="secondary">
                        Close
                      </Button>
                    </DialogClose>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="secondary">
                    Actions
                    <ChevronDown aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuItem onSelect={() => toast.info('Template reset to default')}>
                    <Sparkles aria-hidden="true" />
                    Reset Code Template
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    tone="danger"
                    onSelect={() => toast.error('Forfeit action cancelled in preview')}
                  >
                    <Trash2 aria-hidden="true" />
                    Forfeit Match
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button type="button" variant="ghost" size="icon" aria-label="Sandbox tooltip info">
                    <Info aria-hidden="true" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Docker go-judge sandbox telemetry</TooltipContent>
              </Tooltip>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>MascotSlot (All 5 Moods)</CardTitle>
            <CardDescription>
              Token-styled SVG mascot slots ready for @/shared/assets overrides.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {MASCOT_MOODS.map((mood) => (
                <div
                  key={mood}
                  className="flex flex-col items-center gap-2 rounded-md border border-border-subtle bg-subtle p-3"
                >
                  <MascotSlot mood={mood} size="md" />
                  <span className="font-mono text-xs text-ink-secondary">{mood}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Registered UI Assets (@/shared/assets)</CardTitle>
              <CardDescription>
                Cơ sở dữ liệu UI assets trong ui-catalog.json — thả file mới vào shared/assets/ và intake để hiển thị tại đây.
              </CardDescription>
            </div>
            <Badge tone="brand" mono>
              {uiCatalog.assets.registeredAssets.length} registered
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex items-center gap-4 rounded-md border border-border-subtle bg-subtle p-4">
            <img
              src={brandLogoUrl}
              alt="CodeArena brand logo"
              className="size-12 shrink-0 rounded-md border border-border-muted bg-app p-1"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-ink-primary">brand-logo</span>
                <Badge tone="success" mono>brand</Badge>
              </div>
              <p className="mt-1 truncate font-mono text-xs text-ink-muted">
                @/shared/assets/brand-logo.svg
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-center gap-1.5 rounded-md border border-border-subtle bg-subtle p-4 text-xs text-ink-secondary">
            <span className="font-semibold text-ink-primary">Quy ước đặt tên drop-in</span>
            <span className="font-mono text-ink-muted">mascot-&lt;mood&gt;.svg|lottie|riv</span>
            <span className="font-mono text-ink-muted">rank-&lt;tier&gt;.svg · contest-&lt;slug&gt;.webp</span>
          </div>
        </CardContent>
      </Card>

      <section aria-label="Arena interactive blocks" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-ink-primary">
              Arena Interactive Blocks (Lucian MIT + Markdown Blueprints)
            </h2>
            <p className="text-xs text-ink-muted">
              8 khối tương tác đã chuyển sang React + --ca-* tokens (Zero External Network).
            </p>
          </div>
          <Badge tone="brand" mono>
            8 blocks ready
          </Badge>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>ModeCard &amp; GlowingEffect (Aceternity Adapted)</CardTitle>
            <CardDescription>
              So sánh viền glow trắng luôn hiển thị không cần hover trên ModeCard và bản đa sắc Aceternity gốc.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <ModeCard
                eyebrow="01 / PRACTICE"
                status="available"
                title="Practice Dojo"
                to="/practice"
                ctaLabel="Vào Dojo"
                infoText="Viền glow trắng luôn sáng nhẹ, nổi bật hơn khi rê chuột."
                icon={<Code2 className="size-3.5" aria-hidden="true" />}
                watermark={<Code2 className="size-24" strokeWidth={1.25} aria-hidden="true" />}
              />
              <ModeCard
                eyebrow="02 / 1VS1"
                status="coming_soon"
                title="Solo Ranked 1vs1"
                to="/matches/1"
                ctaLabel="Xem trước"
                infoText="Giữ viền glow trắng dịu để từng card tách bạch độc lập."
                icon={<Swords className="size-3.5" aria-hidden="true" />}
                watermark={<Swords className="size-24" strokeWidth={1.25} aria-hidden="true" />}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="relative rounded-lg border border-border-subtle bg-surface p-4 shadow-[var(--ca-shadow-card)]">
                <GlowingEffect
                  variant="white"
                  glow={true}
                  alwaysVisible={true}
                  ambientOpacity={0.55}
                  restingAngle={315}
                  spread={40}
                  proximity={64}
                  inactiveZone={0.01}
                  borderWidth={1.5}
                  insetBorder={true}
                  disabled={false}
                />
                <div className="relative flex flex-col gap-1">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                    variant=&quot;white&quot; · alwaysVisible
                  </span>
                  <p className="text-sm font-semibold text-ink-primary">
                    Subtle White Border Glow
                  </p>
                  <p className="text-xs text-ink-muted">
                    Dùng token --ca-glow-white-* tự thích ứng Dark/Light và tôn trọng prefers-reduced-motion.
                  </p>
                </div>
              </div>

              <div className="relative rounded-lg border border-border-subtle bg-surface p-4 shadow-[var(--ca-shadow-card)]">
                <GlowingEffect
                  variant="default"
                  glow={true}
                  spread={40}
                  proximity={64}
                  inactiveZone={0.01}
                  borderWidth={1.5}
                  insetBorder={true}
                  disabled={false}
                />
                <div className="relative flex flex-col gap-1">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                    variant=&quot;default&quot; · hover proximity
                  </span>
                  <p className="text-sm font-semibold text-ink-primary">
                    Aceternity Multi-Color Glow
                  </p>
                  <p className="text-xs text-ink-muted">
                    Rê chuột lại gần để kích hoạt dải conic đa sắc gốc của Aceternity UI.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <ShapeTrailBackdrop
          interactive={shapeTrailInteractive}
          className="min-h-[220px] p-6"
        >
          <div className="flex min-h-[172px] flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-prose space-y-2">
              <Badge tone="info" mono>
                SHAPE-TRAIL.MD BLUEPRINT
              </Badge>
              <h3 className="text-lg font-bold text-ink-primary">
                ShapeTrailBackdrop — Geometric Hero Canvas
              </h3>
              <p className="text-sm text-ink-secondary">
                Di chuột để vẽ 10 hình đa giác morph 48 đỉnh theo bảng màu CodeArena; click để tạo sóng lan tỏa. Chỉ dùng cho Landing/Auth.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0"
              onClick={() => setShapeTrailInteractive((v) => !v)}
            >
              {shapeTrailInteractive ? 'Pause Canvas' : 'Enable Canvas'}
            </Button>
          </div>
        </ShapeTrailBackdrop>

        <GridBeamBackdrop className="p-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex flex-col gap-1.5">
              <Badge tone="brand" mono>
                #226 GRID BEAM + #098 ODOMETER
              </Badge>
              <h3 className="text-lg font-bold text-ink-primary">
                Competitive ELO Rating Live Meter
              </h3>
              <RollingNumber
                value={demoElo}
                delta={demoDelta}
                deltaLabel="vs last match"
                size="lg"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="tactile"
                size="sm"
                onClick={() => {
                  setDemoElo((v) => v + 16);
                  setDemoDelta(16);
                }}
              >
                Win (+16 ELO)
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setDemoElo((v) => Math.max(400, v - 14));
                  setDemoDelta(-14);
                }}
              >
                Loss (-14 ELO)
              </Button>
            </div>
          </div>
        </GridBeamBackdrop>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>RoomCodeInput (#026)</CardTitle>
              <CardDescription>
                Nhập <span className="font-mono text-ink-primary">CODE99</span> để hợp lệ; mã khác sẽ lắc báo lỗi.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <RoomCodeInput
                value={roomCode}
                onChange={(val) => {
                  setRoomCode(val);
                  if (roomStatus !== 'idle') setRoomStatus('idle');
                }}
                onComplete={handleRoomComplete}
                status={roomStatus}
                message={
                  roomStatus === 'valid'
                    ? 'Room verified — ready to join'
                    : roomStatus === 'error'
                      ? 'Room code does not match (try CODE99)'
                      : roomStatus === 'checking'
                        ? 'Checking room code...'
                        : 'Paste or type 6 alphanumeric characters'
                }
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>FlipCountdownTimer (#100)</CardTitle>
              <CardDescription>
                Đếm ngược lật số; tự chuyển cam ≤60s và đỏ ≤10s.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <FlipCountdownTimer
                remainingSeconds={timerSeconds}
                totalSeconds={60}
                running={timerRunning}
                showProgress
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setTimerRunning((v) => !v)}
                >
                  {timerRunning ? 'Pause' : 'Start'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setTimerSeconds((v) => Math.max(0, v - 5))}
                >
                  -5s
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSeconds(15);
                  }}
                >
                  Reset 15s
                </Button>
              </div>
            </CardContent>
          </Card>

          <JudgeProgressBar
            status={currentJudge.status}
            verdict={currentJudge.verdict}
            passed={currentJudge.passed}
            total={currentJudge.total}
            subtitle="CPP17 · Two Sum (#083)"
            steps={[
              { id: 's1', label: 'Compile binary in go-judge', time: '00:01', state: 'done' },
              {
                id: 's2',
                label: 'Run hidden test batch',
                time: '00:02',
                state:
                  currentJudge.status === 'QUEUED'
                    ? 'running'
                    : currentJudge.verdict === 'WRONG_ANSWER'
                      ? 'error'
                      : 'done',
              },
            ]}
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setJudgeStage((s) => ((s + 1) % 4) as 0 | 1 | 2 | 3)}
              >
                Cycle State
              </Button>
            }
          />

          <MatchmakingRadar
            scanning={radarScanning}
            eloRating={demoElo}
            tolerance={100}
            elapsedSeconds={24}
            candidates={[
              {
                id: 'c1',
                label: 'coder_b',
                elo: 1435,
                angleDeg: 45,
                distanceRatio: 0.58,
                state: matchedId === 'c1' ? 'matched' : 'detected',
              },
              {
                id: 'c2',
                label: 'pro_coder',
                elo: 1510,
                angleDeg: 215,
                distanceRatio: 0.72,
                state: matchedId === 'c2' ? 'connecting' : 'detected',
              },
            ]}
            onCandidateSelect={(id) => setMatchedId((prev) => (prev === id ? null : id))}
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setRadarScanning((v) => !v)}
              >
                {radarScanning ? 'Stop Scan' : 'Start Scan'}
              </Button>
            }
          />
        </div>
      </section>

      <section aria-label="Data table preview" className="flex flex-col gap-2">
        <h2 className="text-base font-semibold text-ink-primary">Table Primitive</h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Problem</TableHead>
              <TableHead>Difficulty</TableHead>
              <TableHead>Verdict</TableHead>
              <TableHead className="text-right">Runtime</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {SAMPLE_PROBLEMS.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="font-mono text-xs text-ink-muted">{row.id}</TableCell>
                <TableCell className="font-medium">{row.title}</TableCell>
                <TableCell>
                  <Badge
                    tone={
                      row.difficulty === 'Easy'
                        ? 'success'
                        : row.difficulty === 'Medium'
                          ? 'warning'
                          : 'danger'
                    }
                  >
                    {row.difficulty}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Badge
                    mono
                    tone={
                      row.verdict === 'AC'
                        ? 'success'
                        : row.verdict === 'TLE'
                          ? 'warning'
                          : 'danger'
                    }
                  >
                    {row.verdict}
                  </Badge>
                </TableCell>
                <TableCell className="text-right font-mono text-xs ca-tabular">
                  {row.timeMs}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <section aria-label="Morphing submit button showcase" className="flex flex-wrap items-center gap-4">
        <MorphSubmitButton
          type="button"
          state="idle"
          idleLabel="Nộp bài"
          onClick={() => toast.info('MorphSubmitButton ready')}
        />
        <MorphSubmitButton
          type="button"
          state="loading"
          idleLabel="Nộp bài"
          loadingLabel="Đang nộp..."
        />
        <MorphSubmitButton
          type="button"
          state="success"
          idleLabel="Nộp bài"
          successLabel="Đã nộp"
        />
      </section>

      <section aria-label="DoD required states" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>LoadingState</CardTitle>
            <CardDescription>Spinner & skeleton variants</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <LoadingState label="Đang đồng bộ dữ liệu..." />
            <LoadingState variant="skeleton" rows={3} label="Loading skeleton rows" />
          </CardContent>
        </Card>

        <EmptyState
          title="Chưa có submission nào"
          description="Hãy chọn một bài tập và nộp lời giải đầu tiên qua go-judge."
          action={
            <Button type="button" variant="secondary" size="sm">
              Khám phá đề bài
            </Button>
          }
        />

        <ErrorState
          title="Không thể tải dữ liệu"
          message="Kết nối tới máy chủ tạm gián đoạn. Vui lòng thử lại."
          onRetry={() => toast.info('Retrying request...')}
        />
      </section>

      <section aria-label="Full-width MagazineLayout showcase" className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink-primary">MagazineLayout (Full-Width Bento)</h2>
        <MagazineLayout
          navSlot={<span className="text-xs font-medium text-ink-secondary">NAV Rail</span>}
          leftRail={<span className="text-xs text-ink-muted">LEFT Rail</span>}
          featuredSlot={<span className="text-sm font-semibold text-ink-primary">MAIN Featured (3fr)</span>}
          gridSlot={<span className="text-xs text-ink-secondary">MAIN 2×2 Grid (2fr)</span>}
          rightRail={<span className="text-xs text-ink-muted">RIGHT Rail</span>}
          footerSlot={<span>FOOTER Bar</span>}
        />
      </section>
    </div>
  );
}
