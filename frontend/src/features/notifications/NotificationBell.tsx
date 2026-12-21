import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useAuth } from '@/core/auth';
import { isContestMock } from '@/features/contest';
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/shared/ui';
import { NOTIFICATION_KIND_LABELS, useNotifications } from './useNotifications';

/** Header bell listing new problems and contests. Renders nothing for guests. */
export function NotificationBell() {
  const { user, status, isDevMockSession } = useAuth();

  if (status !== 'authenticated' || !user) {
    return null;
  }
  return <NotificationMenu key={user.id} userId={user.id} isDevMock={isDevMockSession} />;
}

function NotificationMenu({ userId, isDevMock }: { userId: number; isDevMock: boolean }) {
  const { items, unreadKeys, loading, error, reload, markAllRead } = useNotifications(
    userId,
    isDevMock
  );
  const [open, setOpen] = useState(false);
  const unread = unreadKeys.size;

  // Marked on close, so the new ones stay highlighted while the list is being read.
  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      markAllRead();
    }
  };

  const renderItems = () => {
    if (loading) {
      return <LoadingState variant="skeleton" rows={3} label="Đang tải thông báo..." />;
    }
    if (error) {
      return (
        <>
          <ErrorState title="Không tải được thông báo" message={error} />
          <DropdownMenuItem
            onSelect={(event) => {
              event.preventDefault();
              void reload();
            }}
          >
            Thử lại
          </DropdownMenuItem>
        </>
      );
    }
    if (items.length === 0) {
      return (
        <EmptyState
          title="Chưa có thông báo"
          description="Bài toán và cuộc thi mới sẽ xuất hiện ở đây."
        />
      );
    }
    return items.map((item) => (
      <DropdownMenuItem key={item.key} asChild>
        <Link to={item.href} className="flex-col !items-start !gap-0.5">
          <span className="ed-label">
            {NOTIFICATION_KIND_LABELS[item.kind]}
            {unreadKeys.has(item.key) ? <span className="text-brand"> / Chưa đọc</span> : null}
          </span>
          <span className={unreadKeys.has(item.key) ? 'font-bold' : undefined}>
            {item.title}
          </span>
          <span className="text-xs text-ink-muted">{item.detail}</span>
        </Link>
      </DropdownMenuItem>
    ));
  };

  return (
    <DropdownMenu open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={unread > 0 ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'}
        >
          <Bell className="size-4" aria-hidden="true" />
          {unread > 0 ? (
            <Badge
              tone="brand"
              mono
              className="absolute -right-1 -top-1 px-1 py-0 text-[10px]"
              aria-hidden="true"
            >
              {unread > 9 ? '9+' : unread}
            </Badge>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="max-h-[70dvh] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-3 px-2.5 py-1.5">
          <p className="text-sm font-bold">Thông báo</p>
          {isContestMock || isDevMock ? (
            <p className="ed-label ed-label-warn">Dữ liệu mẫu</p>
          ) : null}
        </div>
        <DropdownMenuSeparator />
        {renderItems()}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
