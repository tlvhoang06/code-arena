import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Clock, HardDrive, Play, RotateCcw, Send } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { ApiClientError } from '@/core/api/httpClient';
import type {
  ProblemDetail,
  SubmissionLanguage,
  SubmissionStatus,
  SubmissionVerdict,
} from '@/core/types/api';
import { ResizableSplitLayout, WorkspaceShell } from '@/shared/layouts';
import {
  Badge,
  Button,
  ErrorState,
  JudgeProgressBar,
  LoadingState,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  toast,
} from '@/shared/ui';
import {
  SUBMISSION_LANGUAGES,
  getLanguageConfig,
  isStarterTemplate,
  readDraftCode,
  writeDraftCode,
} from './languageTemplates';
import { MonacoCodeEditor, validateSourceCode } from './MonacoCodeEditor';
import { createSubmission, getProblemDetail, parsePositiveProblemId } from './practiceApi';
import { SubmissionHistoryPanel } from './SubmissionHistoryPanel';
import { getVerdictTone } from './SubmissionSourceDialog';
import { watchSubmission, type SubmissionRealtimeUpdate } from './submissionRealtime';

interface ActiveJudgeState {
  submissionId: number;
  status: SubmissionStatus;
  verdict: SubmissionVerdict | null;
  executionTimeMs: number | null;
  memoryUsedKb: number | null;
  passedTestCases: number | null;
  totalTestCases: number | null;
  compileOutput: string | null;
  errorMessage: string | null;
  timedOut: boolean;
}

const SELECT_CLASS =
  'h-8 rounded-md border border-border-muted bg-surface px-2.5 text-xs font-medium text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';

/**
 * Full-viewport Split-Screen Practice Workspace (`/practice/solve/:problemId`).
 */
