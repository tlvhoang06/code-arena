import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Hourglass,
  Lock,
  Moon,
  Send,
  Sun,
  Swords,
  Trophy,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '@/core/auth';
import { useTheme } from '@/core/theme/ThemeProvider';
import type { SubmissionLanguage } from '@/core/types/api';
import { ResizableSplitLayout, WorkspaceShell } from '@/shared/layouts';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Label,
  LoadingState,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
} from '@/shared/ui';
import { MatchResultDialog } from './MatchResultDialog';
import { ProblemStatement } from './ProblemStatement';
import { SubmissionList } from './SubmissionList';
import { TurnBoard } from './TurnBoard';
import { TurnClock } from './TurnClock';
import { createMockTurnBasedApi } from './mockTurnBased';
import {
  getErrorMessage,
  getErrorStatus,
  httpTurnBasedApi,
  isTurnBasedMock,
  type TurnBasedApi,
} from './turnBasedApi';
import { useDraft, useMatchPresence, useServerClock } from './turnBasedHooks';
import { MAX_TURNS, type OwnSubmission, type TurnBasedState } from './turnBasedTypes';
import {
  SUBMIT_LOCK_MESSAGES,
  describeResult,
  formatTurnClock,
  getOpponent,
  getSubmitLock,
  skipsOf,
  translateSubmitError,
  type SubmitLock,
} from './turnState';
import { useTurnBasedMatch } from './useTurnBasedMatch';
import { judgedMessage } from './verdictMeta';

const MAX_SOURCE_BYTES = 64 * 1024;

const LANGUAGES: { value: SubmissionLanguage; label: string }[] = [
  { value: 'CPP17', label: 'C++17' },
  { value: 'JAVA17', label: 'Java 17' },
  { value: 'PYTHON3', label: 'Python 3' },
];

interface TurnShellProps {
  title: string;
  isMock?: boolean;
  center?: ReactNode;
  actions?: ReactNode;
  banner?: ReactNode;
  children: ReactNode;
}

/** The workspace header shared by every state of the screen. */
function TurnShell({ title, isMock, center, actions, banner, children }: TurnShellProps) {
  const { theme, toggleTheme } = useTheme();
  return (
    <WorkspaceShell
      leftSlot={
        <>
          <Button asChild variant="ghost" size="sm">
            <Link to="/">
              <ArrowLeft aria-hidden="true" />
              Arena
            </Link>
          </Button>
          <Badge tone="brand" mono>
            TURN-BASED
          </Badge>
          {isMock ? (
            <Badge tone="neutral" mono className="hidden sm:inline-flex">
              TRẬN MẪU
            </Badge>
          ) : null}
          <span className="hidden truncate text-sm font-semibold text-ink-primary lg:inline">
            {title}
          </span>
        </>
      }
      centerSlot={center}
      rightSlot={
        <>
          {actions}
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
        </>
      }
      bannerSlot={banner}
    >
      {children}
    </WorkspaceShell>
  );
}

function BannerLine({
  icon,
  tone = 'warning',
  children,
}: {
  icon: ReactNode;
  tone?: 'warning' | 'danger' | 'brand';
  children: ReactNode;
}) {
  const color = { warning: 'text-warning', danger: 'text-danger', brand: 'text-brand' }[tone];
  return (
    <div role="status" className="ed-banner flex flex-wrap items-center gap-2 px-4 py-2 text-sm">
      <span className={`flex shrink-0 ${color}`}>{icon}</span>
      {children}
    </div>
  );
}

