import { useState } from 'react';
import {
  Bell,
  ChevronDown,
  Info,
  Moon,
  Play,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import { useTheme } from '@/core/theme/ThemeProvider';
import { brandLogoUrl } from '@/shared/assets';
import { PageHeader } from '@/shared/layouts';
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
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  toast,
  type MascotMood,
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
    </div>
  );
}
