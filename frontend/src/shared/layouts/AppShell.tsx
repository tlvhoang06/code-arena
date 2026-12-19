import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  LogIn,
  LogOut,
  Menu,
  Moon,
  ShieldAlert,
  Sun,
  Swords,
  User as UserIcon,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { fetchHealth } from '@/core/api/httpClient';
import { DevRoleSwitcher, useAuth } from '@/core/auth';
import { useTheme } from '@/core/theme/ThemeProvider';
import type { HealthResponse, UserRole } from '@/core/types/api';
import { cn } from '@/shared/lib/cn';
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/shared/ui';

export type AppShellWidth = 'fluid' | 'full' | 'reading';

export interface AppShellProps {
  /** Container width mode for browsing/management pages. Defaults to `'fluid'`. */
  width?: AppShellWidth;
  /** Optional contextual sidebar rendered beside the main content area. */
  aside?: ReactNode;
  /** Optional page content; falls back to `<Outlet />` when omitted. */
  children?: ReactNode;
}

interface NavItem {
  label: string;
  to: string;
  roles?: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Arena', to: '/' },
  { label: 'Practice', to: '/practice' },
  { label: 'Contests', to: '/contests' },
  { label: 'Leaderboard', to: '/leaderboard' },
  { label: 'Quản lý Contest', to: '/contests/manage', roles: ['ORGANIZER', 'ADMIN'] },
  { label: 'Setter', to: '/setter', roles: ['SETTER', 'ADMIN'] },
  { label: 'Admin', to: '/admin', roles: ['ADMIN'] },
];

const GUEST_ANCHOR_ITEMS = [
  { label: 'Giới thiệu', hash: '#about' },
  { label: 'Tính năng', hash: '#services' },
  { label: 'Quy trình', hash: '#process' },
  { label: 'FAQ', hash: '#faq' },
] as const;

