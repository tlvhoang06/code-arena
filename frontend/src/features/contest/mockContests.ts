/**
 * In-memory stand-in for the contest endpoints of `docs/api-contract.md` §8 while the
 * backend does not exist. Times are relative to page load, so reloading resets the data.
 */
import { ApiClientError } from '@/core/api/httpClient';
import type {
  ContestDetail,
  ContestProblemSummary,
  ContestRegistrationResponse,
  ContestStatus,
  ContestSummary,
  CreateSubmissionRequest,
  CreateSubmissionResponse,
  PageResponse,
} from '@/core/types/api';
import { SUBMIT_LOCK_MESSAGES, getContestPhase, getSubmitLock } from './contestTime';

type MockContest = Omit<ContestDetail, 'status'>;

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MOCK_USER_ID = 1;

const PROBLEMS: ContestProblemSummary[] = [
  { problemId: 10, label: 'A', orderIndex: 1, maxPoints: 100, title: 'Two Sum' },
  { problemId: 11, label: 'B', orderIndex: 2, maxPoints: 200, title: 'Binary Search' },
  { problemId: 12, label: 'C', orderIndex: 3, maxPoints: 300, title: 'Đường đi ngắn nhất' },
];

function buildContests(now: number): MockContest[] {
  const contest = (
    id: number,
    slug: string,
    title: string,
    description: string,
    startOffset: number,
    endOffset: number,
    isRegistered: boolean,
    participantCount: number
  ): MockContest => ({
    id,
    slug,
    title,
    description,
    organizerId: 3,
    startTime: new Date(now + startOffset).toISOString(),
    endTime: new Date(now + endOffset).toISOString(),
    createdAt: new Date(now - 30 * DAY).toISOString(),
    updatedAt: new Date(now - 30 * DAY).toISOString(),
    problems: PROBLEMS,
    participantCount,
    isRegistered,
  });

  return [
    contest(1, 'weekly-12', 'Weekly Contest #12', 'Ba bài, độ khó tăng dần.',
      -30 * MINUTE, 90 * MINUTE, false, 42),
    contest(2, 'sprint-30', 'Sprint 30 phút', 'Kỳ thi ngắn, sắp hết giờ.',
      -28 * MINUTE, 2 * MINUTE, true, 17),
    contest(3, 'flash-round', 'Flash Round', 'Mở đề sau ít phút nữa.',
      90_000, 30 * MINUTE, true, 25),
    contest(4, 'weekly-13', 'Weekly Contest #13', 'Kỳ thi hàng tuần tiếp theo.',
      2 * DAY, 2 * DAY + 120 * MINUTE, false, 8),
    contest(5, 'weekly-11', 'Weekly Contest #11', 'Đã kết thúc tuần trước.',
      -7 * DAY, -7 * DAY + 120 * MINUTE, true, 61),
    contest(6, 'newbie-cup', 'Newbie Cup', 'Dành cho người mới.',
      -14 * DAY, -14 * DAY + 90 * MINUTE, false, 93),
  ];
}

let contests = buildContests(Date.now());

/** Rebuilds the mock data around `now`; used by tests. */
export function resetMockContests(now: number = Date.now()): void {
  contests = buildContests(now);
}

function apiError(status: number, message: string, path: string): ApiClientError {
  return new ApiClientError({
    status,
    error: 'Error',
    message,
    path,
    timestamp: new Date().toISOString(),
    isNetworkError: false,
  });
}

function findContest(id: number): MockContest {
  const contest = contests.find((item) => item.id === id);
  if (!contest) {
    throw apiError(404, 'Không tìm thấy kỳ thi.', `/api/contests/${id}`);
  }
  return contest;
}

export async function mockFetchContests(query: {
  status: ContestStatus;
  page: number;
  size: number;
  sort: 'startTime,asc' | 'startTime,desc';
}): Promise<PageResponse<ContestSummary>> {
  const now = Date.now();
  const direction = query.sort === 'startTime,asc' ? 1 : -1;
  const matching = contests
    .filter((contest) => getContestPhase(contest, now) === query.status)
    .sort((a, b) => direction * (Date.parse(a.startTime) - Date.parse(b.startTime)));
  const start = query.page * query.size;

  return {
    content: matching.slice(start, start + query.size).map((contest) => ({
      id: contest.id,
      slug: contest.slug,
      title: contest.title,
      description: contest.description,
      organizerId: contest.organizerId,
      startTime: contest.startTime,
      endTime: contest.endTime,
      createdAt: contest.createdAt,
      status: getContestPhase(contest, now),
    })),
    page: query.page,
    size: query.size,
    totalElements: matching.length,
    totalPages: Math.ceil(matching.length / query.size),
  };
}

export async function mockFetchContest(id: number): Promise<ContestDetail> {
  const contest = findContest(id);
  const status = getContestPhase(contest, Date.now());
  // Same visibility rule as §8.2 for a regular user (organizer preview is not simulated).
  const canSeeProblems =
    status === 'CLOSED' || (status === 'ACTIVE' && contest.isRegistered);
  return { ...contest, status, problems: canSeeProblems ? contest.problems : [] };
}

export async function mockRegisterContest(
  id: number
): Promise<ContestRegistrationResponse> {
  const contest = findContest(id);
  const path = `/api/contests/${id}/register`;
  if (getContestPhase(contest, Date.now()) === 'CLOSED') {
    throw apiError(409, 'Kỳ thi đã kết thúc, không thể đăng ký.', path);
  }
  if (contest.isRegistered) {
    throw apiError(409, 'Bạn đã đăng ký kỳ thi này.', path);
  }
  contest.isRegistered = true;
  contest.participantCount += 1;
  return {
    contestId: id,
    userId: MOCK_USER_ID,
    registeredAt: new Date().toISOString(),
    message: 'Successfully registered',
  };
}

export async function mockSubmit(
  request: CreateSubmissionRequest & { contestId: number }
): Promise<CreateSubmissionResponse> {
  const lock = getSubmitLock(findContest(request.contestId), Date.now());
  if (lock) {
    throw apiError(
      lock === 'NOT_REGISTERED' ? 403 : 400,
      SUBMIT_LOCK_MESSAGES[lock],
      '/api/submissions'
    );
  }
  return {
    id: Date.now(),
    userId: MOCK_USER_ID,
    problemId: request.problemId,
    language: request.language,
    status: 'QUEUED',
    matchId: null,
    contestId: request.contestId,
    submittedAt: new Date().toISOString(),
  };
}
