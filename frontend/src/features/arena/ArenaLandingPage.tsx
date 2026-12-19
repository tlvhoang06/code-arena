import { lazy, Suspense } from 'react';
import { useAuth } from '@/core/auth';
import { LoadingState } from '@/shared/ui';
import { ArenaDashboardPage } from './ArenaDashboardPage';

const ArenaHeroPage = lazy(() =>
  import('./ArenaHeroPage').then((m) => ({
    default: m.ArenaHeroPage,
  }))
);

/**
 * Root Arena route (`/`): renders the Hero showcase for guests and switches
 * automatically to the full-width `MagazineLayout` cockpit once authenticated.
 */
export function ArenaLandingPage() {
  const { status } = useAuth();

  if (status === 'authenticated') {
    return <ArenaDashboardPage />;
  }

  return (
    <Suspense fallback={<LoadingState label="Đang tải trang giới thiệu..." />}>
      <ArenaHeroPage />
    </Suspense>
  );
}