export function PracticeWorkspacePage() {
  const { problemId } = useParams<{ problemId: string }>();
  const parsedId = parsePositiveProblemId(problemId);
  const languageSelectId = useId();

  const [problem, setProblem] = useState<ProblemDetail | null>(null);
  const [loading, setLoading] = useState(parsedId !== null);
  const [loadError, setLoadError] = useState<string | null>(
    parsedId === null ? 'ID bài toán không hợp lệ.' : null
  );

  const [language, setLanguage] = useState<SubmissionLanguage>('CPP17');
  const [code, setCode] = useState<string>(() => {
    if (parsedId !== null) {
      return readDraftCode(parsedId, 'CPP17') ?? getLanguageConfig('CPP17').starterCode;
    }
    return getLanguageConfig('CPP17').starterCode;
  });

  const [validationError, setValidationError] = useState<string | null>(null);
  const [consoleTab, setConsoleTab] = useState<'sample' | 'verdict'>('sample');
  const [sampleRunHint, setSampleRunHint] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [judgeState, setJudgeState] = useState<ActiveJudgeState | null>(null);
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);

  const watchCleanupRef = useRef<(() => void) | null>(null);
  const isMountedRef = useRef(true);
  const activeProblemIdRef = useRef<number | null>(parsedId);
  const submitSeqRef = useRef(0);

  activeProblemIdRef.current = parsedId;

  const stopWatching = useCallback(() => {
    if (watchCleanupRef.current) {
      watchCleanupRef.current();
      watchCleanupRef.current = null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      submitSeqRef.current += 1;
      stopWatching();
    };
  }, [stopWatching]);

  const fetchProblem = useCallback(async (id: number) => {
    setLoading(true);
    setLoadError(null);
    try {
      const detail = await getProblemDetail(id);
      if (!isMountedRef.current || activeProblemIdRef.current !== id) {
        return;
      }
      setProblem(detail);
    } catch (err) {
      if (!isMountedRef.current || activeProblemIdRef.current !== id) {
        return;
      }
      setLoadError(
        err instanceof ApiClientError
          ? err.message
          : 'Không thể tải nội dung bài toán.'
      );
    } finally {
      if (isMountedRef.current && activeProblemIdRef.current === id) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    stopWatching();
    setJudgeState(null);
    setValidationError(null);
    setSampleRunHint(null);

    if (parsedId === null) {
      setProblem(null);
      setLoading(false);
      setLoadError('ID bài toán không hợp lệ.');
      return;
    }

    const saved = readDraftCode(parsedId, language);
    setCode(saved ?? getLanguageConfig(language).starterCode);
    void fetchProblem(parsedId);
  }, [parsedId, fetchProblem, stopWatching]);

  const handleCodeChange = (nextCode: string) => {
    setCode(nextCode);
    if (validationError) {
      setValidationError(null);
    }
    if (parsedId !== null) {
      writeDraftCode(parsedId, language, nextCode);
    }
  };

  const handleLanguageChange = (nextLang: SubmissionLanguage) => {
    if (parsedId !== null) {
      writeDraftCode(parsedId, language, code);
    }
    const savedNext = parsedId !== null ? readDraftCode(parsedId, nextLang) : null;
    const starterNext = getLanguageConfig(nextLang).starterCode;

    if (savedNext !== null) {
      setCode(savedNext);
    } else if (isStarterTemplate(code)) {
      setCode(starterNext);
    }
    setLanguage(nextLang);
    setValidationError(null);
  };

  const handleResetTemplate = () => {
    const starter = getLanguageConfig(language).starterCode;
    handleCodeChange(starter);
    toast.info('Đã khôi phục mã nguồn mẫu.');
  };

  const handleRunSample = () => {
    const check = validateSourceCode(code);
    if (!check.valid) {
      setValidationError(check.error ?? 'Mã nguồn không hợp lệ.');
      return;
    }
    setValidationError(null);
    setConsoleTab('sample');
    const message =
      'Chưa có API chạy thử sample — vui lòng đối chiếu Sample I/O bên dưới hoặc bấm Nộp bài để chấm trên go-judge.';
    setSampleRunHint(message);
    toast.info(message);
  };

  const applySubmissionUpdate = useCallback((detail: SubmissionRealtimeUpdate) => {
    if (!isMountedRef.current) {
      return;
    }
    setJudgeState((prev) => ({
      submissionId: detail.id,
      status: detail.status,
      verdict: detail.verdict !== undefined ? detail.verdict : (prev?.verdict ?? null),
      executionTimeMs:
        detail.executionTimeMs !== undefined
          ? detail.executionTimeMs
          : (prev?.executionTimeMs ?? null),
      memoryUsedKb:
        detail.memoryUsedKb !== undefined
          ? detail.memoryUsedKb
          : (prev?.memoryUsedKb ?? null),
      passedTestCases:
        detail.passedTestCases !== undefined
          ? detail.passedTestCases
          : (prev?.passedTestCases ?? null),
      totalTestCases:
        detail.totalTestCases !== undefined
          ? detail.totalTestCases
          : (prev?.totalTestCases ?? null),
      compileOutput:
        detail.compileOutput !== undefined
          ? detail.compileOutput
          : (prev?.compileOutput ?? null),
      errorMessage:
        detail.errorMessage !== undefined ? detail.errorMessage : (prev?.errorMessage ?? null),
      timedOut: false,
    }));
    if (detail.status === 'COMPLETED' || detail.status === 'SYSTEM_ERROR') {
      setHistoryRefreshKey((k) => k + 1);
    }
  }, []);

  const handleSubmit = async () => {
    if (parsedId === null) return;
    const check = validateSourceCode(code);
    if (!check.valid) {
      setValidationError(check.error ?? 'Mã nguồn không hợp lệ.');
      return;
    }

    const targetProblemId = parsedId;
    const requestSeq = ++submitSeqRef.current;

    setValidationError(null);
    setSubmitting(true);
    stopWatching();

    try {
      const created = await createSubmission({
        problemId: targetProblemId,
        language,
        sourceCode: code,
        matchId: null,
        contestId: null,
      });

      if (
        !isMountedRef.current ||
        activeProblemIdRef.current !== targetProblemId ||
        submitSeqRef.current !== requestSeq
      ) {
        return;
      }

      setConsoleTab('verdict');
      setJudgeState({
        submissionId: created.id,
        status: created.status,
        verdict: null,
        executionTimeMs: null,
        memoryUsedKb: null,
        passedTestCases: null,
        totalTestCases: null,
        compileOutput: null,
        errorMessage: null,
        timedOut: false,
      });

      watchCleanupRef.current = watchSubmission(created.id, {
        onUpdate: applySubmissionUpdate,
        onTimeout: () => {
          if (!isMountedRef.current || activeProblemIdRef.current !== targetProblemId) {
            return;
          }
          setJudgeState((prev) =>
            prev ? { ...prev, timedOut: true } : prev
          );
          toast.warning('Hết thời gian chờ realtime (30s). Vui lòng làm mới ở Lịch sử nộp bài.');
        },
      });
    } catch (err) {
      if (!isMountedRef.current || activeProblemIdRef.current !== targetProblemId) {
        return;
      }
      const msg =
        err instanceof ApiClientError
          ? err.message
          : 'Không thể gửi bài nộp. Vui lòng thử lại.';
      setValidationError(msg);
      toast.error(msg);
    } finally {
      if (isMountedRef.current && activeProblemIdRef.current === targetProblemId) {
        setSubmitting(false);
      }
    }
  };

  const sampleCases = useMemo(() => {
    if (!problem) return [];
    if (problem.sampleTestCases && problem.sampleTestCases.length > 0) {
      return problem.sampleTestCases;
    }
    if (problem.sampleInput || problem.sampleOutput) {
      return [
        {
          id: 0,
          orderIndex: 1,
          inputData: problem.sampleInput ?? '',
          expectedOutput: problem.sampleOutput ?? '',
          isSample: true,
          points: 0,
        },
      ];
    }
    return [];
  }, [problem]);

  const headerCenter = problem ? (
    <div className="hidden items-center gap-2 sm:flex">
      <Badge tone="neutral" mono>
        <Clock className="size-3" aria-hidden="true" />
        {problem.timeLimitMs} ms
      </Badge>
      <Badge tone="neutral" mono>
        <HardDrive className="size-3" aria-hidden="true" />
        {problem.memoryLimitMb} MB
      </Badge>
    </div>
  ) : (
    <Badge tone="neutral" mono>
      Sandbox go-judge
    </Badge>
  );

  const statementPane = (
    <div className="flex h-full flex-col overflow-y-auto bg-surface p-4">
      <Tabs defaultValue="statement" className="flex h-full flex-col">
        <TabsList className="w-fit">
          <TabsTrigger value="statement">Đề bài</TabsTrigger>
          <TabsTrigger value="history">Lịch sử nộp bài</TabsTrigger>
        </TabsList>

        <TabsContent value="statement" className="mt-4 flex flex-col gap-4">
          {loading ? (
            <LoadingState variant="skeleton" rows={6} />
          ) : loadError || !problem ? (
            <ErrorState
              title="Không tải được đề bài"
              message={loadError ?? 'Dữ liệu bài toán không khả dụng.'}
              onRetry={parsedId !== null ? () => void fetchProblem(parsedId) : undefined}
            />
          ) : (
            <>
              <div className="flex flex-col gap-2 border-b border-border-subtle pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-bold text-ink-primary">{problem.title}</h1>
                  <Badge
                    tone={
                      problem.difficulty === 'EASY'
                        ? 'success'
                        : problem.difficulty === 'MEDIUM'
                          ? 'warning'
                          : 'danger'
                    }
                  >
                    {problem.difficulty}
                  </Badge>
                  <Badge tone="brand" mono>
                    ELO {problem.eloDifficulty}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  <span className="font-mono ca-tabular tabular-nums">
                    {problem.timeLimitMs} ms
                  </span>
                  <span>·</span>
                  <span className="font-mono ca-tabular tabular-nums">
                    {problem.memoryLimitMb} MB
                  </span>
                  {(problem.tags ?? '')
                    .split(',')
                    .map((t) => t.trim())
                    .filter(Boolean)
                    .map((tag) => (
                      <Badge key={tag} tone="neutral">
                        {tag}
                      </Badge>
                    ))}
                </div>
              </div>

              <section className="flex flex-col gap-1.5">
                <h2 className="text-sm font-semibold text-ink-primary">Mô tả</h2>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-secondary">
                  {problem.description}
                </p>
              </section>

              {problem.inputFormat ? (
                <section className="flex flex-col gap-1.5">
                  <h2 className="text-sm font-semibold text-ink-primary">Đầu vào</h2>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-secondary">
                    {problem.inputFormat}
                  </p>
                </section>
              ) : null}

              {problem.outputFormat ? (
                <section className="flex flex-col gap-1.5">
                  <h2 className="text-sm font-semibold text-ink-primary">Đầu ra</h2>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-secondary">
                    {problem.outputFormat}
                  </p>
                </section>
              ) : null}

              {problem.constraintsText ? (
                <section className="flex flex-col gap-1.5">
                  <h2 className="text-sm font-semibold text-ink-primary">Ràng buộc</h2>
                  <pre className="overflow-x-auto whitespace-pre-wrap rounded-md border border-border-subtle bg-subtle/60 p-3 font-mono text-xs text-ink-secondary">
                    {problem.constraintsText}
                  </pre>
                </section>
              ) : null}

              {sampleCases.length > 0 ? (
                <section className="flex flex-col gap-3">
                  <h2 className="text-sm font-semibold text-ink-primary">Ví dụ I/O</h2>
                  {sampleCases.map((sample, idx) => (
                    <div
                      key={`${sample.id}-${idx}`}
                      className="grid grid-cols-1 gap-2 rounded-md border border-border-subtle bg-subtle/40 p-3 sm:grid-cols-2"
                    >
                      <div>
                        <div className="mb-1 text-xs font-medium text-ink-muted">
                          Sample Input #{idx + 1}
                        </div>
                        <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-app p-2 font-mono text-xs text-ink-primary">
                          {sample.inputData}
                        </pre>
                      </div>
                      <div>
                        <div className="mb-1 text-xs font-medium text-ink-muted">
                          Sample Output #{idx + 1}
                        </div>
                        <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-app p-2 font-mono text-xs text-ink-primary">
                          {sample.expectedOutput}
                        </pre>
                      </div>
                    </div>
                  ))}
                </section>
              ) : null}
            </>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          {parsedId !== null ? (
            <SubmissionHistoryPanel problemId={parsedId} refreshKey={historyRefreshKey} />
          ) : null}
        </TabsContent>
      </Tabs>
    </div>
  );

  const editorPane = (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle bg-subtle px-3 py-2">
        <div className="flex items-center gap-2">
          <label htmlFor={languageSelectId} className="sr-only">
            Ngôn ngữ
          </label>
          <select
            id={languageSelectId}
            name="language"
            aria-label="Ngôn ngữ"
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value as SubmissionLanguage)}
            className={SELECT_CLASS}
          >
            {SUBMISSION_LANGUAGES.map((lang) => (
              <option key={lang.value} value={lang.value}>
                {lang.label}
              </option>
            ))}
          </select>

          <Button type="button" variant="ghost" size="sm" onClick={handleResetTemplate}>
            <RotateCcw aria-hidden="true" data-icon="inline-start" />
            Mẫu mặc định
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRunSample}
            disabled={submitting || !problem}
          >
            <Play aria-hidden="true" data-icon="inline-start" />
            Run Sample
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => void handleSubmit()}
            disabled={submitting || !problem}
          >
            <Send aria-hidden="true" data-icon="inline-start" />
            {submitting ? 'Đang gửi...' : 'Nộp bài'}
          </Button>
        </div>
      </div>

      {validationError ? (
        <div
          role="alert"
          className="border-b border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger"
        >
          {validationError}
        </div>
      ) : null}

      <div className="min-h-0 flex-1">
        <MonacoCodeEditor language={language} value={code} onChange={handleCodeChange} />
      </div>
    </div>
  );

  const consolePane = (
    <div className="flex h-full flex-col overflow-y-auto bg-subtle p-3">
      <Tabs
        value={consoleTab}
        onValueChange={(val) => setConsoleTab(val as 'sample' | 'verdict')}
        className="flex flex-col gap-3"
      >
        <TabsList className="w-fit">
          <TabsTrigger value="sample">Sample I/O</TabsTrigger>
          <TabsTrigger value="verdict">Kết quả chấm</TabsTrigger>
        </TabsList>

        <TabsContent value="sample" className="mt-0 flex flex-col gap-3">
          {sampleRunHint ? (
            <div className="rounded-md border border-info/30 bg-info/10 px-3 py-2 text-xs text-info">
              {sampleRunHint}
            </div>
          ) : null}

          {sampleCases.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-md border border-border-subtle bg-surface p-2.5">
                <div className="mb-1 text-xs font-medium text-ink-muted">Sample Input</div>
                <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs text-ink-primary">
                  {sampleCases[0].inputData}
                </pre>
              </div>
              <div className="rounded-md border border-border-subtle bg-surface p-2.5">
                <div className="mb-1 text-xs font-medium text-ink-muted">Expected Output</div>
                <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs text-ink-primary">
                  {sampleCases[0].expectedOutput}
                </pre>
              </div>
            </div>
          ) : (
            <p className="text-xs text-ink-muted">Bài toán này chưa có sample test case.</p>
          )}
        </TabsContent>

        <TabsContent value="verdict" className="mt-0 flex flex-col gap-3">
          {!judgeState ? (
            <p className="text-xs text-ink-muted">
              Bấm &quot;Nộp bài&quot; để gửi lời giải lên hàng đợi chấm bài go-judge.
            </p>
          ) : (
            <>
              <JudgeProgressBar
                status={judgeState.status}
                verdict={judgeState.verdict ?? undefined}
                passed={judgeState.passedTestCases ?? 0}
                total={judgeState.totalTestCases ?? 0}
                title={`Submission #${judgeState.submissionId}`}
              />

              <div className="flex flex-wrap items-center gap-2">
                {judgeState.verdict ? (
                  <Badge tone={getVerdictTone(judgeState.verdict)}>
                    {judgeState.verdict}
                  </Badge>
                ) : null}
                {judgeState.executionTimeMs != null ? (
                  <Badge tone="info" mono>
                    {judgeState.executionTimeMs} ms
                  </Badge>
                ) : null}
                {judgeState.memoryUsedKb != null ? (
                  <Badge tone="info" mono>
                    {judgeState.memoryUsedKb} KB
                  </Badge>
                ) : null}
              </div>

              {judgeState.compileOutput ? (
                <div className="rounded-md border border-danger/30 bg-danger/10 p-3">
                  <div className="mb-1 text-xs font-semibold text-danger">Compile Output</div>
                  <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs text-danger">
                    {judgeState.compileOutput}
                  </pre>
                </div>
              ) : null}

              {judgeState.errorMessage ? (
                <div className="rounded-md border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
                  {judgeState.errorMessage}
                </div>
              ) : null}

              {judgeState.timedOut ? (
                <div className="rounded-md border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
                  Chưa nhận được kết quả cuối cùng trong 30 giây. Vui lòng kiểm tra tab Lịch sử nộp bài.
                </div>
              ) : null}
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );

  const headerLeft = (
    <div className="flex min-w-0 items-center gap-2">
      <Button asChild variant="ghost" size="sm">
        <Link to="/practice">
          <ArrowLeft aria-hidden="true" data-icon="inline-start" />
          Practice
        </Link>
      </Button>
      <Badge tone="brand" mono>
        PRACTICE
      </Badge>
      <span className="truncate text-sm font-semibold text-ink-primary">
        {problem ? `#${problem.id} · ${problem.title}` : `Bài tập #${problemId ?? '—'}`}
      </span>
    </div>
  );

  return (
    <WorkspaceShell
      leftSlot={headerLeft}
      centerSlot={headerCenter}
    >
      {parsedId === null ? (
        <div className="flex h-full items-center justify-center p-6">
          <ErrorState
            title="Không mở được bài toán"
            message="ID bài toán không hợp lệ."
          />
        </div>
      ) : (
        <ResizableSplitLayout
          orientation="horizontal"
          defaultPrimarySize={44}
          minPrimarySize={28}
          collapsiblePrimary
          primary={statementPane}
          secondary={
            <ResizableSplitLayout
              orientation="vertical"
              defaultPrimarySize={66}
              minPrimarySize={35}
              primary={editorPane}
              secondary={consolePane}
            />
          }
        />
      )}
    </WorkspaceShell>
  );
}
