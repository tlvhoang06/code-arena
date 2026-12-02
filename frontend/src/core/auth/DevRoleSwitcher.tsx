import { Wrench } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Badge, Button } from '@/shared/ui';
import { useAuth, type DevMockRole } from './AuthProvider';

const DEV_ROLES: DevMockRole[] = ['GUEST', 'CODER', 'SETTER', 'ORGANIZER', 'ADMIN'];

export interface DevRoleSwitcherProps {
  className?: string;
}

/**
 * Development-only RBAC role switcher for previewing routes and UI states without
 * overwriting any real JWT stored in localStorage. Returns null in production builds.
 */
export function DevRoleSwitcher({ className }: DevRoleSwitcherProps) {
  const { user, status, isDevMockSession, setDevMockRole } = useAuth();

  if (!import.meta.env.DEV) {
    return null;
  }

  const activeRole: DevMockRole =
    status === 'authenticated' && user ? user.role : 'GUEST';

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
    </aside>
  );
}
