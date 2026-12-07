import { useAuth } from '@/core/auth';
import { ArenaDashboardPage } from './ArenaDashboardPage';
import { ArenaHeroPage } from './ArenaHeroPage';

/**
 * Root Arena route (`/`): renders the Hero showcase for guests and switches
 * automatically to the full-width `MagazineLayout` cockpit once authenticated.
 */
export function ArenaLandingPage() {
  const { status } = useAuth();

  if (status === 'authenticated') {
    return <ArenaDashboardPage />;
  }

  return <ArenaHeroPage />;
}
