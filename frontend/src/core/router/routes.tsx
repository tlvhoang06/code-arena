import { lazy, Suspense, useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { RequireAuth, RequireRole } from '@/core/auth';
import { ArenaDashboardPage } from '@/features/arena/ArenaDashboardPage';
import { ArenaLandingPage } from '@/features/arena/ArenaLandingPage';
import { LoginPage, RegisterPage } from '@/features/auth';
import { NotificationBell } from '@/features/notifications';
import { PracticeAppRoutes } from '@/features/practice/PracticeRoutes';
import { AppShell, PageHeader } from '@/shared/layouts';
import { Button, EmptyState, ErrorState, LoadingState } from '@/shared/ui';

const ArenaHeroPage = lazy(() =>
  import('@/features/arena/ArenaHeroPage').then((m) => ({
    default: m.ArenaHeroPage,
  }))
);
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
  import('@/features/contest/ContestWorkspacePage').then((m) => ({
    default: m.ContestWorkspacePage,
  }))
);
const ContestAppRoutes = lazy(() =>
  import('@/features/contest/ContestRoutes').then((m) => ({
    default: m.ContestAppRoutes,
  }))
);
const ContestManageRoutes = lazy(() =>
  import('@/features/contest/ContestRoutes').then((m) => ({
    default: m.ContestManageRoutes,
  }))
);
const LeaderboardAppRoutes = lazy(() =>
  import('@/features/leaderboard/LeaderboardRoutes').then((m) => ({
    default: m.LeaderboardAppRoutes,
  }))
);
const PrivateRoomAppRoutes = lazy(() =>
  import('@/features/private-room/PrivateRoomRoutes').then((m) => ({
    default: m.PrivateRoomAppRoutes,
  }))
);
const ProfileAppRoutes = lazy(() =>
  import('@/features/profile/ProfileRoutes').then((m) => ({
    default: m.ProfileAppRoutes,
  }))
);
const PublicUserProfilePage = lazy(() =>
  import('@/features/profile/ProfileRoutes').then((m) => ({
    default: m.PublicUserProfilePage,
  }))
);
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((m) => ({
    default: m.SettingsPage,
  }))
);
const AdminAppRoutes = lazy(() =>
  import('@/features/admin/AdminRoutes').then((m) => ({
    default: m.AdminAppRoutes,
  }))
);
const SetterAppRoutes = lazy(() =>
  import('@/features/admin/AdminRoutes').then((m) => ({
    default: m.SetterAppRoutes,
  }))
);

const UiKitShowcasePage = import.meta.env.DEV
  ? lazy(() => import('@/core/dev/UiKitShowcasePage'))
  : null;

function resolveDocumentTitle(pathname: string): string {
  if (pathname === '/' || pathname === '/arena') return 'Arena | CodeArena';
  if (pathname === '/hero') return 'Giới thiệu | CodeArena';
  if (pathname === '/login') return 'Đăng nhập | CodeArena';
  if (pathname === '/register') return 'Đăng ký | CodeArena';

  const solveMatch = pathname.match(/^\/practice\/solve\/([^/]+)$/);
  if (solveMatch) return `Giải bài #${solveMatch[1]} | CodeArena`;
  if (pathname.startsWith('/practice/bookmarks')) return 'Bookmarks | CodeArena';
  if (pathname.startsWith('/practice')) return 'Practice Dojo | CodeArena';

  const contestProblemMatch = pathname.match(/^\/contests\/([^/]+)\/problems\/([^/]+)$/);
  if (contestProblemMatch) {
    return `Contest #${contestProblemMatch[1]} · Bài ${contestProblemMatch[2]} | CodeArena`;
  }
  if (pathname.startsWith('/contests/manage')) return 'Quản lý Contest | CodeArena';
  if (pathname.startsWith('/contests')) return 'Contests | CodeArena';

  const matchRoute = pathname.match(/^\/matches\/([^/]+)/);
  if (matchRoute) return `Phòng đấu #${matchRoute[1]} | CodeArena`;
  if (pathname.startsWith('/rooms')) return 'Private Room | CodeArena';
  if (pathname.startsWith('/leaderboard')) return 'Bảng xếp hạng | CodeArena';
  if (pathname.startsWith('/profile')) return 'Hồ sơ cá nhân | CodeArena';
  if (pathname.startsWith('/settings')) return 'Cài đặt | CodeArena';
  if (pathname.startsWith('/help')) return 'Trợ giúp | CodeArena';
  if (pathname.startsWith('/users/')) return 'Hồ sơ đấu thủ | CodeArena';
  if (pathname.startsWith('/setter')) return 'Setter Studio | CodeArena';
  if (pathname.startsWith('/admin')) return 'Admin Console | CodeArena';
  if (pathname.startsWith('/dev/ui-kit')) return 'UI Kit | CodeArena';

  return 'Không tìm thấy trang | CodeArena';
}

