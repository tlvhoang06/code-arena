import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { httpClient } from '@/core/api/httpClient';
import { ThemeProvider } from '@/core/theme/ThemeProvider';
import type {
  AddTestCasesResponse,
  AdminProblemSummary,
  PageResponse,
  ProblemDetail,
  PublicUserProfile,
  SetterProblemSummary,
  UpdateProblemStatusResponse,
  UpdateUserLockResponse,
} from '@/core/types/api';
import { AdminAppRoutes, SetterAppRoutes } from './AdminRoutes';

const OS_EMOJI_PATTERN = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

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

describe('Setter & Admin workspace features', () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeEach(() => {
    document.documentElement.setAttribute('data-theme', 'dark');
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
  });

  it('SetterDashboardPage renders problems, filters by status, and submits DRAFT for review', async () => {
    const mineCalls: Array<Record<string, unknown>> = [];
    const submitReviewMock = vi.fn();

    httpClient.defaults.adapter = async (config) => {
      const url = config.url ?? '';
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

    const { container } = render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/setter']}>
          <Routes>
            <Route path="/setter/*" element={<SetterAppRoutes />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    );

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
    fireEvent.click(screen.getByRole('button', { name: 'Gửi duyệt' }));
    expect(await screen.findByText('Gửi đề bài lên Admin kiểm duyệt?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận gửi duyệt' }));
    await waitFor(() => expect(submitReviewMock).toHaveBeenCalledTimes(1));
  });

  it('ProblemStudioPage creates DRAFT problem with auto-slug and catches 409 duplicate slug', async () => {
    let shouldConflict = true;
    const createMock = vi.fn();

    httpClient.defaults.adapter = async (config) => {
      const url = config.url ?? '';
      if (url === '/problems' && config.method === 'post') {
        createMock(JSON.parse(String(config.data)));
        if (shouldConflict) {
          throw apiError(config, 409, 'Slug already exists');
        }
        return okResponse(SAMPLE_PROBLEM_DETAIL, config, 201);
      }

      if (url === '/problems/1' && config.method === 'get') {
        return okResponse(SAMPLE_PROBLEM_DETAIL, config);
      }

      throw apiError(config, 404, `Unexpected ${url}`, 'Not Found');
    };

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/setter/new']}>
          <Routes>
            <Route path="/setter/*" element={<SetterAppRoutes />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    );

    fireEvent.change(screen.getByLabelText('Tiêu đề bài toán *'), {
      target: { value: 'Hai Tổng Mảng' },
    });
    expect(screen.getByLabelText('Slug định danh *')).toHaveValue('hai-tong-mang');

    fireEvent.change(screen.getByLabelText('Mô tả đề bài (Markdown) *'), {
      target: { value: 'Tìm 2 phần tử có tổng bằng K.' },
    });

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
  });

  it('ProblemStudioPage edit mode validates duplicate orderIndex and uploads batch test cases', async () => {
    const uploadMock = vi.fn();

    httpClient.defaults.adapter = async (config) => {
      const url = config.url ?? '';
      if (url === '/problems/1' && config.method === 'get') {
        return okResponse(SAMPLE_PROBLEM_DETAIL, config);
      }
      if (url === '/problems/1/testcases' && config.method === 'post') {
        const body = JSON.parse(String(config.data)) as { testCases: Array<unknown> };
        uploadMock(body);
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

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/setter/1']}>
          <Routes>
            <Route path="/setter/*" element={<SetterAppRoutes />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(await screen.findByRole('heading', { name: 'Two Sum Draft' })).toBeInTheDocument();

    activateTab(screen.getByRole('tab', { name: /Bộ Test Case/i }));
    expect(await screen.findByText('Sample #1')).toBeInTheDocument();

    // Add second row, force duplicate orderIndex 2, expect inline guard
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

    // Fix orderIndex to 3 and upload cleanly
    fireEvent.change(orderInputs[1], { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: /Upload batch \(2 test\)/i }));

    await waitFor(() => expect(uploadMock).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/Đã thêm/i)).toBeInTheDocument();
  });

  it('AdminConsolePage approves PENDING_REVIEW problem and locks user account by ID', async () => {
    const approveMock = vi.fn();
    const lockMock = vi.fn();

    httpClient.defaults.adapter = async (config) => {
      const url = config.url ?? '';
      if (url === '/admin/problems' && config.method === 'get') {
        const res: PageResponse<AdminProblemSummary> = {
          content: SAMPLE_ADMIN_QUEUE,
          page: 0,
          size: 15,
          totalElements: 1,
          totalPages: 1,
        };
        return okResponse(res, config);
      }
      if (url === '/problems/10' && config.method === 'get') {
        return okResponse(
          {
            ...SAMPLE_PROBLEM_DETAIL,
            id: 10,
            slug: 'knapsack-review',
            title: 'Knapsack Review Item',
            status: 'PENDING_REVIEW',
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

    const { container } = render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route path="/admin/*" element={<AdminAppRoutes />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(await screen.findByText('Knapsack Review Item')).toBeInTheDocument();
    expect(OS_EMOJI_PATTERN.test(container.textContent ?? '')).toBe(false);

    // Inspect & Approve problem #10
    fireEvent.click(screen.getByRole('button', { name: 'Chi tiết' }));
    expect(
      await screen.findByText('Find two numbers that sum up to target.')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Duyệt phát hành/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận PUBLISHED' }));

    await waitFor(() =>
      expect(approveMock).toHaveBeenCalledWith({ status: 'PUBLISHED' })
    );

    // Switch to User Moderation Tab
    activateTab(screen.getByRole('tab', { name: 'Quản trị tài khoản' }));
    fireEvent.change(screen.getByLabelText('Tra cứu tài khoản theo User ID'), {
      target: { value: '4' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tra cứu hồ sơ' }));

    expect(await screen.findByText('Coder Alpha')).toBeInTheDocument();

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
