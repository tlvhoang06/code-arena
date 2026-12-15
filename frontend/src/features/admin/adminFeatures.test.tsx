import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { httpClient } from '@/core/api/httpClient';
import { ACCESS_TOKEN_STORAGE_KEY, AuthProvider } from '@/core/auth';
import { ThemeProvider } from '@/core/theme/ThemeProvider';
import type {
  AddTestCasesResponse,
  AdminProblemSummary,
  AuthUser,
  PageResponse,
  ProblemDetail,
  PublicUserProfile,
  SetterProblemSummary,
  UpdateProblemStatusResponse,
  UpdateUserLockResponse,
} from '@/core/types/api';
import { AdminAppRoutes, SetterAppRoutes } from './AdminRoutes';

const OS_EMOJI_PATTERN = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

const SETTER_USER: AuthUser = {
  id: 2,
  username: 'setter_1',
  displayName: 'Setter One',
  role: 'SETTER',
  eloRating: 1600,
  rankTitle: 'Specialist',
};

const ADMIN_USER: AuthUser = {
  id: 1,
  username: 'admin_1',
  displayName: 'System Admin',
  role: 'ADMIN',
  eloRating: 1500,
  rankTitle: 'Expert',
};

function okResponse<T>(data: T, config: InternalAxiosRequestConfig, status = 200) {
  return {
    data,
    status,
    statusText: 'OK',
    headers: new AxiosHeaders(),
    config,
  };
}

function apiError(
  config: InternalAxiosRequestConfig,
  status: number,
  message: string,
  error = 'Conflict'
) {
  return new AxiosError(message, AxiosError.ERR_BAD_REQUEST, config, undefined, {
    data: {
      timestamp: '2026-12-10T14:00:00Z',
      status,
      error,
      message,
      path: config.url ?? '',
    },
    status,
    statusText: error,
    headers: new AxiosHeaders(),
    config,
  });
}

function activateTab(tabElement: HTMLElement) {
  fireEvent.mouseDown(tabElement, { button: 0, ctrlKey: false });
  fireEvent.click(tabElement);
}

const SAMPLE_SETTER_PROBLEMS: SetterProblemSummary[] = [
  {
    id: 1,
    slug: 'two-sum-draft',
    title: 'Two Sum Draft',
    difficulty: 'EASY',
    eloDifficulty: 900,
    tags: 'array,hash-table',
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    status: 'DRAFT',
    authorId: 2,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-09T10:00:00Z',
    testCaseCount: 3,
  },
  {
    id: 2,
    slug: 'dijkstra-published',
    title: 'Dijkstra Shortest Path',
    difficulty: 'HARD',
    eloDifficulty: 1850,
    tags: 'graph',
    timeLimitMs: 2000,
    memoryLimitMb: 256,
    status: 'PUBLISHED',
    authorId: 2,
    createdAt: '2026-11-20T10:00:00Z',
    updatedAt: '2026-12-05T10:00:00Z',
    testCaseCount: 10,
  },
];

const SAMPLE_PROBLEM_DETAIL: ProblemDetail = {
  id: 1,
  slug: 'two-sum-draft',
  title: 'Two Sum Draft',
  description: 'Find two numbers that sum up to target.',
  inputFormat: 'n target then array',
  outputFormat: 'two indices',
  constraintsText: '2 <= n <= 10^5',
  sampleInput: '4 9\n2 7 11 15',
  sampleOutput: '0 1',
  difficulty: 'EASY',
  eloDifficulty: 900,
  tags: 'array,hash-table',
  timeLimitMs: 1000,
  memoryLimitMb: 256,
  status: 'DRAFT',
  authorId: 2,
  approvedBy: null,
  approvedAt: null,
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-09T10:00:00Z',
  sampleTestCases: [
    {
      id: 101,
      orderIndex: 1,
      inputData: '4 9\n2 7 11 15',
      expectedOutput: '0 1',
      isSample: true,
      points: 10,
    },
  ],
};