function RouteTitleSync() {
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = resolveDocumentTitle(pathname);
  }, [pathname]);

  return null;
}

function PlaceholderSectionPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={title} description={description} />
      <EmptyState
        title={title}
        description={description}
        mascot={null}
        action={
          <Button asChild variant="outline" size="sm">
            <Link to="/">Về Dashboard</Link>
          </Button>
        }
      />
    </div>
  );
}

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
    <>
      <RouteTitleSync />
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
        <Route element={<AppShell width="full" headerActions={<NotificationBell />} />}>
          <Route path="/" element={<ArenaLandingPage />} />
          <Route
            path="/hero"
            element={
              <Suspense fallback={<LoadingState label="Đang tải trang giới thiệu..." />}>
                <ArenaHeroPage />
              </Suspense>
            }
          />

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
            <Route
              path="/contests/*"
              element={
                <Suspense fallback={<LoadingState label="Đang tải kỳ thi..." />}>
                  <ContestAppRoutes />
                </Suspense>
              }
            />
            <Route
              path="/leaderboard/*"
              element={
                <Suspense fallback={<LoadingState label="Đang tải bảng xếp hạng..." />}>
                  <LeaderboardAppRoutes />
                </Suspense>
              }
            />
            <Route
              path="/profile/*"
              element={
                <Suspense fallback={<LoadingState label="Đang tải hồ sơ..." />}>
                  <ProfileAppRoutes />
                </Suspense>
              }
            />
            <Route
              path="/settings"
              element={
                <Suspense fallback={<LoadingState label="Đang tải cài đặt..." />}>
                  <SettingsPage />
                </Suspense>
              }
            />
            <Route
              path="/help"
              element={
                <PlaceholderSectionPage
                  title="Trợ giúp"
                  description="Trang trợ giúp hiện chưa có nội dung."
                />
              }
            />
            <Route
              path="/users/:userId"
              element={
                <Suspense fallback={<LoadingState label="Đang tải hồ sơ đấu thủ..." />}>
                  <PublicUserProfilePage />
                </Suspense>
              }
            />
            <Route
              path="/rooms/*"
              element={
                <Suspense fallback={<LoadingState label="Đang tải phòng riêng..." />}>
                  <PrivateRoomAppRoutes />
                </Suspense>
              }
            />

            <Route element={<RequireRole roles={['ORGANIZER', 'ADMIN']} />}>
              <Route
                path="/contests/manage/*"
                element={
                  <Suspense fallback={<LoadingState label="Đang tải quản lý Contest..." />}>
                    <ContestManageRoutes />
                  </Suspense>
                }
              />
            </Route>

            <Route element={<RequireRole roles={['SETTER', 'ADMIN']} />}>
              <Route
                path="/setter/*"
                element={
                  <Suspense fallback={<LoadingState label="Đang tải Setter Studio..." />}>
                    <SetterAppRoutes />
                  </Suspense>
                }
              />
            </Route>

            <Route element={<RequireRole roles={['ADMIN']} />}>
              <Route
                path="/admin/*"
                element={
                  <Suspense fallback={<LoadingState label="Đang tải Admin Console..." />}>
                    <AdminAppRoutes />
                  </Suspense>
                }
              />
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </>
  );
}