function MatchBanners({
  match,
  lock,
  now,
  syncLost,
  onShowResult,
}: {
  match: TurnBasedState;
  lock: SubmitLock | null;
  now: number;
  syncLost: boolean;
  onShowResult: () => void;
}) {
  const opponent = getOpponent(match).displayName;
  const lines: ReactNode[] = [];

  if (syncLost) {
    lines.push(
      <BannerLine key="sync" icon={<WifiOff className="size-4" aria-hidden="true" />}>
        Mất kết nối tới server, đang thử đồng bộ lại. Đồng hồ có thể lệch cho tới khi kết nối lại.
      </BannerLine>
    );
  }

  const alert = match.opponentAlert;
  if (alert && Date.parse(alert.deadline) > now) {
    lines.push(
      <BannerLine key="opponent" tone="danger" icon={<AlertTriangle className="size-4" aria-hidden="true" />}>
        {alert.kind === 'DISCONNECTED'
          ? `${opponent} đã mất kết nối.`
          : `${opponent} đã rời khỏi tab thi đấu.`}{' '}
        Nếu không quay lại trong{' '}
        <span className="ed-digits">{formatTurnClock(Date.parse(alert.deadline) - now)}</span>,{' '}
        {opponent} sẽ bị xử thua.
      </BannerLine>
    );
  }

  const result = describeResult(match);
  if (result) {
    lines.push(
      <BannerLine key="result" tone="brand" icon={<Trophy className="size-4" aria-hidden="true" />}>
        <span>
          <strong>{result.title}.</strong> {result.detail}
        </span>
        <Button type="button" variant="ghost" size="sm" onClick={onShowResult}>
          Xem kết quả
        </Button>
      </BannerLine>
    );
  } else if (match.status === 'IN_PROGRESS') {
    if (lock === null) {
      const lastChance = skipsOf(match, match.meId) > 0;
      lines.push(
        <BannerLine key="turn" tone="brand" icon={<Swords className="size-4" aria-hidden="true" />}>
          Tới lượt bạn: chỉ được nộp một bài trong lượt này, bài Accepted thắng ngay.
          {lastChance ? (
            <strong className="text-warning">
              Bạn đã bỏ lượt trước, bỏ thêm lượt này sẽ bị xử thua.
            </strong>
          ) : null}
        </BannerLine>
      );
    } else {
      lines.push(
        <BannerLine
          key="lock"
          icon={
            lock === 'NOT_YOUR_TURN' ? (
              <Hourglass className="size-4" aria-hidden="true" />
            ) : (
              <Lock className="size-4" aria-hidden="true" />
            )
          }
        >
          {lock === 'NOT_YOUR_TURN'
            ? `Đang chờ ${opponent} nộp bài. Bạn vẫn có thể soạn bài trước.`
            : SUBMIT_LOCK_MESSAGES[lock]}
        </BannerLine>
      );
    }
  }

  return lines.length > 0 ? <>{lines}</> : null;
}

interface WorkspaceProps {
  matchId: number;
  me: { id: number; displayName: string; eloRating: number };
  apiOverride?: TurnBasedApi;
}

