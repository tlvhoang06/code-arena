import { useEffect, useState, type ReactNode } from 'react';
import { Outlet } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { InPlaceReauthDialog, useAuth } from '@/core/auth';
import { Button } from '@/shared/ui';

export interface WorkspaceShellProps {
  /** Left header slot (e.g., back navigation, problem title, difficulty badge). */
  leftSlot?: ReactNode;
  /** Center header slot (e.g., match countdown timer, turn indicator). */
  centerSlot?: ReactNode;
  /** Right header slot (e.g., run/submit actions, theme toggle, forfeit button). */
  rightSlot?: ReactNode;
  /** Optional status banner rendered directly below the workspace header. */
  bannerSlot?: ReactNode;
  /** Workspace body content; falls back to `<Outlet />` when omitted. */
  children?: ReactNode;
}

/**
 * Full-viewport (`100dvh`) coding and battle shell with a single compact `h-12` header.
 * Marks `AuthProvider` as inside an active workspace so 401 expirations trigger an
 * in-place re-authentication banner and dialog without discarding unsaved editor state.
 */
export function WorkspaceShell({
  leftSlot,
  centerSlot,
  rightSlot,
  bannerSlot,
  children,
}: WorkspaceShellProps) {
  const { setIsInWorkspace, sessionExpiredInPlace, sessionNotice } = useAuth();
  const [reauthOpen, setReauthOpen] = useState(false);

  useEffect(() => {
    setIsInWorkspace(true);
    return () => {
      setIsInWorkspace(false);
    };
  }, [setIsInWorkspace]);

  useEffect(() => {
    if (!sessionExpiredInPlace) {
      setReauthOpen(false);
    }
  }, [sessionExpiredInPlace]);

  return (
    <div
      data-testid="workspace-shell"
      className="h-dvh w-screen overflow-hidden flex flex-col bg-app text-ink-primary"
    >
      <header className="h-12 shrink-0 border-b border-border-subtle bg-subtle px-3 sm:px-4">
        <div className="flex h-full items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2">{leftSlot}</div>
          {centerSlot ? (
            <div className="flex shrink-0 items-center justify-center gap-2">
              {centerSlot}
            </div>
          ) : null}
          <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
            {rightSlot}
          </div>
        </div>
      </header>

      {sessionExpiredInPlace || bannerSlot ? (
        <div className="shrink-0 flex flex-col">
          {sessionExpiredInPlace ? (
            <div
              role="alert"
              data-testid="session-expired-banner"
              className="flex flex-wrap items-center justify-between gap-3 border-b border-warning/30 bg-warning/10 px-4 py-2 text-sm text-ink-primary"
            >
              <div className="flex min-w-0 items-center gap-2">
                <ShieldAlert className="size-4 shrink-0 text-warning" aria-hidden="true" />
                <span className="truncate">
                  {sessionNotice ??
                    'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để tiếp tục.'}
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={() => setReauthOpen(true)}
              >
                Đăng nhập lại
              </Button>
            </div>
          ) : null}
          {bannerSlot}
        </div>
      ) : null}

      <main className="min-h-0 flex-1 overflow-hidden flex flex-col">
        {children ?? <Outlet />}
      </main>

      <InPlaceReauthDialog open={reauthOpen} onOpenChange={setReauthOpen} />
    </div>
  );
}