const SAMPLE_ADMIN_QUEUE: AdminProblemSummary[] = [
  {
    id: 10,
    slug: 'knapsack-review',
    title: 'Knapsack Review Item',
    difficulty: 'MEDIUM',
    eloDifficulty: 1500,
    status: 'PENDING_REVIEW',
    authorId: 2,
    authorDisplayName: 'Setter One',
    testCaseCount: 6,
    createdAt: '2026-12-08T08:00:00Z',
    updatedAt: '2026-12-08T09:00:00Z',
  },
  {
    id: 11,
    slug: 'draft-not-submitted',
    title: 'Draft Should Not Moderate',
    difficulty: 'EASY',
    eloDifficulty: 900,
    status: 'DRAFT',
    authorId: 2,
    authorDisplayName: 'Setter One',
    testCaseCount: 1,
    createdAt: '2026-12-08T08:30:00Z',
    updatedAt: '2026-12-08T09:30:00Z',
  },
];

const SAMPLE_USER_PROFILE: PublicUserProfile = {
  id: 4,
  username: 'coder_a',
  displayName: 'Coder Alpha',
  avatarUrl: null,
  role: 'CODER',
  eloRating: 1280,
  rankTitle: 'Apprentice',
  winsCount: 4,
  lossesCount: 2,
  drawsCount: 1,
  createdAt: '2026-11-01T00:00:00Z',
  recentMatches: [],
};

const ADMIN_PUBLIC_PROFILE: PublicUserProfile = {
  id: 1,
  username: 'admin_1',
  displayName: 'System Admin',
  avatarUrl: null,
  role: 'ADMIN',
  eloRating: 1500,
  rankTitle: 'Expert',
  winsCount: 0,
  lossesCount: 0,
  drawsCount: 0,
  createdAt: '2026-11-01T00:00:00Z',
  recentMatches: [],
};