function TurnBasedWorkspace({ matchId, me, apiOverride }: WorkspaceProps) {
  const api = useMemo(
    () =>
      apiOverride ??
      (isTurnBasedMock
        ? createMockTurnBasedApi({ id: me.id, displayName: me.displayName, eloRating: me.eloRating })
        : httpTurnBasedApi),
    [apiOverride, me.id, me.displayName, me.eloRating]
  );
  const clock = useServerClock();

  const onJudged = useCallback((submission: OwnSubmission) => {
    const message = judgedMessage(submission);
    if (submission.verdict === 'ACCEPTED') {
      toast.success(message);
    } else if (submission.status === 'SYSTEM_ERROR' || submission.verdict === 'SYSTEM_ERROR') {
      toast.warning(message);
    } else {
      toast.error(message);
    }
  }, []);

  const { phase, match, submissions, syncLost, submit, reload, resync } = useTurnBasedMatch(
    api,
    matchId,
    me.id,
    { onJudged }
  );
  useMatchPresence(api, matchId, match?.status === 'IN_PROGRESS', clock.syncFromServer);

  const [language, setLanguage] = useState<SubmissionLanguage>('CPP17');
  // Keyed by user so that another account in the same tab never sees the draft.
  const [source, setSource] = useDraft(`codearena.turnDraft.${me.id}.${matchId}`);
  const [submitting, setSubmitting] = useState(false);
  const [resultDismissed, setResultDismissed] = useState(false);
  const [tab, setTab] = useState('editor');

  const sourceBytes = new TextEncoder().encode(source).length;
  const tooLarge = sourceBytes > MAX_SOURCE_BYTES;
  const lock = match ? getSubmitLock(match, submissions, clock.now) : null;
  const title = `Trận Turn-based #${matchId}`;

  const handleSubmit = async () => {
    if (!match) {
      return;
    }
    // Check again at click time: the rendered state can lag behind the clock.
    const currentLock = getSubmitLock(match, submissions, Date.now() + clock.offset);
    if (currentLock) {
      toast.error(SUBMIT_LOCK_MESSAGES[currentLock]);
      return;
    }
    if (!source.trim()) {
      toast.error('Bạn chưa nhập mã nguồn.');
      return;
    }
    if (tooLarge) {
      toast.error('Mã nguồn vượt quá 64 KB.');
      return;
    }
    setSubmitting(true);
    try {
      await submit(language, source);
      setTab('submissions');
      toast.success(
        api.isMock ? 'Đã nộp bài (trận mẫu), đang chấm...' : 'Đã nộp bài, đang chờ chấm.'
      );
    } catch (error) {
      toast.error(translateSubmitError(getErrorMessage(error, 'Không thể nộp bài.')));
      if (getErrorStatus(error) === 409) {
        // The server knows a newer turn state than this screen.
        resync();
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (phase.kind === 'loading' || (phase.kind === 'ready' && !match)) {
    return (
      <TurnShell title={title} isMock={api.isMock}>
        <div className="p-4">
          <LoadingState variant="skeleton" rows={6} label="Đang tải trận đấu..." />
        </div>
      </TurnShell>
    );
  }

  if (phase.kind === 'wrong-mode') {
    return (
      <TurnShell title={title} isMock={api.isMock}>
        <div className="p-4">
          <EmptyState
            title="Đây không phải trận Turn-based"
            description="Trận này chơi theo luật 1vs1 thông thường."
            action={
              <Button asChild variant="outline" size="sm">
                <Link to={`/matches/${matchId}`}>Mở phòng đấu 1vs1</Link>
              </Button>
            }
          />
        </div>
      </TurnShell>
    );
  }

  if (phase.kind === 'error' || !match) {
    const status = phase.kind === 'error' ? phase.status : null;
    const message = phase.kind === 'error' ? phase.message : 'Không có dữ liệu.';
    return (
      <TurnShell title={title} isMock={api.isMock}>
        <div className="p-4">
          {status === 403 ? (
            <ErrorState title="Bạn không tham gia trận này" message="Chỉ hai người chơi của trận mới xem được." />
          ) : status === 404 ? (
            <ErrorState title="Không tìm thấy trận" message="Trận không tồn tại hoặc đã bị xóa." />
          ) : (
            <ErrorState title="Không tải được trận đấu" message={message} onRetry={reload} />
          )}
        </div>
      </TurnShell>
    );
  }

  const myTurns = match.turns.filter((turn) => turn.playerId === match.meId);
  const resultOpen = describeResult(match) !== null && !resultDismissed;

  return (
    <TurnShell
      title={title}
      isMock={api.isMock}
      center={<TurnClock match={match} now={clock.now} />}
      actions={
        <>
          <Select value={language} onValueChange={(value) => setLanguage(value as SubmissionLanguage)}>
            <SelectTrigger className="w-32" aria-label="Ngôn ngữ">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((item) => (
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
            isLoading={submitting}
            disabled={lock !== null || match.problemId === null}
            onClick={() => void handleSubmit()}
          >
            <Send className="size-4" aria-hidden="true" />
            Nộp bài
          </Button>
        </>
      }
      banner={
        <MatchBanners
          match={match}
          lock={lock}
          now={clock.now}
          syncLost={syncLost}
          onShowResult={() => setResultDismissed(false)}
        />
      }
    >
      <ResizableSplitLayout
        orientation="horizontal"
        defaultPrimarySize={42}
        minPrimarySize={25}
        primary={
          <div className="flex h-full flex-col gap-8 overflow-auto p-6">
            <TurnBoard match={match} />
            <ProblemStatement api={api} problemId={match.problemId} />
          </div>
        }
        secondary={
          <Tabs value={tab} onValueChange={setTab} className="flex h-full flex-col gap-3 p-4">
            <TabsList className="w-fit">
              <TabsTrigger value="editor">Soạn bài</TabsTrigger>
              <TabsTrigger value="submissions">Bài đã nộp ({submissions.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="editor" className="flex min-h-0 flex-1 flex-col gap-3">
              <Label htmlFor="turn-source" className="ed-label">
                Mã nguồn
              </Label>
              <div className="min-h-0 flex-1 [&>div]:h-full">
                <Textarea
                  id="turn-source"
                  className="h-full resize-none font-mono"
                  spellCheck={false}
                  value={source}
                  onChange={(event) => setSource(event.target.value)}
                  placeholder="Viết lời giải của bạn ở đây. Bạn có thể soạn trước trong lượt của đối thủ."
                />
              </div>
              <div className="ed-label flex flex-wrap justify-between gap-2">
                <span>Mỗi lượt nộp 1 bài · tối đa {MAX_TURNS} lượt · bản nháp giữ trong tab này</span>
                <span className={tooLarge ? 'ca-tabular text-danger' : 'ca-tabular'}>
                  {(sourceBytes / 1024).toFixed(1)} / 64 KB
                </span>
              </div>
            </TabsContent>
            <TabsContent value="submissions" className="min-h-0 flex-1 overflow-auto">
              <SubmissionList submissions={submissions} myTurns={myTurns} />
            </TabsContent>
          </Tabs>
        }
      />
      <MatchResultDialog
        match={match}
        open={resultOpen}
        onOpenChange={(open) => setResultDismissed(!open)}
      />
    </TurnShell>
  );
}

export interface TurnBasedWorkspacePageProps {
  /** Data source override (tests); defaults to the backend or the sample match. */
  api?: TurnBasedApi;
}

/**
 * Full-viewport turn-based battle workspace (`/matches/:matchId/turn-based`, FR-12).
 * The server decides whose turn it is; this screen only opens or closes Submit.
 */
export function TurnBasedWorkspacePage({ api }: TurnBasedWorkspacePageProps = {}) {
  const { matchId: rawId } = useParams<{ matchId: string }>();
  const { user } = useAuth();
  const matchId = Number(rawId);
  const title = `Trận Turn-based #${rawId ?? ''}`;

  if (!Number.isSafeInteger(matchId) || matchId <= 0) {
    return (
      <TurnShell title={title}>
        <div className="p-4">
          <EmptyState
            title="Mã trận không hợp lệ"
            description="Đường dẫn trận đấu không đúng."
            action={
              <Button asChild variant="outline" size="sm">
                <Link to="/">Về Arena</Link>
              </Button>
            }
          />
        </div>
      </TurnShell>
    );
  }

  if (!user) {
    return (
      <TurnShell title={title}>
        <div className="p-4">
          <LoadingState label="Đang xác thực..." />
        </div>
      </TurnShell>
    );
  }

  return (
    <TurnBasedWorkspace
      key={`${user.id}:${matchId}`}
      matchId={matchId}
      me={{ id: user.id, displayName: user.displayName, eloRating: user.eloRating }}
      apiOverride={api}
    />
  );
}
