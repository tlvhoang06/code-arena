import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Lock, Moon, Send, Sun } from 'lucide-react';
import { useAuth } from '@/core/auth';
import { useTheme } from '@/core/theme/ThemeProvider';
import type { SubmissionLanguage } from '@/core/types/api';
import { ResizableSplitLayout, WorkspaceShell } from '@/shared/layouts';
import {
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
  Textarea,
  toast,
} from '@/shared/ui';
import { ContestCountdown } from './ContestCountdown';
import {
  fetchContest,
  getErrorMessage,
  isContestMock,
  submitContestSolution,
} from './contestApi';
import { useDraft, useNow, useRemoteData } from './contestHooks';
import { SUBMIT_LOCK_MESSAGES, getContestPhase, getSubmitLock } from './contestTime';

const MAX_SOURCE_BYTES = 64 * 1024;

const LANGUAGES: { value: SubmissionLanguage; label: string }[] = [
  { value: 'CPP17', label: 'C++17' },
  { value: 'JAVA17', label: 'Java 17' },
  { value: 'PYTHON3', label: 'Python 3' },
];

/** Full-viewport contest solving screen (`/contests/:contestId/problems/:problemId`). */
export function ContestWorkspacePage() {
  const { contestId, problemId } = useParams<{ contestId: string; problemId: string }>();
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const now = useNow();
  const [language, setLanguage] = useState<SubmissionLanguage>('CPP17');
  // Keyed by user so that another account in the same tab never sees the draft.
  const [source, setSource] = useDraft(
    `codearena.contestDraft.${user?.id ?? 'guest'}.${contestId}.${problemId}`
  );
  const [submitting, setSubmitting] = useState(false);

  const loader = useCallback(() => fetchContest(Number(contestId)), [contestId]);
  const { data: contest, loading, error, reload } = useRemoteData(
    loader,
    'Không thể tải kỳ thi.'
  );

  // Silent reloads keep the editor mounted, so the draft survives a phase change.
  const phase = contest ? getContestPhase(contest, now) : null;
  const stalePhase = contest && phase !== contest.status ? phase : null;
  useEffect(() => {
    if (stalePhase) {
      void reload(true);
    }
  }, [stalePhase, reload]);

  const problem = contest?.problems.find((item) => item.problemId === Number(problemId));
  const lock = contest ? getSubmitLock(contest, now) : null;
  const sourceBytes = new TextEncoder().encode(source).length;
  const tooLarge = sourceBytes > MAX_SOURCE_BYTES;

  const handleSubmit = async () => {
    if (!contest || !problem) {
      return;
    }
    // Check again at click time: the rendered state can lag behind the clock.
    const currentLock = getSubmitLock(contest, Date.now());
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
      await submitContestSolution({
        contestId: contest.id,
        problemId: problem.problemId,
        language,
        sourceCode: source,
      });
      toast.success(
        isContestMock
          ? `Đã nộp bài ${problem.label} (dữ liệu mẫu, chưa chấm thật).`
          : `Đã nộp bài ${problem.label}, đang chờ chấm.`
      );
    } catch (submitError) {
      toast.error(getErrorMessage(submitError, 'Không thể nộp bài.'));
    } finally {
      setSubmitting(false);
    }
  };

  const renderBody = () => {
    if (loading) {
      return (
        <div className="p-4">
          <LoadingState variant="skeleton" rows={6} label="Đang tải bài thi..." />
        </div>
      );
    }
    if (error || !contest) {
      return (
        <div className="p-4">
          <ErrorState
            title="Không tải được bài thi"
            message={error ?? 'Không có dữ liệu.'}
            onRetry={() => void reload()}
          />
        </div>
      );
    }
    if (!problem) {
      return (
        <div className="p-4">
          <EmptyState
            title="Bài thi chưa mở"
            description={
              lock ? SUBMIT_LOCK_MESSAGES[lock] : 'Bài này không thuộc kỳ thi.'
            }
            action={
              <Button asChild variant="outline" size="sm">
                <Link to={`/contests/${contest.id}`}>Về trang kỳ thi</Link>
              </Button>
            }
          />
        </div>
      );
    }
    return (
      <ResizableSplitLayout
        orientation="horizontal"
        defaultPrimarySize={40}
        minPrimarySize={25}
        primary={
          <div className="flex h-full flex-col gap-8 overflow-auto p-8">
            <nav aria-label="Chọn bài" className="flex flex-wrap gap-2">
              {[...contest.problems]
                .sort((a, b) => a.orderIndex - b.orderIndex)
                .map((item) => (
                  <Button
                    key={item.problemId}
                    asChild
                    size="sm"
                    variant="outline"
                  >
                    <Link
                      to={`/contests/${contest.id}/problems/${item.problemId}`}
                      aria-current={item.problemId === problem.problemId ? 'page' : undefined}
                      aria-label={`Bài ${item.label}: ${item.title}`}
                    >
                      {item.label}
                    </Link>
                  </Button>
                ))}
            </nav>
            <div className="flex flex-col gap-4">
              <p className="ed-label">
                Bài {problem.label} / {problem.maxPoints} điểm
              </p>
              <h1 className="ed-title ed-title-pane">{problem.title}</h1>
            </div>
            <p className="ed-lede">Nội dung đề sẽ hiển thị tại đây khi nối API bài tập.</p>
          </div>
        }
        secondary={
          // A plain textarea until the shared code editor is available.
          <div className="flex h-full flex-col gap-3 p-4">
            <Label htmlFor="contest-source" className="ed-label">Mã nguồn</Label>
            <div className="min-h-0 flex-1 [&>div]:h-full">
              <Textarea
                id="contest-source"
                className="h-full resize-none font-mono"
                spellCheck={false}
                value={source}
                onChange={(event) => setSource(event.target.value)}
                placeholder="Viết lời giải của bạn ở đây..."
              />
            </div>
            <div className="ed-label flex flex-wrap justify-between gap-2">
              <span>Bản nháp được giữ trong tab này.</span>
              <span className={tooLarge ? 'ca-tabular text-danger' : 'ca-tabular'}>
                {(sourceBytes / 1024).toFixed(1)} / 64 KB
              </span>
            </div>
          </div>
        }
      />
    );
  };

  return (
    <WorkspaceShell
      leftSlot={
        <>
          <Button asChild variant="ghost" size="sm">
            <Link to={`/contests/${contestId}`}>
              <ArrowLeft aria-hidden="true" />
              Kỳ thi
            </Link>
          </Button>
          <span className="ed-label truncate">
            {contest?.title}
          </span>
        </>
      }
      centerSlot={
        contest ? (
          <ContestCountdown
            startTime={contest.startTime}
            endTime={contest.endTime}
            now={now}
          />
        ) : null
      }
      rightSlot={
        <>
          <Select
            value={language}
            onValueChange={(value) => setLanguage(value as SubmissionLanguage)}
          >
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
            disabled={!problem || lock !== null}
            onClick={() => void handleSubmit()}
          >
            <Send className="size-4" aria-hidden="true" />
            Nộp bài
          </Button>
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
      bannerSlot={
        lock && problem ? (
          <p
            role="status"
            className="ed-label ed-banner flex items-center gap-2 px-4 py-3"
          >
            <Lock className="size-4 shrink-0 text-warning" aria-hidden="true" />
            {SUBMIT_LOCK_MESSAGES[lock]}
          </p>
        ) : null
      }
    >
      {renderBody()}
    </WorkspaceShell>
  );
}