function renderWithProviders(initialEntry: string) {
  localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, 'valid-jwt-token');
  return render(
    <ThemeProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/setter/*" element={<SetterAppRoutes />} />
            <Route path="/admin/*" element={<AdminAppRoutes />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

describe('Setter & Admin workspace features', () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.setAttribute('data-theme', 'dark');
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
    localStorage.clear();
  });

  it('SetterDashboardPage renders problems, filters by status, and submits DRAFT for review', async () => {
    const mineCalls: Array<Record<string, unknown>> = [];
    const submitReviewMock = vi.fn();

    httpClient.defaults.adapter = async (config) => {
      const url = config.url ?? '';
      if (url === '/users/me') {
        return okResponse(SETTER_USER, config);
      }
      if (url === '/problems/mine') {
        mineCalls.push((config.params ?? {}) as Record<string, unknown>);
        const statusParam = (config.params as Record<string, string> | undefined)?.status;
        const filtered = statusParam
          ? SAMPLE_SETTER_PROBLEMS.filter((p) => p.status === statusParam)
          : SAMPLE_SETTER_PROBLEMS;
        const pageData: PageResponse<SetterProblemSummary> = {
          content: filtered,
          page: 0,
          size: 15,
          totalElements: filtered.length,
          totalPages: 1,
        };
        return okResponse(pageData, config);
      }

      if (url === '/problems/1/submit-review' && config.method === 'post') {
        submitReviewMock();
        return okResponse(
          {
            id: 1,
            slug: 'two-sum-draft',
            status: 'PENDING_REVIEW',
            updatedAt: '2026-12-10T14:00:00Z',
          },
          config
        );
      }

      throw apiError(config, 404, `Unexpected ${config.method} ${url}`, 'Not Found');
    };

    const { container } = renderWithProviders('/setter');

    expect(await screen.findByText('Two Sum Draft')).toBeInTheDocument();
    expect(screen.getByText('Dijkstra Shortest Path')).toBeInTheDocument();
    expect(OS_EMOJI_PATTERN.test(container.textContent ?? '')).toBe(false);

    // Filter by DRAFT
    fireEvent.click(screen.getByRole('button', { name: 'DRAFT' }));
    await waitFor(() => {
      expect(mineCalls.some((p) => p.status === 'DRAFT')).toBe(true);
    });
    expect(screen.queryByText('Dijkstra Shortest Path')).not.toBeInTheDocument();

    // Open review confirmation dialog & confirm
    fireEvent.click(await screen.findByRole('button', { name: 'Gửi duyệt' }));
    expect(await screen.findByText('Gửi đề bài lên Admin kiểm duyệt?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận gửi duyệt' }));
    await waitFor(() => expect(submitReviewMock).toHaveBeenCalledTimes(1));
  });

  it('ProblemStudioPage creates DRAFT problem with auto-slug, preserves editorial on redirect, and catches 409', async () => {
    let shouldConflict = true;
    const createMock = vi.fn();
    const getMock = vi.fn();

    httpClient.defaults.adapter = async (config) => {
      const url = config.url ?? '';
      if (url === '/users/me') {
        return okResponse(SETTER_USER, config);
      }
      if (url === '/problems' && config.method === 'post') {
        createMock(JSON.parse(String(config.data)));
        if (shouldConflict) {
          throw apiError(config, 409, 'Slug already exists');
        }
        return okResponse(SAMPLE_PROBLEM_DETAIL, config, 201);
      }

      if (url === '/problems/1' && config.method === 'get') {
        getMock();
        return okResponse(SAMPLE_PROBLEM_DETAIL, config);
      }

      throw apiError(config, 404, `Unexpected ${url}`, 'Not Found');
    };

    renderWithProviders('/setter/new');

    fireEvent.change(screen.getByLabelText('Tiêu đề bài toán *'), {
      target: { value: 'Hai Tổng Mảng' },
    });
    expect(screen.getByLabelText('Slug định danh *')).toHaveValue('hai-tong-mang');

    fireEvent.change(screen.getByLabelText('Mô tả đề bài (Markdown) *'), {
      target: { value: 'Tìm 2 phần tử có tổng bằng K.' },
    });

    activateTab(screen.getByRole('tab', { name: /Editorial & Gợi ý/i }));
    fireEvent.change(screen.getByLabelText(/Lời giải chi tiết/i), {
      target: { value: 'Dùng HashMap O(n)' },
    });

    activateTab(screen.getByRole('tab', { name: /Đề bài & Giới hạn/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));

    expect(
      await screen.findByText('Slug này đã tồn tại trên hệ thống (409). Hãy chọn slug khác.')
    ).toBeInTheDocument();

    shouldConflict = false;
    fireEvent.change(screen.getByLabelText('Slug định danh *'), {
      target: { value: 'two-sum-draft' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole('heading', { name: 'Two Sum Draft' })).toBeInTheDocument();
    expect(getMock).not.toHaveBeenCalled();

    activateTab(screen.getByRole('tab', { name: /Editorial & Gợi ý/i }));
    expect(screen.getByLabelText(/Lời giải chi tiết/i)).toHaveValue('Dùng HashMap O(n)');
  });

  it('ProblemStudioPage edit mode omits untouched editorial on PUT, preserves samples, and keeps unsaved edits across async test upload', async () => {
    const putPayloads: Array<Record<string, unknown>> = [];
    const uploadMock = vi.fn();

    httpClient.defaults.adapter = async (config) => {
      const url = config.url ?? '';
      if (url === '/users/me') {
        return okResponse(SETTER_USER, config);
      }
      if (url === '/problems/1' && config.method === 'get') {
        return okResponse(SAMPLE_PROBLEM_DETAIL, config);
      }
      if (url === '/problems/1' && config.method === 'put') {
        const body = JSON.parse(String(config.data)) as Record<string, unknown>;
        putPayloads.push(body);
        const { sampleTestCases: _ignored, ...withoutSamples } = SAMPLE_PROBLEM_DETAIL;
        return okResponse(
          {
            ...withoutSamples,
            title: String(body.title ?? SAMPLE_PROBLEM_DETAIL.title),
          },
          config
        );
      }
      if (url === '/problems/1/testcases' && config.method === 'post') {
        const body = JSON.parse(String(config.data)) as { testCases: Array<unknown> };
        uploadMock(body);
        await new Promise((resolve) => setTimeout(resolve, 35));
        const res: AddTestCasesResponse = {
          problemId: 1,
          addedCount: body.testCases.length,
          testCases: [
            {
              id: 201,
              orderIndex: 2,
              isSample: false,
              points: 10,
              createdAt: '2026-12-10T14:00:00Z',
            },
            {
              id: 202,
              orderIndex: 3,
              isSample: false,
              points: 20,
              createdAt: '2026-12-10T14:00:00Z',
            },
          ],
        };
        return okResponse(res, config, 201);
      }
      throw apiError(config, 404, `Unexpected ${url}`, 'Not Found');
    };

    renderWithProviders('/setter/1');

    expect(await screen.findByRole('heading', { name: 'Two Sum Draft' })).toBeInTheDocument();

    // Edit title without touching Editorial tab -> PUT must omit `editorial` & retain sample test cases
    const titleInput = screen.getByLabelText('Tiêu đề bài toán *');
    fireEvent.change(titleInput, { target: { value: 'Two Sum Edited' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

    await waitFor(() => expect(putPayloads).toHaveLength(1));
    expect(Object.prototype.hasOwnProperty.call(putPayloads[0], 'editorial')).toBe(false);

    // Edit description unsaved, switch to Test Cases tab, upload delayed batch
    fireEvent.change(screen.getByLabelText('Mô tả đề bài (Markdown) *'), {
      target: { value: 'Unsaved edited description' },
    });

    activateTab(screen.getByRole('tab', { name: /Bộ Test Case/i }));
    expect(await screen.findByText('Sample #1')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Thêm dòng test' }));

    const orderInputs = screen.getAllByLabelText('Order Index');
    fireEvent.change(orderInputs[1], { target: { value: '2' } });

    const outputTextareas = screen.getAllByLabelText('Expected Output *');
    fireEvent.change(outputTextareas[0], { target: { value: '0 1' } });
    fireEvent.change(outputTextareas[1], { target: { value: '1 2' } });

    fireEvent.click(screen.getByRole('button', { name: /Upload batch \(2 test\)/i }));
    expect(
      await screen.findByText(/Trùng orderIndex 2 ngay trong batch hiện tại/i)
    ).toBeInTheDocument();
    expect(uploadMock).not.toHaveBeenCalled();

    fireEvent.change(orderInputs[1], { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: /Upload batch \(2 test\)/i }));

    await waitFor(() => expect(uploadMock).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/Đã thêm/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Order Index')).toHaveValue(4);

    // Unsaved edits in statement tab must still be preserved after upload refresh!
    activateTab(screen.getByRole('tab', { name: /Đề bài & Giới hạn/i }));
    expect(screen.getByLabelText('Mô tả đề bài (Markdown) *')).toHaveValue(
      'Unsaved edited description'
    );
  });

  it('ProblemStudioPage loads editorial, testCaseCount, and maxOrderIndex when author metadata is present', async () => {
    httpClient.defaults.adapter = async (config) => {
      const url = config.url ?? '';
      if (url === '/users/me') {
        return okResponse(SETTER_USER, config);
      }
      if (url === '/problems/1' && config.method === 'get') {
        return okResponse(
          {
            ...SAMPLE_PROBLEM_DETAIL,
            editorial: 'Author-only editorial from BE',
            testCaseCount: 10,
            maxOrderIndex: 10,
          },
          config
        );
      }
      throw apiError(config, 404, `Unexpected ${url}`, 'Not Found');
    };

    renderWithProviders('/setter/1');

    expect(await screen.findByText(/Đã có 10 test case \(1 sample\)/i)).toBeInTheDocument();

    activateTab(screen.getByRole('tab', { name: /Editorial & Gợi ý/i }));
    expect(screen.getByLabelText(/Lời giải chi tiết/i)).toHaveValue(
      'Author-only editorial from BE'
    );

    activateTab(screen.getByRole('tab', { name: /Bộ Test Case/i }));
    expect(screen.getByLabelText('Order Index')).toHaveValue(11);
  });

  it('AdminConsolePage enforces transition rules, avoids stale inspect race, and prevents self-lock', async () => {
    const approveMock = vi.fn();
    const lockMock = vi.fn();

    httpClient.defaults.adapter = async (config) => {
      const url = config.url ?? '';
      if (url === '/users/me') {
        return okResponse(ADMIN_USER, config);
      }
      if (url === '/admin/problems' && config.method === 'get') {
        const res: PageResponse<AdminProblemSummary> = {
          content: SAMPLE_ADMIN_QUEUE,
          page: 0,
          size: 15,
          totalElements: 2,
          totalPages: 1,
        };
        return okResponse(res, config);
      }
      if (url === '/problems/10' && config.method === 'get') {
        await new Promise((resolve) => setTimeout(resolve, 60));
        return okResponse(
          {
            ...SAMPLE_PROBLEM_DETAIL,
            id: 10,
            slug: 'knapsack-review',
            title: 'Knapsack Review Item',
            description: 'Slow description from problem 10',
            status: 'PENDING_REVIEW',
          },
          config
        );
      }
      if (url === '/problems/11' && config.method === 'get') {
        return okResponse(
          {
            ...SAMPLE_PROBLEM_DETAIL,
            id: 11,
            slug: 'draft-not-submitted',
            title: 'Draft Should Not Moderate',
            description: 'Fast description from draft 11',
            status: 'DRAFT',
          },
          config
        );
      }
      if (url === '/admin/problems/10/status' && config.method === 'patch') {
        approveMock(JSON.parse(String(config.data)));
        const res: UpdateProblemStatusResponse = {
          id: 10,
          slug: 'knapsack-review',
          status: 'PUBLISHED',
          approvedBy: 1,
          approvedAt: '2026-12-10T14:00:00Z',
          updatedAt: '2026-12-10T14:00:00Z',
        };
        return okResponse(res, config);
      }
      if (url === '/users/1/profile' && config.method === 'get') {
        return okResponse(ADMIN_PUBLIC_PROFILE, config);
      }
      if (url === '/users/4/profile' && config.method === 'get') {
        return okResponse(SAMPLE_USER_PROFILE, config);
      }
      if (url === '/admin/users/4/status' && config.method === 'patch') {
        lockMock(JSON.parse(String(config.data)));
        const res: UpdateUserLockResponse = {
          id: 4,
          username: 'coder_a',
          isLocked: true,
          lockedReason: 'Gian lận test',
          updatedAt: '2026-12-10T14:05:00Z',
        };
        return okResponse(res, config);
      }
      throw apiError(config, 404, `Unexpected ${url}`, 'Not Found');
    };

    const { container } = renderWithProviders('/admin');

    expect(await screen.findByText('Knapsack Review Item')).toBeInTheDocument();
    expect(screen.getByText('Draft Should Not Moderate')).toBeInTheDocument();
    expect(OS_EMOJI_PATTERN.test(container.textContent ?? '')).toBe(false);

    // DRAFT row (#11) must NOT show Approve or Hide quick buttons
    const draftRow = screen.getByText('Draft Should Not Moderate').closest('tr')!;
    expect(within(draftRow).queryByRole('button', { name: /Duyệt/i })).not.toBeInTheDocument();
    expect(
      within(draftRow).queryByRole('button', { name: /Ẩn bài/i })
    ).not.toBeInTheDocument();

    // Rapid inspect switch: open slow #10, close, open fast #11 -> #10 late response must NOT overwrite #11!
    const detailButtons = screen.getAllByRole('button', { name: 'Chi tiết' });
    fireEvent.click(detailButtons[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Đóng' }));
    fireEvent.click(detailButtons[1]);

    expect(await screen.findByText('Fast description from draft 11')).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(screen.getByText('Fast description from draft 11')).toBeInTheDocument();
    expect(screen.queryByText('Slow description from problem 10')).not.toBeInTheDocument();
    // Inspect dialog for DRAFT must also have NO Publish/Hide buttons
    expect(screen.queryByRole('button', { name: /Duyệt phát hành/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Từ chối \/ Ẩn/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Đóng' }));

    // Inspect & Approve PENDING_REVIEW problem #10
    fireEvent.click(detailButtons[0]);
    expect(await screen.findByText('Slow description from problem 10')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Duyệt phát hành/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận PUBLISHED' }));

    await waitFor(() =>
      expect(approveMock).toHaveBeenCalledWith({ status: 'PUBLISHED' })
    );

    // Switch to User Moderation Tab: self-lock disabled for Admin #1
    activateTab(screen.getByRole('tab', { name: 'Quản trị tài khoản' }));
    fireEvent.change(screen.getByLabelText('Tra cứu tài khoản theo User ID'), {
      target: { value: '1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tra cứu hồ sơ' }));

    expect(await screen.findByText('System Admin')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Khóa tài khoản' })).toBeDisabled();

    // Lookup user #4 and lock cleanly
    fireEvent.change(screen.getByLabelText('Tra cứu tài khoản theo User ID'), {
      target: { value: '4' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tra cứu hồ sơ' }));

    expect(await screen.findByText('Coder Alpha')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Khóa tài khoản' })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'Khóa tài khoản' }));
    fireEvent.change(screen.getByLabelText('Lý do khóa tài khoản (tùy chọn)'), {
      target: { value: 'Gian lận test' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận khóa' }));

    await waitFor(() =>
      expect(lockMock).toHaveBeenCalledWith({
        isLocked: true,
        lockedReason: 'Gian lận test',
      })
    );
    expect(await screen.findByText(/Nhật ký thao tác trong phiên/i)).toBeInTheDocument();
  });
});
