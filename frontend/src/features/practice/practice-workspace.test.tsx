import { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { httpClient } from '@/core/api/httpClient';
import { ACCESS_TOKEN_STORAGE_KEY, AuthProvider } from '@/core/auth';
import { ThemeProvider } from '@/core/theme/ThemeProvider';
import type {
  AuthUser,
  CreateSubmissionResponse,
  PageResponse,
  ProblemDetail,
  SubmissionDetail,
  SubmissionSummary,
} from '@/core/types/api';
import { Toaster } from '@/shared/ui';

const stompTracker = {
  activatedCount: 0,
  deactivatedCount: 0,
  lastBrokerUrl: '',
  lastCallback: null as ((frame: { body: string }) => void) | null,
  lastOnConnect: null as (() => void) | null,
};

vi.mock('@monaco-editor/react', () => ({
  default: ({
    value,
    onChange,
  }: {
    value?: string;
    onChange?: (val: string | undefined) => void;
  }) => (
    <textarea
      aria-label="Code editor"
      value={value ?? ''}
      onChange={(e) => onChange?.(e.target.value)}
    />
  ),
  loader: {
    config: vi.fn(),
  },
}));

vi.mock('monaco-editor', () => ({
  default: {},
}));

vi.mock('monaco-editor/editor/editor.worker?worker', () => ({
  default: class MockMonacoWorker {},
}));

vi.mock('@stomp/stompjs', () => ({
  Client: class MockStompClient {
    onConnect?: () => void;
    onStompError?: () => void;
    onWebSocketError?: () => void;
    constructor(opts?: { brokerURL?: string; onConnect?: () => void }) {
      stompTracker.lastBrokerUrl = opts?.brokerURL ?? '';
      this.onConnect = opts?.onConnect;
      stompTracker.lastOnConnect = opts?.onConnect ?? null;
    }
    activate() {
      stompTracker.activatedCount += 1;
    }
    subscribe(_dest: string, cb: (frame: { body: string }) => void) {
      stompTracker.lastCallback = cb;
      return { unsubscribe: vi.fn() };
    }
    async deactivate() {
      stompTracker.deactivatedCount += 1;
    }
  },
}));

import { PracticeWorkspacePage } from './PracticeRoutes';
import {
  normalizeWsUrl,
  parseSubmissionStompMessage,
} from './submissionRealtime';

const CODER_USER: AuthUser = {
  id: 7,
  username: 'quang_fe',
  displayName: 'Quang Nguyen',
  role: 'CODER',
  eloRating: 1520,
  rankTitle: 'Specialist',
};

const SAMPLE_PROBLEM_DETAIL: ProblemDetail = {
  id: 1,
  slug: 'two-sum',
  title: 'Two Sum Arena',
  description: 'Cho mảng số nguyên và target, hãy tìm 2 chỉ số có tổng bằng target.',
  inputFormat: 'Dòng 1 gồm n và target. Dòng 2 gồm n số nguyên.',
  outputFormat: 'In ra 2 chỉ số i j (0-indexed).',
  constraintsText: '2 <= n <= 10^5',
  sampleInput: '4 9\n2 7 11 15',
  sampleOutput: '0 1',
  difficulty: 'EASY',
  eloDifficulty: 900,
  tags: 'array,hash-table',
  timeLimitMs: 1000,
  memoryLimitMb: 256,
  status: 'PUBLISHED',
  authorId: 2,
  approvedBy: 1,
  approvedAt: '2026-11-01T10:00:00Z',
  createdAt: '2026-11-01T09:00:00Z',
  updatedAt: '2026-11-01T10:00:00Z',
  sampleTestCases: [
    {
      id: 11,
      orderIndex: 1,
      inputData: '4 9\n2 7 11 15',
      expectedOutput: '0 1',
      isSample: true,
      points: 0,
    },
  ],
};

function renderWorkspace(initialEntry: string) {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Toaster />
          <Routes>
            <Route path="/practice/solve/:problemId" element={<PracticeWorkspacePage />} />
            <Route path="/practice" element={<div data-testid="practice-list">List</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

describe('Practice Workspace (Split-Screen, Monaco, Run Sample, Realtime Verdict & History)', () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, 'jwt-workspace-test');
    localStorage.setItem('codearena.auth.user', JSON.stringify(CODER_USER));
    stompTracker.activatedCount = 0;
    stompTracker.deactivatedCount = 0;
    stompTracker.lastBrokerUrl = '';
    stompTracker.lastCallback = null;
    stompTracker.lastOnConnect = null;
  });

  afterEach(() => {
    vi.useRealTimers();
    httpClient.defaults.adapter = originalAdapter;
    localStorage.clear();
  });

  it('renders single-header WorkspaceShell with problem limits, constraints, sample I/O, and switches/persists language drafts', async () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/problems/1') {
        return { data: SAMPLE_PROBLEM_DETAIL, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    const { unmount } = renderWorkspace('/practice/solve/1');

    expect(await screen.findByText('Two Sum Arena')).toBeInTheDocument();
    expect(screen.getByTestId('workspace-shell')).toBeInTheDocument();
    expect(document.querySelectorAll('header')).toHaveLength(1);
    expect(screen.getAllByText(/1000 ms/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/256 MB/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/2 <= n <= 10\^5/)).toBeInTheDocument();
    expect(screen.getAllByText(/2 7 11 15/).length).toBeGreaterThanOrEqual(1);

    const editor = screen.getByLabelText('Code editor') as HTMLTextAreaElement;
    expect(editor.value).toContain('#include');

    // Switch to PYTHON3 -> updates template automatically while untouched
    const langSelect = screen.getByLabelText(/ngôn ngữ/i);
    fireEvent.change(langSelect, { target: { value: 'PYTHON3' } });
    expect((screen.getByLabelText('Code editor') as HTMLTextAreaElement).value).toContain(
      'def solve'
    );

    // Edit draft & verify localStorage persistence across remount
    fireEvent.change(screen.getByLabelText('Code editor'), {
      target: { value: 'print("saved python draft")' },
    });
    unmount();

    renderWorkspace('/practice/solve/1');
    expect(await screen.findByText('Two Sum Arena')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/ngôn ngữ/i), { target: { value: 'PYTHON3' } });
    expect((screen.getByLabelText('Code editor') as HTMLTextAreaElement).value).toBe(
      'print("saved python draft")'
    );
  });

  it('rejects empty code and >65536 UTF-8 bytes client-side, and Run Sample stays zero-network with toast.info', async () => {
    let submissionPosts = 0;
    let totalCallsAfterLoad = 0;
    let problemLoaded = false;

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (problemLoaded) {
        totalCallsAfterLoad += 1;
      }
      if (config.url === '/problems/1') {
        problemLoaded = true;
        return { data: SAMPLE_PROBLEM_DETAIL, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      if (config.url === '/submissions') {
        submissionPosts += 1;
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    renderWorkspace('/practice/solve/1');
    expect(await screen.findByText('Two Sum Arena')).toBeInTheDocument();

    const editor = screen.getByLabelText('Code editor');

    // 1. Empty code rejected
    fireEvent.change(editor, { target: { value: '   \n  ' } });
    fireEvent.click(screen.getByRole('button', { name: /nộp bài/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/không được để trống/i);
    expect(submissionPosts).toBe(0);

    // 2. Multi-byte UTF-8 > 65536 bytes ('á' = 2 bytes * 40000 = 80000 bytes, chars < 65536!)
    fireEvent.change(editor, { target: { value: 'á'.repeat(40000) } });
    fireEvent.click(screen.getByRole('button', { name: /nộp bài/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/64\s*kb|65,?536/i);
    expect(submissionPosts).toBe(0);

    // 3. Valid code + Run Sample -> zero network calls, focuses Sample I/O, shows toast.info
    fireEvent.change(editor, { target: { value: 'int main() { return 0; }' } });
    totalCallsAfterLoad = 0;
    fireEvent.click(screen.getByRole('button', { name: /run sample/i }));

    expect(
      (await screen.findAllByText(/chưa có api chạy thử sample/i)).length
    ).toBeGreaterThanOrEqual(1);
    expect(totalCallsAfterLoad).toBe(0);
    expect(screen.getByRole('tab', { name: /sample i\/o/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });

  it('submits code (POST /submissions 202), transitions JudgeProgressBar through polling, shows compileOutput on CE, and cleans up on unmount', async () => {
    let pollStage = 0;
    let simulateCompileError = false;
    let capturedSubmitBody: Record<string, unknown> | null = null;

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const url = config.url ?? '';
      if (url === '/problems/1') {
        return { data: SAMPLE_PROBLEM_DETAIL, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      if (url === '/submissions' && config.method === 'post') {
        capturedSubmitBody = JSON.parse(String(config.data)) as Record<string, unknown>;
        const created: CreateSubmissionResponse = {
          id: simulateCompileError ? 502 : 501,
          userId: 7,
          problemId: 1,
          language: 'CPP17',
          status: 'QUEUED',
          matchId: null,
          contestId: null,
          submittedAt: '2026-12-07T04:15:00Z',
        };
        return { data: created, status: 202, statusText: 'Accepted', headers: new AxiosHeaders(), config };
      }
      if (url === '/submissions/501') {
        pollStage += 1;
        const detail: SubmissionDetail =
          pollStage === 1
            ? {
                id: 501,
                userId: 7,
                problemId: 1,
                language: 'CPP17',
                sourceCode: 'int main(){}',
                status: 'RUNNING',
                verdict: null,
                executionTimeMs: null,
                memoryUsedKb: null,
                passedTestCases: 2,
                totalTestCases: 5,
                compileOutput: null,
                errorMessage: null,
                matchId: null,
                contestId: null,
                submittedAt: '2026-12-07T04:15:00Z',
                judgedAt: null,
              }
            : {
                id: 501,
                userId: 7,
                problemId: 1,
                language: 'CPP17',
                sourceCode: 'int main(){}',
                status: 'COMPLETED',
                verdict: 'ACCEPTED',
                executionTimeMs: 42,
                memoryUsedKb: 2048,
                passedTestCases: 5,
                totalTestCases: 5,
                compileOutput: null,
                errorMessage: null,
                matchId: null,
                contestId: null,
                submittedAt: '2026-12-07T04:15:00Z',
                judgedAt: '2026-12-07T04:15:03Z',
              };
        return { data: detail, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      if (url === '/submissions/502') {
        const detail: SubmissionDetail = {
          id: 502,
          userId: 7,
          problemId: 1,
          language: 'CPP17',
          sourceCode: 'bad code',
          status: 'COMPLETED',
          verdict: 'COMPILATION_ERROR',
          executionTimeMs: null,
          memoryUsedKb: null,
          passedTestCases: 0,
          totalTestCases: 5,
          compileOutput: "main.cpp:3: error: expected ';'",
          errorMessage: null,
          matchId: null,
          contestId: null,
          submittedAt: '2026-12-07T04:16:00Z',
          judgedAt: '2026-12-07T04:16:01Z',
        };
        return { data: detail, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    const { unmount } = renderWorkspace('/practice/solve/1');
    expect(await screen.findByText('Two Sum Arena')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /nộp bài/i }));

    await waitFor(() => {
      expect(capturedSubmitBody).toMatchObject({
        problemId: 1,
        language: 'CPP17',
        matchId: null,
        contestId: null,
      });
    });

    expect(
      (await screen.findAllByText(/Accepted/i, {}, { timeout: 6000 })).length
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/42 ms/i)).toBeInTheDocument();

    // Now test Compilation Error compileOutput display
    simulateCompileError = true;
    fireEvent.click(screen.getByRole('button', { name: /nộp bài/i }));
    expect(
      await screen.findByText(/main\.cpp:3: error: expected ';'/i, {}, { timeout: 6000 })
    ).toBeInTheDocument();

    unmount();
    expect(stompTracker.deactivatedCount).toBeGreaterThanOrEqual(stompTracker.activatedCount);
  }, 15000);

  it('renders SubmissionHistoryPanel tabs (problem vs all) and opens SubmissionSourceDialog with source viewer', async () => {
    const requestedSizes: Array<number | undefined> = [];

    const allSubmissions: SubmissionSummary[] = [
      {
        id: 701,
        problemId: 1,
        problemTitle: 'Two Sum Arena',
        language: 'CPP17',
        status: 'COMPLETED',
        verdict: 'ACCEPTED',
        executionTimeMs: 36,
        memoryUsedKb: 1800,
        matchId: null,
        contestId: null,
        submittedAt: '2026-12-07T03:00:00Z',
      },
      {
        id: 702,
        problemId: 2,
        problemTitle: 'Dijkstra Express',
        language: 'PYTHON3',
        status: 'COMPLETED',
        verdict: 'WRONG_ANSWER',
        executionTimeMs: 120,
        memoryUsedKb: 4096,
        matchId: null,
        contestId: null,
        submittedAt: '2026-12-07T02:00:00Z',
      },
    ];

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const url = config.url ?? '';
      if (url === '/problems/1') {
        return { data: SAMPLE_PROBLEM_DETAIL, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      if (url === '/submissions/me') {
        const size = Number((config.params as { size?: number } | undefined)?.size ?? 20);
        requestedSizes.push(size);
        const pageData: PageResponse<SubmissionSummary> = {
          content: allSubmissions,
          page: 0,
          size,
          totalElements: allSubmissions.length,
          totalPages: 1,
        };
        return { data: pageData, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      if (url === '/submissions/701') {
        const detail: SubmissionDetail = {
          id: 701,
          userId: 7,
          problemId: 1,
          language: 'CPP17',
          sourceCode: '#include <iostream>\nint main() { std::cout << "0 1"; }',
          status: 'COMPLETED',
          verdict: 'ACCEPTED',
          executionTimeMs: 36,
          memoryUsedKb: 1800,
          passedTestCases: 5,
          totalTestCases: 5,
          compileOutput: null,
          errorMessage: null,
          matchId: null,
          contestId: null,
          submittedAt: '2026-12-07T03:00:00Z',
          judgedAt: '2026-12-07T03:00:02Z',
        };
        return { data: detail, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    renderWorkspace('/practice/solve/1');
    expect(await screen.findByText('Two Sum Arena')).toBeInTheDocument();

    const historyTab = screen.getByRole('tab', { name: /lịch sử nộp bài/i });
    fireEvent.mouseDown(historyTab, { button: 0 });
    fireEvent.click(historyTab);

    // "Bài này" tab requests size=100 and filters problemId=1 only
    await waitFor(() => {
      expect(requestedSizes).toContain(100);
    });
    expect(await screen.findByText('#701')).toBeInTheDocument();
    expect(screen.queryByText('#702')).not.toBeInTheDocument();

    // Switch to "Tất cả bài" -> requests size=20 and shows both
    fireEvent.click(screen.getByRole('button', { name: /tất cả bài/i }));
    await waitFor(() => {
      expect(requestedSizes).toContain(20);
    });
    expect(await screen.findByText('#702')).toBeInTheDocument();

    // Open row #701 via keyboard Enter -> opens SubmissionSourceDialog
    const row = screen.getByText('#701').closest('tr')!;
    fireEvent.keyDown(row, { key: 'Enter' });
    expect(await screen.findByText(/std::cout << "0 1"/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sao chép mã nguồn/i })).toBeInTheDocument();
  });

  it('shows ErrorState inside WorkspaceShell with zero /problems API calls for invalid problemId', async () => {
    let problemCalls = 0;
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if ((config.url ?? '').startsWith('/problems')) {
        problemCalls += 1;
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    renderWorkspace('/practice/solve/abc');

    expect(screen.getByTestId('workspace-shell')).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent(/id bài toán không hợp lệ/i);
    expect(problemCalls).toBe(0);
  });

  it('normalizes wsUrl, unwraps STOMP envelope (§9.1), hydrates compileOutput on terminal error, and stops timers', async () => {
    expect(normalizeWsUrl('http://localhost:8080/ws')).toBe('ws://localhost:8080/ws');
    expect(normalizeWsUrl('https://arena.dev/ws')).toBe('wss://arena.dev/ws');

    const parsed = parseSubmissionStompMessage(
      JSON.stringify({
        type: 'SUBMISSION_COMPLETED',
        serverTime: '2026-12-07T04:30:00Z',
        data: {
          submissionId: 610,
          status: 'COMPLETED',
          verdict: 'ACCEPTED',
          executionTimeMs: 45,
          memoryUsedKb: 3200,
          passedTestCases: 10,
          totalTestCases: 10,
        },
      }),
      610
    );
    expect(parsed).toMatchObject({
      id: 610,
      status: 'COMPLETED',
      verdict: 'ACCEPTED',
      executionTimeMs: 45,
      memoryUsedKb: 3200,
      passedTestCases: 10,
      totalTestCases: 10,
    });

    let hydrateCalls = 0;
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const url = config.url ?? '';
      if (url === '/problems/1') {
        return { data: SAMPLE_PROBLEM_DETAIL, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      if (url === '/submissions' && config.method === 'post') {
        const created: CreateSubmissionResponse = {
          id: 611,
          userId: 7,
          problemId: 1,
          language: 'CPP17',
          status: 'QUEUED',
          matchId: null,
          contestId: null,
          submittedAt: '2026-12-07T04:30:00Z',
        };
        return { data: created, status: 202, statusText: 'Accepted', headers: new AxiosHeaders(), config };
      }
      if (url === '/submissions/611') {
        hydrateCalls += 1;
        const detail: SubmissionDetail = {
          id: 611,
          userId: 7,
          problemId: 1,
          language: 'CPP17',
          sourceCode: 'broken()',
          status: 'COMPLETED',
          verdict: 'COMPILATION_ERROR',
          executionTimeMs: null,
          memoryUsedKb: null,
          passedTestCases: 0,
          totalTestCases: 10,
          compileOutput: "stomp-hydrated.cpp:1: error: 'broken' was not declared",
          errorMessage: null,
          matchId: null,
          contestId: null,
          submittedAt: '2026-12-07T04:30:00Z',
          judgedAt: '2026-12-07T04:30:01Z',
        };
        return { data: detail, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    renderWorkspace('/practice/solve/1');
    expect(await screen.findByText('Two Sum Arena')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /nộp bài/i }));
    await waitFor(() => {
      expect(stompTracker.activatedCount).toBe(1);
    });
    expect(stompTracker.lastBrokerUrl).toMatch(/^ws:\/\//);

    // Connect STOMP and emit contract §9.1 SUBMISSION_COMPLETED without compileOutput
    stompTracker.lastOnConnect?.();
    stompTracker.lastCallback?.({
      body: JSON.stringify({
        type: 'SUBMISSION_COMPLETED',
        serverTime: '2026-12-07T04:30:01Z',
        data: {
          submissionId: 611,
          status: 'COMPLETED',
          verdict: 'COMPILATION_ERROR',
          passedTestCases: 0,
          totalTestCases: 10,
        },
      }),
    });

    expect(
      await screen.findByText(/stomp-hydrated\.cpp:1: error/i)
    ).toBeInTheDocument();
    expect(hydrateCalls).toBe(1);
    expect(stompTracker.deactivatedCount).toBeGreaterThanOrEqual(1);
  });

  it('does not leak watchSubmission timers when unmounted while POST /submissions is in-flight', async () => {
    let resolvePost!: (val: unknown) => void;
    const postPromise = new Promise((resolve) => {
      resolvePost = resolve;
    });

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const url = config.url ?? '';
      if (url === '/problems/1') {
        return { data: SAMPLE_PROBLEM_DETAIL, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
      }
      if (url === '/submissions' && config.method === 'post') {
        const res = await postPromise;
        return { data: res, status: 202, statusText: 'Accepted', headers: new AxiosHeaders(), config };
      }
      return { data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    };

    const { unmount } = renderWorkspace('/practice/solve/1');
    expect(await screen.findByText('Two Sum Arena')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /nộp bài/i }));
    unmount();

    resolvePost({
      id: 999,
      userId: 7,
      problemId: 1,
      language: 'CPP17',
      status: 'QUEUED',
      matchId: null,
      contestId: null,
      submittedAt: '2026-12-07T04:31:00Z',
    });

    await new Promise((r) => setTimeout(r, 30));
    expect(stompTracker.activatedCount).toBe(0);
  });
});