function getInitials(displayName: string, username: string): string {
  const source = displayName.trim() || username.trim() || '?';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

const WIDTH_CONTAINER_CLASSES: Record<AppShellWidth, string> = {
  fluid: 'mx-auto w-full max-w-[1600px] px-4 sm:px-6 lg:px-8',
  full: 'w-full px-4 sm:px-6',
  reading: 'mx-auto w-full max-w-5xl px-4 sm:px-6',
};

/**
 * Primary application shell for browsing, lobby, leaderboard, and management views.
 * Renders a sticky `h-14` top bar with role-aware links, API health indicator,
 * Dark/Light theme switcher, and fluid container width variants.
 */
export function AppShell({ width = 'fluid', aside, children }: AppShellProps) {
  const { user, status, hasRole, logout, sessionNotice, clearSessionNotice } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [headerAvatarFailed, setHeaderAvatarFailed] = useState(false);

  const isAuthenticated = status === 'authenticated' && Boolean(user);
  const isHeroSurface = location.pathname === '/' || location.pathname === '/hero';

  useEffect(() => {
    setHeaderAvatarFailed(false);
  }, [user?.avatarUrl]);

  useEffect(() => {
    let active = true;
    fetchHealth()
      .then((data) => {
        if (active) {
          setHealth(data);
          setHealthError(false);
        }
      })
      .catch(() => {
        if (active) {
          setHealth(null);
          setHealthError(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.roles || hasRole(item.roles)
  );

  const healthText = health
    ? `API ${health.status} · Sandbox: ${health.sandbox}`
    : healthError
      ? 'Backend chưa kết nối (Offline)'
      : 'Đang kiểm tra API…';

  const nextThemeLabel =
    theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
  const chromeContainerClass =
    WIDTH_CONTAINER_CLASSES[width === 'reading' ? 'fluid' : width];

  return (
    <TooltipProvider delayDuration={250}>
      <div className="min-h-dvh flex flex-col bg-app text-ink-primary">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-ink-primary focus:ring-2 focus:ring-brand"
        >
          Skip to main content
        </a>

        <header className="sticky top-0 z-30 h-14 border-b border-border-subtle bg-subtle/95 backdrop-blur-sm">
          <div className={cn('flex h-full items-center justify-between gap-3', chromeContainerClass)}>
            <div className="flex min-w-0 items-center gap-3 sm:gap-5">
              {isAuthenticated ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Mở menu điều hướng"
                      className="sm:hidden"
                    >
                      <Menu className="size-4" aria-hidden="true" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    {visibleNavItems.map((item) => (
                      <DropdownMenuItem key={item.to} asChild>
                        <Link to={item.to}>{item.label}</Link>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}

              <Link
                to="/"
                translate="no"
                className="inline-flex shrink-0 items-center gap-2 rounded-md px-1 py-1 text-base font-bold tracking-tight text-ink-primary transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <span className="inline-flex size-7 items-center justify-center rounded-md border border-border-muted bg-elevated text-ink-primary">
                  <Swords className="size-4" aria-hidden="true" />
                </span>
                <span>
                  Code<span className="text-brand">Arena</span>
                </span>
              </Link>

              <nav
                aria-label="Primary"
                className={cn(
                  'min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
                  isAuthenticated ? 'hidden sm:flex' : 'hidden md:flex'
                )}
              >
                {isAuthenticated
                  ? visibleNavItems.map((item) => (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === '/'}
                        className={({ isActive }) =>
                          cn(
                            'shrink-0 rounded-md px-2.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                            isActive
                              ? 'bg-elevated text-ink-primary'
                              : 'text-ink-secondary hover:bg-surface-hover hover:text-ink-primary'
                          )
                        }
                      >
                        {item.label}
                      </NavLink>
                    ))
                  : GUEST_ANCHOR_ITEMS.map((item) =>
                      isHeroSurface ? (
                        <a
                          key={item.hash}
                          href={item.hash}
                          className="shrink-0 rounded-md px-2.5 py-1.5 text-sm font-medium whitespace-nowrap text-ink-secondary transition-colors hover:bg-elevated hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                        >
                          {item.label}
                        </a>
                      ) : (
                        <Link
                          key={item.hash}
                          to={`/${item.hash}`}
                          className="shrink-0 rounded-md px-2.5 py-1.5 text-sm font-medium whitespace-nowrap text-ink-secondary transition-colors hover:bg-elevated hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                        >
                          {item.label}
                        </Link>
                      )
                    )}
              </nav>
            </div>

            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              {isAuthenticated || healthError ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label={healthText}
                      className="hidden sm:inline-flex rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                    >
                      <Badge
                        data-testid="backend-status"
                        tone={health ? 'success' : healthError ? 'danger' : 'neutral'}
                        mono
                        aria-live="polite"
                      >
                        {health ? (
                          <Wifi className="size-3" aria-hidden="true" />
                        ) : (
                          <WifiOff className="size-3" aria-hidden="true" />
                        )}
                        <span className="sr-only xl:not-sr-only">{healthText}</span>
                      </Badge>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {health
                      ? `Service ${health.service} v${health.version}`
                      : healthError
                        ? 'Unable to reach /api/health'
                        : 'Checking backend health…'}
                  </TooltipContent>
                </Tooltip>
              ) : null}

              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={nextThemeLabel}
                onClick={toggleTheme}
              >
                {theme === 'dark' ? (
                  <Sun className="size-4" aria-hidden="true" />
                ) : (
                  <Moon className="size-4" aria-hidden="true" />
                )}
              </Button>

              {isAuthenticated && user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-2"
                    >
                      {user.avatarUrl && user.avatarUrl.trim().length > 0 && !headerAvatarFailed ? (
                        <img
                          src={user.avatarUrl}
                          alt={user.displayName}
                          width={20}
                          height={20}
                          decoding="async"
                          onError={() => setHeaderAvatarFailed(true)}
                          className="size-5 shrink-0 rounded-sm border border-border-muted object-cover"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="grid size-5 shrink-0 place-items-center rounded-sm border border-border-muted bg-elevated text-[10px] font-bold text-ink-primary"
                        >
                          {getInitials(user.displayName, user.username)}
                        </span>
                      )}
                      <span className="hidden max-w-32 truncate sm:inline">{user.displayName}</span>
                      <span className="hidden text-xs font-medium text-ink-muted lg:inline">
                        {user.rankTitle}
                      </span>
                      <Badge tone="neutral" mono className="hidden md:inline-flex">
                        {user.eloRating}
                      </Badge>
                      <ChevronDown className="size-3.5 text-ink-muted" aria-hidden="true" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <div className="px-2.5 py-1.5 text-xs text-ink-muted">
                      <p className="font-medium text-ink-primary">{user.username}</p>
                      <p className="ca-tabular">
                        {user.rankTitle} · {user.role}
                      </p>
                    </div>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link to="/profile">
                        <UserIcon className="size-4" aria-hidden="true" />
                        Hồ sơ
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      tone="danger"
                      onSelect={() => {
                        void logout();
                      }}
                    >
                      <LogOut className="size-4" aria-hidden="true" />
                      Đăng xuất
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <div className="flex items-center gap-1 sm:gap-1.5">
                  <Button asChild variant="ghost" size="sm" className="px-2 sm:px-3">
                    <Link to="/login" state={isHeroSurface ? { from: 'hero' } : undefined}>
                      <LogIn className="hidden size-3.5 sm:inline-block" aria-hidden="true" />
                      Đăng nhập
                    </Link>
                  </Button>
                  <Button asChild variant="primary" size="sm" className="px-2.5 sm:px-3">
                    <Link to="/register" state={isHeroSurface ? { from: 'hero' } : undefined}>
                      Bắt đầu ngay
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          </div>
        </header>

        {sessionNotice ? (
          <div
            role="alert"
            className="border-b border-warning/30 bg-warning/10 py-2 text-sm text-ink-primary"
          >
            <div className={cn('flex items-center justify-between gap-3', chromeContainerClass)}>
              <div className="flex items-center gap-2">
                <ShieldAlert className="size-4 shrink-0 text-warning" aria-hidden="true" />
                <span>{sessionNotice}</span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Dismiss session notice"
                onClick={clearSessionNotice}
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : null}

        <div
          data-testid="appshell-container"
          className={cn('flex-1 py-6', WIDTH_CONTAINER_CLASSES[width])}
        >
          {aside ? (
            <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
              <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 focus:outline-none">
                {children ?? <Outlet />}
              </main>
              <aside className="w-full shrink-0 lg:w-72 xl:w-80">{aside}</aside>
            </div>
          ) : (
            <main id="main-content" tabIndex={-1} className="min-w-0 focus:outline-none">
              {children ?? <Outlet />}
            </main>
          )}
        </div>

        {import.meta.env.DEV ? (
          <div className="border-t border-border-subtle bg-subtle/60 py-2">
            <div className={cn('flex justify-end', chromeContainerClass)}>
              <DevRoleSwitcher />
            </div>
          </div>
        ) : null}
      </div>
    </TooltipProvider>
  );
}
