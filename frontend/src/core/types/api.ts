export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface HealthResponse {
  status: string;
  service: string;
  sandbox: string;
  version: string;
}

export type UserRole = 'CODER' | 'SETTER' | 'ORGANIZER' | 'ADMIN';

export interface AuthUser {
  id: number;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  role: UserRole;
  eloRating: number;
  rankTitle: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  user: AuthUser;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  displayName: string;
}

export interface RegisterResponse {
  id: number;
  username: string;
  email: string;
  displayName: string;
  role: UserRole;
  eloRating: number;
  rankTitle: string;
  createdAt: string;
}

export interface LogoutResponse {
  message: string;
}

export interface UserProfile {
  id: number;
  username: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  role: UserRole;
  eloRating: number;
  rankTitle: string;
  winsCount: number;
  lossesCount: number;
  drawsCount: number;
  isLocked: boolean;
  lockedReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateUserProfileRequest {
  displayName?: string;
  avatarUrl?: string | null;
}

export type MatchMode = 'SOLO_RANKED' | 'TURN_BASED' | 'PRIVATE_ROOM';

export type MatchStatus =
  | 'MATCHING'
  | 'READY'
  | 'IN_PROGRESS'
  | 'FINISHED'
  | 'CANCELLED';

export type MatchOutcome =
  | 'PLAYER_A_WIN'
  | 'PLAYER_B_WIN'
  | 'DRAW'
  | 'FORFEIT_A'
  | 'FORFEIT_B'
  | 'CANCELLED';

export type MatchPerspectiveResult = 'WIN' | 'LOSS' | 'DRAW';

export interface RecentMatchSummary {
  matchId: number;
  mode: MatchMode;
  opponentId: number;
  opponentDisplayName: string;
  outcome: MatchOutcome;
  result: MatchPerspectiveResult;
  eloDelta: number | null;
  endedAt: string;
}

export interface PublicUserProfile {
  id: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  role: UserRole;
  eloRating: number;
  rankTitle: string;
  winsCount: number;
  lossesCount: number;
  drawsCount: number;
  createdAt: string;
  recentMatches: RecentMatchSummary[];
}

export interface UpdateUserLockRequest {
  isLocked: boolean;
  lockedReason?: string | null;
}

export interface UpdateUserLockResponse {
  id: number;
  username: string;
  isLocked: boolean;
  lockedReason: string | null;
  updatedAt: string;
}

export type ProblemDifficulty = 'EASY' | 'MEDIUM' | 'HARD';

export type ProblemStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'PUBLISHED'
  | 'HIDDEN';

export interface ProblemSummary {
  id: number;
  slug: string;
  title: string;
  difficulty: ProblemDifficulty;
  eloDifficulty: number;
  tags: string;
  timeLimitMs: number;
  memoryLimitMb: number;
  status: ProblemStatus;
  authorId: number;
  createdAt: string;
}

export interface SetterProblemSummary extends ProblemSummary {
  testCaseCount: number;
  updatedAt: string;
}

export interface AdminProblemSummary {
  id: number;
  slug: string;
  title: string;
  difficulty: ProblemDifficulty;
  eloDifficulty: number;
  status: ProblemStatus;
  authorId: number;
  authorDisplayName: string;
  testCaseCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SampleTestCase {
  id: number;
  orderIndex: number;
  inputData: string;
  expectedOutput: string;
  isSample: boolean;
  points: number;
}

export interface ProblemDetail {
  id: number;
  slug: string;
  title: string;
  description: string;
  inputFormat: string | null;
  outputFormat: string | null;
  constraintsText: string | null;
  sampleInput: string | null;
  sampleOutput: string | null;
  difficulty: ProblemDifficulty;
  eloDifficulty: number;
  tags: string;
  timeLimitMs: number;
  memoryLimitMb: number;
  status: ProblemStatus;
  authorId: number;
  approvedBy: number | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  editorial?: string | null;
  testCaseCount?: number;
  maxOrderIndex?: number;
  sampleTestCases?: SampleTestCase[];
}

export interface UpsertProblemRequest {
  slug: string;
  title: string;
  description: string;
  inputFormat?: string | null;
  outputFormat?: string | null;
  constraintsText?: string | null;
  sampleInput?: string | null;
  sampleOutput?: string | null;
  editorial?: string | null;
  difficulty: ProblemDifficulty;
  eloDifficulty?: number;
  tags?: string;
  timeLimitMs?: number;
  memoryLimitMb?: number;
}

export interface TestCaseInput {
  orderIndex: number;
  inputData: string;
  expectedOutput: string;
  isSample: boolean;
  points?: number;
}

export interface AddTestCasesRequest {
  testCases: TestCaseInput[];
}

export interface AddedTestCaseSummary {
  id: number;
  orderIndex: number;
  isSample: boolean;
  points: number;
  createdAt: string;
}

export interface AddTestCasesResponse {
  problemId: number;
  addedCount: number;
  testCases: AddedTestCaseSummary[];
}

export interface UpdateProblemStatusRequest {
  status: ProblemStatus;
}

export interface UpdateProblemStatusResponse {
  id: number;
  slug: string;
  status: ProblemStatus;
  approvedBy: number | null;
  approvedAt: string | null;
  updatedAt: string;
}

export interface SubmitProblemReviewResponse {
  id: number;
  slug: string;
  status: ProblemStatus;
  updatedAt: string;
}

export type SubmissionLanguage = 'CPP17' | 'JAVA17' | 'PYTHON3';

export type SubmissionStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'COMPLETED'
  | 'SYSTEM_ERROR';

export type SubmissionVerdict =
  | 'ACCEPTED'
  | 'WRONG_ANSWER'
  | 'TIME_LIMIT_EXCEEDED'
  | 'MEMORY_LIMIT_EXCEEDED'
  | 'COMPILATION_ERROR'
  | 'RUNTIME_ERROR'
  | 'OUTPUT_LIMIT_EXCEEDED'
  | 'SYSTEM_ERROR';

export interface CreateSubmissionRequest {
  problemId: number;
  language: SubmissionLanguage;
  sourceCode: string;
  matchId?: number | null;
  contestId?: number | null;
}

export interface CreateSubmissionResponse {
  id: number;
  userId: number;
  problemId: number;
  language: SubmissionLanguage;
  status: SubmissionStatus;
  matchId: number | null;
  contestId: number | null;
  submittedAt: string;
}

export interface SubmissionDetail {
  id: number;
  userId: number;
  problemId: number;
  language: SubmissionLanguage;
  sourceCode: string;
  status: SubmissionStatus;
  verdict: SubmissionVerdict | null;
  executionTimeMs: number | null;
  memoryUsedKb: number | null;
  passedTestCases: number | null;
  totalTestCases: number | null;
  compileOutput: string | null;
  errorMessage: string | null;
  matchId: number | null;
  contestId: number | null;
  submittedAt: string;
  judgedAt: string | null;
}

export interface SubmissionSummary {
  id: number;
  problemId: number;
  problemTitle: string;
  language: SubmissionLanguage;
  status: SubmissionStatus;
  verdict: SubmissionVerdict | null;
  executionTimeMs: number | null;
  memoryUsedKb: number | null;
  matchId: number | null;
  contestId: number | null;
  submittedAt: string;
}

export type MatchTurnStatus = 'ACTIVE' | 'SUBMITTED' | 'SKIPPED';

export type RoomStatus =
  | 'WAITING'
  | 'READY'
  | 'IN_PROGRESS'
  | 'FINISHED'
  | 'CLOSED';

export type RoomMode = 'SOLO' | 'TURN_BASED';

export type RoomRole = 'HOST' | 'GUEST';

export type MatchmakingQueueStatus =
  | 'SEARCHING'
  | 'MATCHED'
  | 'CANCELLED'
  | 'EXPIRED';

export interface MatchmakingJoinResponse {
  queueId: number;
  userId: number;
  eloRating: number;
  currentTolerance: number;
  status: MatchmakingQueueStatus;
  joinedAt: string;
  expiresAt: string;
  matchId?: number;
}

export interface MatchmakingLeaveResponse {
  message: string;
  userId: number;
}

export interface MatchmakingStatusResponse {
  inQueue: boolean;
  queueId?: number;
  eloRating?: number;
  currentTolerance?: number;
  status?: MatchmakingQueueStatus;
  joinedAt?: string;
  expiresAt?: string;
  waitedSeconds?: number;
  matchId?: number;
  matchStatus?: MatchStatus;
  readyDeadlineAt?: string;
}

export interface ActiveMatchOpponent {
  id: number;
  displayName: string;
  eloRating: number;
}

export interface ActiveMatchInfo {
  id: number;
  mode: MatchMode;
  isRanked: boolean;
  status: MatchStatus;
  opponent: ActiveMatchOpponent;
  problemId: number | null;
  readyDeadlineAt: string | null;
  startedAt: string | null;
  serverEndTime: string | null;
}

export interface ActiveRoomInfo {
  roomCode: string;
  role: RoomRole;
  status: RoomStatus;
  mode: RoomMode;
  matchId: number | null;
}

export interface ActiveSessionResponse {
  match: ActiveMatchInfo | null;
  room: ActiveRoomInfo | null;
  serverTime: string;
}

export interface MatchPlayerInfo {
  id: number;
  displayName: string;
  eloRating: number;
  eloBefore: number;
  isReady: boolean;
}

export interface MatchDetail {
  id: number;
  mode: MatchMode;
  isRanked: boolean;
  status: MatchStatus;
  playerA: MatchPlayerInfo;
  playerB: MatchPlayerInfo;
  problemId: number | null;
  privateRoomId: number | null;
  winnerId: number | null;
  outcome: MatchOutcome | null;
  eloApplied: boolean;
  durationSeconds: number;
  readyDeadlineAt: string | null;
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
}

export interface MatchReadyResponse {
  matchId: number;
  userId: number;
  ready: boolean;
  bothReady: boolean;
  readyDeadlineAt: string;
}

export interface MatchHeartbeatResponse {
  matchId: number;
  userId: number;
  serverTime: string;
}

export type TabLeaveAction = 'LEAVE' | 'RETURN';

export interface MatchTabLeaveRequest {
  action: TabLeaveAction;
}

export interface MatchTabLeaveResponse {
  matchId: number;
  userId: number;
  action: TabLeaveAction;
  serverTime: string;
}

export interface FinishMatchRequest {
  outcome: MatchOutcome;
  reason?: string;
}

export interface FinishMatchResponse {
  matchId: number;
  status: MatchStatus;
  outcome: MatchOutcome;
  winnerId: number | null;
  eloApplied: boolean;
  playerAEloAfter: number | null;
  playerBEloAfter: number | null;
  playerAEloDelta: number | null;
  playerBEloDelta: number | null;
  endedAt: string;
}

export interface EloHistoryItem {
  id: number;
  matchId: number;
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
  createdAt: string;
}

export interface CreateRoomRequest {
  durationMinutes?: number;
  isRanked?: boolean;
  mode?: RoomMode;
}

export interface RoomDetail {
  id: number;
  roomCode: string;
  hostId: number;
  guestId: number | null;
  mode: RoomMode;
  isRanked: boolean;
  hostRankedAgreed: boolean;
  guestRankedAgreed: boolean;
  hostReady: boolean;
  guestReady: boolean;
  durationMinutes: number;
  status: RoomStatus;
  lastActivityAt: string;
  createdAt: string;
}

export interface JoinRoomRequest {
  roomCode: string;
}

export interface LeaveRoomResponse {
  roomCode: string;
  userId: number;
  action: string;
  roomStatus: RoomStatus;
}

export interface KickGuestResponse {
  roomCode: string;
  kickedUserId: number;
  message: string;
}

export interface RoomReadyRequest {
  ready: boolean;
}

export interface RoomReadyResponse {
  roomCode: string;
  hostReady: boolean;
  guestReady: boolean;
  roomStatus: RoomStatus;
}

export interface RankedConsentRequest {
  agreed: boolean;
}

export interface RankedConsentResponse {
  roomCode: string;
  hostRankedAgreed: boolean;
  guestRankedAgreed: boolean;
  isRanked: boolean;
  hostReady: boolean;
  guestReady: boolean;
  roomStatus: RoomStatus;
}

export interface StartRoomResponse {
  roomCode: string;
  matchId: number;
  roomStatus: RoomStatus;
  message: string;
}

export interface MatchTurnItem {
  id: number;
  turnNumber: number;
  playerId: number;
  status: MatchTurnStatus;
  startedAt: string;
  deadlineAt: string;
  completedAt: string | null;
}

export interface MatchTurnsResponse {
  matchId: number;
  mode: MatchMode;
  playerAId: number;
  playerBId: number;
  currentTurnNumber: number;
  currentTurnUserId: number;
  turnDeadline: string;
  consecutiveSkipsPlayerA: number;
  consecutiveSkipsPlayerB: number;
  turns: MatchTurnItem[];
}

export type ContestStatus = 'UPCOMING' | 'ACTIVE' | 'CLOSED';

export interface ContestSummary {
  id: number;
  slug: string;
  title: string;
  description: string;
  organizerId: number;
  startTime: string;
  endTime: string;
  status: ContestStatus;
  createdAt: string;
}

export interface ContestProblemSummary {
  problemId: number;
  label: string;
  orderIndex: number;
  maxPoints: number;
  title: string;
}

export interface ContestDetail {
  id: number;
  slug: string;
  title: string;
  description: string;
  organizerId: number;
  startTime: string;
  endTime: string;
  status: ContestStatus;
  createdAt: string;
  updatedAt: string;
  problems: ContestProblemSummary[];
  participantCount: number;
  isRegistered: boolean;
}

export interface CreateContestProblemInput {
  problemId: number;
  label: string;
  orderIndex: number;
  maxPoints?: number;
}

export interface UpsertContestRequest {
  slug: string;
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  problems: CreateContestProblemInput[];
}

export interface ContestRegistrationResponse {
  contestId: number;
  userId: number;
  registeredAt: string;
  message: string;
}

export interface GlobalLeaderboardEntry {
  rank: number;
  userId: number;
  username: string;
  displayName: string;
  eloRating: number;
  rankTitle: string;
  winsCount: number;
  lossesCount: number;
  drawsCount: number;
}

export interface ContestLeaderboardEntry {
  rank: number;
  userId: number;
  username: string;
  displayName: string;
  totalScore: number;
  penaltyMinutes: number;
  solvedCount: number;
  lastAcceptedAt: string | null;
}
