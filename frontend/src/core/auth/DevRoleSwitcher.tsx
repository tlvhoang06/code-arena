import { useEffect, useState } from 'react';
import { Wrench } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Badge, Button } from '@/shared/ui';
import { useAuth, type DevMockRole } from './AuthProvider';

const DEV_ROLES: DevMockRole[] = ['GUEST', 'CODER', 'SETTER', 'ORGANIZER', 'ADMIN'];
const DEV_MOCK_STORAGE_KEY = 'codearena_dev_mock_api';
const DEV_MOCK_EVENT = 'codearena:dev-mock-changed';

function readDevMockFlag(): boolean {
  if (typeof window === 'undefined' || import.meta.env.MODE === 'test') {
    return false;
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const param = params.get('mock');
    if (param === '1' || param === 'true') {
      window.sessionStorage.setItem(DEV_MOCK_STORAGE_KEY, '1');
      return true;
    }
    if (param === '0' || param === 'false') {
      window.sessionStorage.removeItem(DEV_MOCK_STORAGE_KEY);
      return false;
    }
    return window.sessionStorage.getItem(DEV_MOCK_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Development-only RBAC role & opt-in Mock API switcher for previewing routes and UI states
 * without overwriting any real JWT stored in localStorage. Returns null in production builds.
 */
export function DevRoleSwitcher({ className }: DevRoleSwitcherProps) {
  const { user, status, isDevMockSession, setDevMockRole } = useAuth();
  const [apiMockEnabled, setApiMockEnabled] = useState<boolean>(() => readDevMockFlag());

  useEffect(() => {
    if (!import.meta.env.DEV) {
      return;
    }
    const sync = () => setApiMockEnabled(readDevMockFlag());
    window.addEventListener(DEV_MOCK_EVENT, sync);
    return () => window.removeEventListener(DEV_MOCK_EVENT, sync);
  }, []);

  if (!import.meta.env.DEV) {
    return null;
  }

  const activeRole: DevMockRole =
    status === 'authenticated' && user ? user.role : 'GUEST';

  const handleToggleApiMock = () => {
    const next = !apiMockEnabled;
    try {
      if (next) {
        window.sessionStorage.setItem(DEV_MOCK_STORAGE_KEY, '1');
      } else {
        window.sessionStorage.removeItem(DEV_MOCK_STORAGE_KEY);
      }
      window.dispatchEvent(new CustomEvent(DEV_MOCK_EVENT, { detail: { enabled: next } }));
    } catch {
      // Ignore storage errors
    }
    setApiMockEnabled(next);
  };

  return (
    <aside
      aria-label="Developer role switcher"
      className={cn(
        'flex flex-wrap items-center gap-1.5 rounded-lg border border-border-muted bg-surface px-2.5 py-1.5 text-xs text-ink-secondary',
        className
      )}
    >
      <span className="inline-flex items-center gap-1 font-medium text-ink-primary">
        <Wrench className="size-3.5 text-warning" aria-hidden="true" />
        Dev Role
      </span>
      <Badge tone={isDevMockSession ? 'warning' : 'neutral'}>
        {isDevMockSession ? 'MOCK' : 'LIVE'}
      </Badge>
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Mock roles">
        {DEV_ROLES.map((role) => {
          const isActive = isDevMockSession && activeRole === role;
          return (
            <Button
              key={role}
              type="button"
              size="sm"
              variant={isActive ? 'primary' : 'outline'}
              aria-pressed={isActive}
              onClick={() => setDevMockRole(role)}
            >
              {role}
            </Button>
          );
        })}
      </div>
      <Button
        type="button"
        size="sm"
        variant={apiMockEnabled ? 'secondary' : 'outline'}
        aria-pressed={apiMockEnabled}
        onClick={handleToggleApiMock}
      >
        API: {apiMockEnabled ? 'MOCK' : 'LIVE'}
      </Button>
    </aside>
  );
}

export interface DevRoleSwitcherProps {
  className?: string;
}
