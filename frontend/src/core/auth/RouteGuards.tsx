import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { UserRole } from '@/core/types/api';
import { ErrorState, LoadingState } from '@/shared/ui';
import { useAuth } from './AuthProvider';

export interface RequireAuthProps {
  children?: ReactNode;
}

/**
 * Protects routes requiring an authenticated session.
 * Waits while bootstrapping and keeps mounted workspace children alive during in-place re-auth.
 */
export function RequireAuth({ children }: RequireAuthProps) {
  const { status, sessionExpiredInPlace, isInWorkspace } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <LoadingState label="Đang xác thực phiên..." />;
  }

  const canStayInPlace = sessionExpiredInPlace && isInWorkspace;
  if (status === 'unauthenticated' && !canStayInPlace) {
    const redirectPath = `${location.pathname}${location.search}${location.hash}`;
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(redirectPath)}`}
        state={{ from: redirectPath }}
        replace
      />
    );
  }

  return <>{children ?? <Outlet />}</>;
}

export interface RequireRoleProps {
  roles: UserRole[];
  children?: ReactNode;
}

/**
 * Enforces RBAC role authorization on routes or sections, rendering a 403 ErrorState when denied.
 */
export function RequireRole({ roles, children }: RequireRoleProps) {
  const { status, sessionExpiredInPlace, isInWorkspace, hasRole } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <LoadingState label="Đang xác thực phiên..." />;
  }

  const isAllowedSession =
    status === 'authenticated' || (sessionExpiredInPlace && isInWorkspace);
  if (!isAllowedSession) {
    const redirectPath = `${location.pathname}${location.search}${location.hash}`;
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(redirectPath)}`}
        state={{ from: redirectPath }}
        replace
      />
    );
  }

  if (!hasRole(roles)) {
    return (
      <ErrorState
        title="403 — Không có quyền truy cập"
        message="Tài khoản của bạn không có quyền truy cập khu vực này."
      />
    );
  }

  return <>{children ?? <Outlet />}</>;
}
