import { lazy, Suspense } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { RequireAuth, RequireRole } from '@/core/auth';
import { AdminAppRoutes, SetterAppRoutes } from '@/features/admin';
import {
  ArenaDashboardPage,
  ArenaHeroPage,
  ArenaLandingPage,
} from '@/features/arena';
import { LoginPage, RegisterPage } from '@/features/auth';
import {
  ContestAppRoutes,
  ContestManageRoutes,
} from '@/features/contest';
import { LeaderboardAppRoutes } from '@/features/leaderboard';
import { PracticeAppRoutes } from '@/features/practice/PracticeRoutes';
import { PrivateRoomAppRoutes } from '@/features/private-room';
import { ProfileAppRoutes, PublicUserProfilePage } from '@/features/profile';
import { AppShell } from '@/shared/layouts';
import { Button, ErrorState, LoadingState } from '@/shared/ui';

const PracticeWorkspacePage = lazy(() =>
  import('@/features/practice/PracticeWorkspacePage').then((m) => ({
    default: m.PracticeWorkspacePage,
  }))
);
const MatchWorkspacePage = lazy(() =>
  import('@/features/arena/MatchWorkspacePage').then((m) => ({
    default: m.MatchWorkspacePage,
  }))
);
const TurnBasedWorkspacePage = lazy(() =>
  import('@/features/turn-based/TurnBasedWorkspacePage').then((m) => ({
    default: m.TurnBasedWorkspacePage,
  }))
);
const ContestWorkspacePage = lazy(() =>
  import('@/features/contest/ContestRoutes').then((m) => ({
    default: m.ContestWorkspacePage,
  }))
);

const UiKitShowcasePage = import.meta.env.DEV
  ? lazy(() => import('@/core/dev/UiKitShowcasePage'))
  : null;

function NotFoundPage() {
  return (
    <div className="flex flex-col items-center gap-4 py-8">
      <ErrorState
        title="404 — Không tìm thấy trang"
        message="Đường dẫn bạn truy cập không tồn tại hoặc đã được di chuyển."
      />
      <Button asChild variant="outline" size="sm">
        <Link to="/">Quay về Arena</Link>
      </Button>
    </div>
  );
}

/**
 * Root route table wiring public, authenticated, RBAC-protected, workspace,
 * and dev-only UI kit showcase routes across all 9 feature modules.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Full-viewport single-header WorkspaceShell routes (lazy-split to keep Monaco out of initial chunk) */}
      <Route element={<RequireAuth />}>
        <Route
          path="/practice/solve/:problemId"
          element={
            <Suspense fallback={<LoadingState label="Đang mở không gian lập trình..." />}>
              <PracticeWorkspacePage />
            </Suspense>
          }
        />
        <Route
          path="/matches/:matchId"
          element={
            <Suspense fallback={<LoadingState label="Đang mở phòng đấu..." />}>
              <MatchWorkspacePage />
            </Suspense>
          }
        />
        <Route
          path="/matches/:matchId/turn-based"
          element={
            <Suspense fallback={<LoadingState label="Đang mở trận đấu lượt..." />}>
              <TurnBasedWorkspacePage />
            </Suspense>
          }
        />
        <Route
          path="/contests/:contestId/problems/:problemId"
          element={
            <Suspense fallback={<LoadingState label="Đang mở bài thi contest..." />}>
              <ContestWorkspacePage />
            </Suspense>
          }
        />
      </Route>

      {/* Browsing and management routes hosted inside full-width AppShell */}
      <Route element={<AppShell width="full" />}>
        <Route path="/" element={<ArenaLandingPage />} />
        <Route path="/hero" element={<ArenaHeroPage />} />

        {import.meta.env.DEV && UiKitShowcasePage ? (
          <Route
            path="/dev/ui-kit"
            element={
              <Suspense fallback={<LoadingState label="Đang tải UI Kit..." />}>
                <UiKitShowcasePage />
              </Suspense>
            }
          />
        ) : null}

        <Route element={<RequireAuth />}>
          <Route path="/arena" element={<ArenaDashboardPage />} />
          <Route path="/practice/*" element={<PracticeAppRoutes />} />
          <Route path="/contests/*" element={<ContestAppRoutes />} />
          <Route path="/leaderboard/*" element={<LeaderboardAppRoutes />} />
          <Route path="/profile/*" element={<ProfileAppRoutes />} />
          <Route path="/users/:userId" element={<PublicUserProfilePage />} />
          <Route path="/rooms/*" element={<PrivateRoomAppRoutes />} />

          <Route element={<RequireRole roles={['ORGANIZER', 'ADMIN']} />}>
            <Route path="/contests/manage/*" element={<ContestManageRoutes />} />
          </Route>

          <Route element={<RequireRole roles={['SETTER', 'ADMIN']} />}>
            <Route path="/setter/*" element={<SetterAppRoutes />} />
          </Route>

          <Route element={<RequireRole roles={['ADMIN']} />}>
            <Route path="/admin/*" element={<AdminAppRoutes />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
