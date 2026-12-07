import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  FileCode2,
  HardDrive,
  Info,
  RotateCcw,
  Send,
} from 'lucide-react';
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  ErrorState,
  JudgeProgressBar,
  LoadingState,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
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
  const [draftSaveStatus, setDraftSaveStatus] = useState<'idle' | 'saving' | 'saved'>(() => {
    if (parsedId !== null && readDraftCode(parsedId, 'CPP17') !== null) {
      return 'saved';
    }
    return 'idle';
  });
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [consoleOpen, setConsoleOpen] = useState(true);
  const [consoleTab, setConsoleTab] = useState<'sample' | 'verdict'>('sample');
  const [copiedSampleKey, setCopiedSampleKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [judgeState, setJudgeState] = useState<ActiveJudgeState | null>(null);
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);

  const watchCleanupRef = useRef<(() => void) | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const draftTimerRef = useRef<number | null>(null);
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
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (draftTimerRef.current !== null) {
        window.clearTimeout(draftTimerRef.current);
      }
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
    setCopiedSampleKey(null);

    if (parsedId === null) {
      setProblem(null);
      setLoading(false);
      setLoadError('ID bài toán không hợp lệ.');
      return;
    }

    const saved = readDraftCode(parsedId, language);
    setCode(saved ?? getLanguageConfig(language).starterCode);
    setDraftSaveStatus(saved !== null ? 'saved' : 'idle');
    void fetchProblem(parsedId);
  }, [parsedId, fetchProblem, stopWatching]);

  const handleCodeChange = (nextCode: string) => {
    setCode(nextCode);
    if (validationError) {
      setValidationError(null);
    }
    if (parsedId !== null) {
      setDraftSaveStatus('saving');
      writeDraftCode(parsedId, language, nextCode);
      if (draftTimerRef.current !== null) {
        window.clearTimeout(draftTimerRef.current);
      }
      draftTimerRef.current = window.setTimeout(() => {
        if (isMountedRef.current) {
          setDraftSaveStatus('saved');
        }
      }, 250);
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
      setDraftSaveStatus('saved');
    } else if (isStarterTemplate(code)) {
      setCode(starterNext);
      setDraftSaveStatus('idle');
    } else {
      setDraftSaveStatus('saved');
    }
    setLanguage(nextLang);
    setValidationError(null);
  };

  const executeResetTemplate = () => {
    const starter = getLanguageConfig(language).starterCode;
    handleCodeChange(starter);
    setResetConfirmOpen(false);
    toast.info('Đã khôi phục mã nguồn mẫu.');
  };

  const handleResetTemplateClick = () => {
    const starter = getLanguageConfig(language).starterCode;
    if (code.trim() === starter.trim()) {
      executeResetTemplate();
      return;
    }
    setResetConfirmOpen(true);
  };

  const handleToggleSampleIo = () => {
    if (consoleOpen && consoleTab === 'sample') {
      setConsoleOpen(false);
      return;
    }
    setConsoleTab('sample');
    setConsoleOpen(true);
  };

  const handleCopySample = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      if (!isMountedRef.current) return;
      setCopiedSampleKey(key);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedSampleKey(null);
        }
      }, 2000);
    } catch {
      toast.error('Trình duyệt không cho phép sao chép tự động.');
    }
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

      setConsoleOpen(true);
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
              mascot={null}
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

  const sourceValidation = useMemo(() => validateSourceCode(code), [code]);
  const submitDisabled = submitting || !problem || !sourceValidation.valid;
  const disabledSubmitReason = useMemo(() => {
    if (submitting) return 'Đang gửi bài nộp lên hệ thống...';
    if (!problem) return 'Đang chờ tải dữ liệu bài toán.';
    if (!sourceValidation.valid) return sourceValidation.error ?? 'Mã nguồn không hợp lệ.';
    return null;
  }, [submitting, problem, sourceValidation]);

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

          <Button type="button" variant="ghost" size="sm" onClick={handleResetTemplateClick}>
            <RotateCcw aria-hidden="true" data-icon="inline-start" />
            Đặt lại mã mẫu
          </Button>

          <span
            role="status"
            data-testid="draft-save-status"
            className="text-xs text-ink-muted"
          >
            {draftSaveStatus === 'saving'
              ? 'Đang lưu...'
              : draftSaveStatus === 'saved'
                ? 'Đã lưu cục bộ'
                : 'Tự động lưu cục bộ'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant={consoleOpen && consoleTab === 'sample' ? 'secondary' : 'outline'}
            size="sm"
            aria-expanded={consoleOpen && consoleTab === 'sample'}
            onClick={handleToggleSampleIo}
          >
            <FileCode2 aria-hidden="true" data-icon="inline-start" />
            Sample I/O
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                className="inline-flex"
                tabIndex={submitDisabled ? 0 : undefined}
              >
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleSubmit()}
                  disabled={submitDisabled}
                >
                  <Send aria-hidden="true" data-icon="inline-start" />
                  {submitting ? 'Đang gửi...' : 'Nộp bài'}
                </Button>
              </span>
            </TooltipTrigger>
            {disabledSubmitReason ? (
              <TooltipContent>{disabledSubmitReason}</TooltipContent>
            ) : null}
          </Tooltip>
        </div>
      </div>

      {!sourceValidation.valid && problem ? (
        <div
          role="status"
          data-testid="source-validation-hint"
          className="border-b border-warning/30 bg-warning/10 px-3 py-1.5 text-xs text-warning"
        >
          {sourceValidation.error}
        </div>
      ) : null}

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
        <div className="flex items-center justify-between gap-2">
          <TabsList className="w-fit">
            <TabsTrigger value="sample">Sample I/O</TabsTrigger>
            <TabsTrigger value="verdict">Kết quả chấm</TabsTrigger>
          </TabsList>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setConsoleOpen(false)}
          >
            Thu gọn
          </Button>
        </div>

        <TabsContent value="sample" className="mt-0 flex flex-col gap-3">
          <div className="flex items-start gap-2 rounded-md border border-border-subtle bg-surface px-3 py-2 text-xs text-ink-secondary">
            <Info className="mt-0.5 size-3.5 shrink-0 text-info" aria-hidden="true" />
            <span>
              Hệ thống chấm trực tiếp toàn bộ test case trên sandbox go-judge khi bạn bấm{' '}
              <strong className="font-semibold text-ink-primary">Nộp bài</strong> (không có chế độ chạy thử riêng từng mẫu).
            </span>
          </div>

          {sampleCases.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              {sampleCases.map((sample, idx) => {
                const inputKey = `input-${sample.id}-${idx}`;
                const outputKey = `output-${sample.id}-${idx}`;
                const inputCopied = copiedSampleKey === inputKey;
                const outputCopied = copiedSampleKey === outputKey;

                return (
                  <div
                    key={`${sample.id}-${idx}`}
                    className="grid grid-cols-1 gap-2 sm:grid-cols-2"
                  >
                    <div className="rounded-md border border-border-subtle bg-surface p-2.5">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-ink-muted">
                          Sample Input {sampleCases.length > 1 ? `#${idx + 1}` : ''}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-xs"
                          aria-label={`Sao chép Sample Input #${idx + 1}`}
                          onClick={() => void handleCopySample(inputKey, sample.inputData)}
                        >
                          {inputCopied ? (
                            <>
                              <Check className="size-3 text-success" aria-hidden="true" />
                              <span>Đã chép</span>
                            </>
                          ) : (
                            <>
                              <Copy className="size-3" aria-hidden="true" />
                              <span>Sao chép</span>
                            </>
                          )}
                        </Button>
                      </div>
                      <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-app p-2 font-mono text-xs text-ink-primary">
                        {sample.inputData}
                      </pre>
                    </div>

                    <div className="rounded-md border border-border-subtle bg-surface p-2.5">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-ink-muted">
                          Expected Output {sampleCases.length > 1 ? `#${idx + 1}` : ''}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-xs"
                          aria-label={`Sao chép Expected Output #${idx + 1}`}
                          onClick={() =>
                            void handleCopySample(outputKey, sample.expectedOutput)
                          }
                        >
                          {outputCopied ? (
                            <>
                              <Check className="size-3 text-success" aria-hidden="true" />
                              <span>Đã chép</span>
                            </>
                          ) : (
                            <>
                              <Copy className="size-3" aria-hidden="true" />
                              <span>Sao chép</span>
                            </>
                          )}
                        </Button>
                      </div>
                      <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-app p-2 font-mono text-xs text-ink-primary">
                        {sample.expectedOutput}
                      </pre>
                    </div>
                  </div>
                );
              })}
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
    <TooltipProvider delayDuration={250}>
      <WorkspaceShell
        leftSlot={headerLeft}
        centerSlot={headerCenter}
      >
        {parsedId === null ? (
          <div className="flex h-full items-center justify-center p-6">
            <ErrorState
              mascot={null}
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
                hideSecondary={!consoleOpen}
                primary={editorPane}
                secondary={consolePane}
              />
            }
          />
        )}
      </WorkspaceShell>

      <Dialog open={resetConfirmOpen} onOpenChange={setResetConfirmOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Xác nhận đặt lại mã mẫu?</DialogTitle>
            <DialogDescription>
              Mã nguồn bạn đang chỉnh sửa cho ngôn ngữ {getLanguageConfig(language).label} sẽ bị thay thế bằng khung mẫu mặc định.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setResetConfirmOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={executeResetTemplate}
            >
              Xác nhận đặt lại
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  );
}
