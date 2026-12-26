import { useEffect, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Moon,
  RotateCcw,
  Send,
  Sun,
  Trophy,
  WifiOff,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/core/auth';
import { useTheme } from '@/core/theme/ThemeProvider';
import type { SubmissionLanguage } from '@/core/types/api';
import { getLanguageConfig, SUBMISSION_LANGUAGES } from '@/features/practice/languageTemplates';
import {
  MAX_SOURCE_BYTES,
  MonacoCodeEditor,
  validateSourceCode,
} from '@/features/practice/MonacoCodeEditor';
import { getVerdictTone } from '@/features/practice/SubmissionSourceDialog';
import { ResizableSplitLayout, WorkspaceShell } from '@/shared/layouts';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  FlipCountdownTimer,
  JudgeProgressBar,
  LoadingState,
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
  toast,
} from '@/shared/ui';
import { MatchFoundDialog } from './MatchFoundDialog';
import { MatchOpponentStrip } from './MatchOpponentStrip';
import type { MatchRealtimeApi } from './matchRealtimeApi';
import { MatchResultModal } from './MatchResultModal';
import { useRealtimeMatch } from './useRealtimeMatch';

function formatCountdownMs(ms: number): string {
  const safeSec = Math.max(0, Math.ceil(ms / 1000));
  const mm = String(Math.floor(safeSec / 60)).padStart(2, '0');
  const ss = String(safeSec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function BannerRow({
  tone = 'warning',
  icon,
  children,
}: {
  tone?: 'warning' | 'danger' | 'brand';
  icon: ReactNode;
  children: ReactNode;
}) {
  const classes =
    tone === 'danger'
      ? 'border-danger/30 bg-danger-soft text-ink-primary'
      : tone === 'brand'
        ? 'border-brand/30 bg-brand-soft text-ink-primary'
        : 'border-warning/30 bg-warning/10 text-ink-primary';

  return (
    <div
      role="status"
      className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs ${classes}`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={
            tone === 'danger'
              ? 'text-danger'
              : tone === 'brand'
                ? 'text-brand'
                : 'text-warning'
          }
        >
          {icon}
        </span>
        {children}
      </div>
    </div>
  );
}

export interface MatchWorkspacePageProps {
  apiOverride?: MatchRealtimeApi;
}

/**
 * Full-viewport 1vs1 Ranked / Private Room Realtime Coding Workspace (`/matches/:matchId`).
 * Keeps 0% Mascot during active coding; MascotSlot appears strictly post-match inside `MatchResultModal`.
 */
export function MatchWorkspacePage({ apiOverride }: MatchWorkspacePageProps = {}) {
  const { matchId: rawId } = useParams<{ matchId: string }>();
  const navigate = useNavigate();
  const { user, isDevMockSession, refreshUser } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const parsedMatchId = Number(rawId);
  const validMatchId = Number.isSafeInteger(parsedMatchId) && parsedMatchId > 0;

  const state = useRealtimeMatch({
    matchId: validMatchId ? parsedMatchId : 0,
    validMatchId,
    user,
    isDevMockSession,
    onRefreshUser: refreshUser,
    apiOverride,
  });

  const [leftTab, setLeftTab] = useState<'statement' | 'submissions'>('statement');
  const [consoleTab, setConsoleTab] = useState<'verdict' | 'sample'>('sample');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resultDismissed, setResultDismissed] = useState(false);

  const match = state.match;
  const isFinished = match?.status === 'FINISHED' || match?.status === 'CANCELLED';
  const isInProgress = match?.status === 'IN_PROGRESS';

  useEffect(() => {
    if (state.judgeState) {
      setConsoleTab('verdict');
    }
  }, [state.judgeState?.submissionId]);

  const handleCopySample = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success('Đã sao chép mẫu input.');
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1400);
    } catch {
      toast.error('Không thể sao chép vào clipboard.');
    }
  };

  const handleSubmit = () => {
    const validation = validateSourceCode(state.code);
    if (!validation.valid) {
      toast.error(validation.error ?? 'Mã nguồn không hợp lệ.');
      return;
    }
    void state.submitCode();
  };

  const renderHeaderLeft = () => (
    <div className="flex min-w-0 items-center gap-2">
      {isInProgress ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setExitConfirmOpen(true)}
        >
          <ArrowLeft aria-hidden="true" />
          Thoát
        </Button>
      ) : (
        <Button asChild variant="ghost" size="sm">
          <Link to="/">
            <ArrowLeft aria-hidden="true" />
            Arena
          </Link>
        </Button>
      )}
      <Badge tone="brand" mono>
        {match?.mode === 'PRIVATE_ROOM' ? 'PRIVATE 1VS1' : '1VS1 RANKED'}
      </Badge>
      {state.isMock ? (
        <Badge tone="neutral" className="hidden sm:inline-flex">
          Chế độ mẫu
        </Badge>
      ) : null}
      <span className="hidden truncate text-sm font-semibold text-ink-primary lg:inline">
        {state.problem?.title ?? `Phòng đấu #${rawId ?? ''}`}
      </span>
    </div>
  );

  const renderThemeToggle = () => (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={theme === 'dark' ? 'Chuyển giao diện sáng' : 'Chuyển giao diện tối'}
      onClick={toggleTheme}
    >
      {theme === 'dark' ? (
        <Sun className="size-4" aria-hidden="true" />
      ) : (
        <Moon className="size-4" aria-hidden="true" />
      )}
    </Button>
  );

  if (!validMatchId || state.phase === 'invalid') {
    return (
      <WorkspaceShell leftSlot={renderHeaderLeft()} rightSlot={renderThemeToggle()}>
        <div className="p-6">
          <EmptyState
            title="Mã trận đấu không hợp lệ"
            description="Đường dẫn phòng đấu không đúng định dạng."
            action={
              <Button asChild variant="outline" size="sm">
                <Link to="/">Về Arena</Link>
              </Button>
            }
          />
        </div>
      </WorkspaceShell>
    );
  }

  if (state.phase === 'loading' || !user) {
    return (
      <WorkspaceShell leftSlot={renderHeaderLeft()} rightSlot={renderThemeToggle()}>
        <div className="p-6">
          <LoadingState variant="skeleton" rows={6} label="Đang tải phòng đấu 1vs1..." />
        </div>
      </WorkspaceShell>
    );
  }

  if (state.phase === 'error') {
    return (
      <WorkspaceShell leftSlot={renderHeaderLeft()} rightSlot={renderThemeToggle()}>
        <div className="p-6">
          {state.errorStatus === 403 ? (
            <ErrorState
              title="Bạn không tham gia trận đấu này"
              message="Chỉ hai đấu thủ trong trận mới có quyền truy cập phòng đấu."
              action={
                <Button asChild variant="outline" size="sm">
                  <Link to="/">Về Arena</Link>
                </Button>
              }
            />
          ) : state.errorStatus === 404 ? (
            <ErrorState
              title="Không tìm thấy trận đấu"
              message="Trận đấu không tồn tại hoặc đã bị xóa."
              action={
                <Button asChild variant="outline" size="sm">
                  <Link to="/">Về Arena</Link>
                </Button>
              }
            />
          ) : (
            <ErrorState
              title="Không thể tải phòng đấu"
              message={state.errorMessage ?? 'Đã xảy ra lỗi khi kết nối tới máy chủ.'}
              onRetry={state.reload}
            />
          )}
        </div>
      </WorkspaceShell>
    );
  }

  if (!match) {
    return (
      <WorkspaceShell leftSlot={renderHeaderLeft()} rightSlot={renderThemeToggle()}>
        <div className="p-6">
          <LoadingState variant="skeleton" rows={6} label="Đang tải phòng đấu 1vs1..." />
        </div>
      </WorkspaceShell>
    );
  }

  if (state.phase === 'wrong-mode') {
    return (
      <WorkspaceShell leftSlot={renderHeaderLeft()} rightSlot={renderThemeToggle()}>
        <div className="p-6">
          <EmptyState
            title="Đây là trận Turn-based"
            description="Trận đấu này sử dụng chế độ đấu theo lượt."
            action={
              <Button asChild variant="primary" size="sm">
                <Link to={`/matches/${match.id}/turn-based`}>Mở phòng Turn-based</Link>
              </Button>
            }
          />
        </div>
      </WorkspaceShell>
    );
  }

  const isPlayerA = match.playerA.id === user.id;
  const selfPlayer = isPlayerA ? match.playerA : match.playerB;
  const opponentPlayer = isPlayerA ? match.playerB : match.playerA;

  const startedMs = match.startedAt ? Date.parse(match.startedAt) : NaN;
  const serverEndMs = Number.isFinite(startedMs)
    ? startedMs + match.durationSeconds * 1000
    : NaN;
  const remainingSeconds = Number.isFinite(serverEndMs)
    ? Math.max(0, Math.ceil((serverEndMs - state.now) / 1000))
    : match.durationSeconds;

  const sourceBytes = new TextEncoder().encode(state.code).length;
  const tooLarge = sourceBytes > MAX_SOURCE_BYTES;

  const banners: ReactNode[] = [];
  if (state.syncLost) {
    banners.push(
      <BannerRow key="sync" tone="warning" icon={<WifiOff className="size-3.5" aria-hidden="true" />}>
        <span>
          Mất kết nối tới máy chủ — đang tự đồng bộ lại. Đồng hồ có thể lệch cho tới khi kết nối ổn định.
        </span>
      </BannerRow>
    );
  }
  if (
    isInProgress &&
    state.selfTabWarningDeadlineMs !== null &&
    state.selfTabWarningDeadlineMs > state.now
  ) {
    banners.push(
      <BannerRow
        key="self-tab"
        tone="danger"
        icon={<AlertTriangle className="size-3.5" aria-hidden="true" />}
      >
        <span>
          Bạn vừa rời khỏi tab thi đấu. Vui lòng giữ tab mở để tránh bị xử thua sau 30 giây.
        </span>
      </BannerRow>
    );
  }
  if (isInProgress && state.opponentAlert && state.opponentAlert.deadlineMs > state.now) {
    banners.push(
      <BannerRow
        key="opp-alert"
        tone="danger"
        icon={
          state.opponentAlert.kind === 'DISCONNECTED' ? (
            <WifiOff className="size-3.5" aria-hidden="true" />
          ) : (
            <AlertTriangle className="size-3.5" aria-hidden="true" />
          )
        }
      >
        <span>
          {state.opponentAlert.kind === 'DISCONNECTED'
            ? `${opponentPlayer.displayName} đã mất kết nối.`
            : `${opponentPlayer.displayName} đã rời khỏi tab thi đấu.`}{' '}
          Tự động xử thua sau{' '}
          <strong className="font-mono ca-tabular whitespace-nowrap">
            {formatCountdownMs(state.opponentAlert.deadlineMs - state.now)}
          </strong>
          .
        </span>
      </BannerRow>
    );
  }
  if (isFinished && resultDismissed) {
    banners.push(
      <BannerRow key="result" tone="brand" icon={<Trophy className="size-3.5" aria-hidden="true" />}>
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-medium">Trận đấu đã kết thúc.</span>
          <Button type="button" variant="outline" size="sm" onClick={() => setResultDismissed(false)}>
            Xem kết quả ELO
          </Button>
        </div>
      </BannerRow>
    );
  }

  const samples =
    state.problem?.sampleTestCases && state.problem.sampleTestCases.length > 0
      ? state.problem.sampleTestCases
      : state.problem?.sampleInput || state.problem?.sampleOutput
        ? [
            {
              id: 0,
              orderIndex: 1,
              inputData: state.problem.sampleInput ?? '',
              expectedOutput: state.problem.sampleOutput ?? '',
              isSample: true,
              points: 0,
            },
          ]
        : [];

  return (
    <WorkspaceShell
      leftSlot={renderHeaderLeft()}
      centerSlot={
        <FlipCountdownTimer
          remainingSeconds={isFinished ? 0 : remainingSeconds}
          totalSeconds={match.durationSeconds}
          urgentThresholdSeconds={180}
          criticalThresholdSeconds={60}
          label="Thời gian trận đấu"
          size="sm"
          running={isInProgress}
        />
      }
      rightSlot={
        <div className="flex items-center gap-2">
          <Select
            value={state.language}
            onValueChange={(value) => state.setLanguage(value as SubmissionLanguage)}
          >
            <SelectTrigger className="h-8 w-32 sm:w-36" aria-label="Ngôn ngữ lập trình">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SUBMISSION_LANGUAGES.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="primary"
            size="sm"
            isLoading={state.submitting}
            disabled={!isInProgress || match.problemId === null || tooLarge}
            onClick={handleSubmit}
          >
            <Send className="size-3.5" aria-hidden="true" />
            Nộp bài
          </Button>

          {renderThemeToggle()}
        </div>
      }
      bannerSlot={banners.length > 0 ? <>{banners}</> : undefined}
    >
      <ResizableSplitLayout
        orientation="horizontal"
        defaultPrimarySize={44}
        minPrimarySize={28}
        primary={
          <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-4">
            <MatchOpponentStrip
              me={{
                displayName: selfPlayer.displayName || user.displayName,
                eloRating: selfPlayer.eloRating,
                submissionCount: state.submissions.length,
              }}
              opponent={{
                displayName: opponentPlayer.displayName || `Đấu thủ #${opponentPlayer.id}`,
                eloRating: opponentPlayer.eloRating,
                submissionCount: state.opponentSubmissionCount,
              }}
              opponentAlert={state.opponentAlert}
              matchFinished={isFinished}
            />

            <Tabs
              value={leftTab}
              onValueChange={(val) => setLeftTab(val as 'statement' | 'submissions')}
              className="flex min-h-0 flex-1 flex-col gap-3"
            >
              <TabsList className="w-fit">
                <TabsTrigger value="statement">Đề bài</TabsTrigger>
                <TabsTrigger value="submissions">
                  Lịch sử nộp ({state.submissions.length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="statement" className="flex flex-col gap-4 text-sm">
                {state.problemLoading ? (
                  <LoadingState variant="skeleton" rows={5} label="Đang tải đề bài..." />
                ) : state.problem ? (
                  <>
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-lg font-semibold tracking-tight text-ink-primary">
                          {state.problem.title}
                        </h1>
                        <Badge
                          tone={
                            state.problem.difficulty === 'EASY'
                              ? 'easy'
                              : state.problem.difficulty === 'MEDIUM'
                                ? 'medium'
                                : 'hard'
                          }
                        >
                          {state.problem.difficulty}
                        </Badge>
                      </div>
                      <p className="font-mono text-xs ca-tabular text-ink-muted">
                        Time Limit: {state.problem.timeLimitMs} ms · Memory Limit:{' '}
                        {state.problem.memoryLimitMb} MB
                      </p>
                    </div>

                    <div className="max-w-prose whitespace-pre-wrap leading-relaxed text-ink-secondary">
                      {state.problem.description}
                    </div>

                    {state.problem.inputFormat ? (
                      <section className="flex flex-col gap-1.5">
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                          Định dạng đầu vào
                        </h2>
                        <p className="whitespace-pre-wrap leading-relaxed text-ink-secondary">
                          {state.problem.inputFormat}
                        </p>
                      </section>
                    ) : null}

                    {state.problem.outputFormat ? (
                      <section className="flex flex-col gap-1.5">
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                          Định dạng đầu ra
                        </h2>
                        <p className="whitespace-pre-wrap leading-relaxed text-ink-secondary">
                          {state.problem.outputFormat}
                        </p>
                      </section>
                    ) : null}

                    {state.problem.constraintsText ? (
                      <section className="flex flex-col gap-1.5">
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                          Ràng buộc
                        </h2>
                        <pre className="rounded-md border border-border-subtle bg-subtle/60 p-3 font-mono text-xs text-ink-primary">
                          {state.problem.constraintsText}
                        </pre>
                      </section>
                    ) : null}
                  </>
                ) : (
                  <EmptyState
                    mascot={null}
                    title="Chưa có đề bài"
                    description="Đề bài sẽ hiển thị ngay khi cả hai đấu thủ sẵn sàng."
                  />
                )}
              </TabsContent>

              <TabsContent value="submissions" className="min-h-0 flex-1 overflow-auto">
                {state.submissions.length > 0 ? (
                  <Table caption="Lịch sử nộp bài của bạn trong trận đấu">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Thời gian</TableHead>
                        <TableHead>Ngôn ngữ</TableHead>
                        <TableHead>Kết quả</TableHead>
                        <TableHead className="text-right">Thời gian chạy</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {state.submissions.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="font-mono text-xs ca-tabular whitespace-nowrap text-ink-muted">
                            {formatTime(item.submittedAt)}
                          </TableCell>
                          <TableCell className="text-xs text-ink-secondary">
                            {getLanguageConfig(item.language).label}
                          </TableCell>
                          <TableCell>
                            <Badge
                              tone={
                                item.verdict
                                  ? getVerdictTone(item.verdict)
                                  : item.status === 'RUNNING'
                                    ? 'info'
                                    : item.status === 'QUEUED'
                                      ? 'warning'
                                      : 'neutral'
                              }
                            >
                              {item.verdict ?? item.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs ca-tabular whitespace-nowrap text-ink-secondary">
                            {item.executionTimeMs !== null ? `${item.executionTimeMs} ms` : '—'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <EmptyState
                    mascot={null}
                    title="Chưa có bài nộp"
                    description="Bài nộp của bạn trong trận này sẽ hiển thị tại đây."
                  />
                )}
              </TabsContent>
            </Tabs>
          </div>
        }
        secondary={
          <ResizableSplitLayout
            orientation="vertical"
            defaultPrimarySize={66}
            minPrimarySize={35}
            primary={
              <div className="flex h-full min-h-0 flex-col bg-surface">
                <div className="flex items-center justify-between gap-2 border-b border-border-subtle px-3 py-1.5 text-xs text-ink-muted">
                  <span>{getLanguageConfig(state.language).label}</span>
                  <div className="flex items-center gap-3">
                    <span className={tooLarge ? 'font-mono ca-tabular text-danger' : 'font-mono ca-tabular'}>
                      {(sourceBytes / 1024).toFixed(1)} / 64 KB
                    </span>
                    <button
                      type="button"
                      onClick={() => setResetConfirmOpen(true)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-sm px-1.5 py-0.5 text-ink-muted transition-colors hover:bg-elevated hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                    >
                      <RotateCcw className="size-3" aria-hidden="true" />
                      Mẫu gốc
                    </button>
                  </div>
                </div>
                <div className="min-h-0 flex-1">
                  <MonacoCodeEditor
                    language={state.language}
                    value={state.code}
                    onChange={state.setCode}
                    readOnly={!isInProgress}
                  />
                </div>
              </div>
            }
            secondary={
              <div className="flex h-full min-h-0 flex-col overflow-y-auto p-3">
                <Tabs
                  value={consoleTab}
                  onValueChange={(val) => setConsoleTab(val as 'verdict' | 'sample')}
                  className="flex min-h-0 flex-1 flex-col gap-3"
                >
                  <TabsList className="w-fit">
                    <TabsTrigger value="verdict">Kết quả chấm</TabsTrigger>
                    <TabsTrigger value="sample">Sample I/O</TabsTrigger>
                  </TabsList>

                  <TabsContent value="verdict" className="flex flex-col gap-3">
                    {state.judgeState ? (
                      <>
                        <JudgeProgressBar
                          status={state.judgeState.status}
                          verdict={state.judgeState.verdict}
                          passed={state.judgeState.passedTestCases ?? 0}
                          total={state.judgeState.totalTestCases ?? 0}
                          title={`Submission #${state.judgeState.submissionId}`}
                          metaText={
                            state.judgeState.executionTimeMs !== null
                              ? `${state.judgeState.executionTimeMs} ms`
                              : undefined
                          }
                        />
                        {state.judgeState.compileOutput ? (
                          <pre className="overflow-x-auto rounded-md border border-danger/30 bg-danger-soft p-3 font-mono text-xs text-ink-primary">
                            {state.judgeState.compileOutput}
                          </pre>
                        ) : null}
                        {state.judgeState.errorMessage ? (
                          <pre className="overflow-x-auto rounded-md border border-border-subtle bg-subtle/60 p-3 font-mono text-xs text-ink-secondary">
                            {state.judgeState.errorMessage}
                          </pre>
                        ) : null}
                        {state.judgeState.timedOut ? (
                          <p className="text-xs text-warning">
                            Chưa nhận được kết quả sau 30 giây — vui lòng kiểm tra lại ở tab Lịch sử nộp.
                          </p>
                        ) : null}
                      </>
                    ) : (
                      <p className="text-xs text-ink-muted">
                        Nhấn &ldquo;Nộp bài&rdquo; để chấm lời giải trực tiếp bằng sandbox go-judge.
                      </p>
                    )}
                  </TabsContent>

                  <TabsContent value="sample" className="flex flex-col gap-3">
                    {samples.length > 0 ? (
                      samples.map((sample) => {
                        const key = `sample-${sample.orderIndex}`;
                        return (
                          <div
                            key={key}
                            className="grid grid-cols-1 gap-2 rounded-md border border-border-subtle bg-subtle/40 p-3 sm:grid-cols-2"
                          >
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                                  Input #{sample.orderIndex}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void handleCopySample(key, sample.inputData)}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-sm px-1.5 py-0.5 text-[11px] text-ink-muted hover:bg-elevated hover:text-ink-primary"
                                >
                                  {copiedKey === key ? (
                                    <Check className="size-3 text-success" aria-hidden="true" />
                                  ) : (
                                    <Copy className="size-3" aria-hidden="true" />
                                  )}
                                  Sao chép
                                </button>
                              </div>
                              <pre className="rounded-sm bg-elevated p-2 font-mono text-xs text-ink-primary">
                                {sample.inputData}
                              </pre>
                            </div>
                            <div className="flex flex-col gap-1">
                              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                                Output #{sample.orderIndex}
                              </span>
                              <pre className="rounded-sm bg-elevated p-2 font-mono text-xs text-ink-primary">
                                {sample.expectedOutput}
                              </pre>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <p className="text-xs text-ink-muted">Không có ví dụ mẫu cho bài này.</p>
                    )}
                  </TabsContent>
                </Tabs>
              </div>
            }
          />
        }
      />

      {match.status === 'READY' ? (
        <MatchFoundDialog
          phase="matched"
          me={{ displayName: selfPlayer.displayName || user.displayName, eloRating: selfPlayer.eloRating }}
          matchedState={{
            matchId: match.id,
            mode: match.mode,
            readyDeadlineAt: match.readyDeadlineAt ?? new Date(Date.now() + 15000).toISOString(),
            opponent: {
              id: opponentPlayer.id,
              displayName: opponentPlayer.displayName || `Đấu thủ #${opponentPlayer.id}`,
              eloRating: opponentPlayer.eloRating,
            },
            myReady: selfPlayer.isReady,
            opponentReady: opponentPlayer.isReady,
            bothReady: selfPlayer.isReady && opponentPlayer.isReady,
          }}
          cancelReason={null}
          errorMessage={null}
          readySubmitting={state.readySubmitting}
          now={state.now}
          isMock={state.isMock}
          onConfirmReady={() => void state.confirmReady()}
          onRequeue={() => navigate('/')}
          onDismiss={() => navigate('/')}
        />
      ) : null}

      <MatchResultModal
        open={isFinished && !resultDismissed}
        onOpenChange={(open) => setResultDismissed(!open)}
        match={match}
        myUserId={user.id}
        finishReason={state.finishReason}
        cancelReason={state.cancelReason}
        myEloChange={state.myEloChange}
      />

      <Dialog open={exitConfirmOpen} onOpenChange={setExitConfirmOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Rời khỏi phòng đấu?</DialogTitle>
            <DialogDescription>
              Trận đấu vẫn đang diễn ra. Nếu không quay lại kịp, bạn có thể bị xử thua do mất kết nối.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setExitConfirmOpen(false)}>
              Ở lại thi đấu
            </Button>
            <Button type="button" variant="danger" onClick={() => navigate('/')}>
              Về Arena
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={resetConfirmOpen} onOpenChange={setResetConfirmOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Khôi phục mã mẫu?</DialogTitle>
            <DialogDescription>
              Thao tác này sẽ ghi đè code hiện tại bằng starter template của ngôn ngữ đang chọn.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setResetConfirmOpen(false)}>
              Hủy
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={() => {
                state.resetTemplate();
                setResetConfirmOpen(false);
              }}
            >
              Khôi phục
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </WorkspaceShell>
  );
}
