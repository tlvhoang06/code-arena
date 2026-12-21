import { useState } from 'react';
import { Lock, Search, ShieldAlert, Unlock } from 'lucide-react';
import { useAuth } from '@/core/auth';
import type { PublicUserProfile, UpdateUserLockResponse } from '@/core/types/api';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  Input,
  Label,
  LoadingState,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from '@/shared/ui';
import { fetchUserPublicProfile, updateAdminUserLock } from './adminApi';
import { formatCompactDateTime, parseApiError } from './adminHelpers';

interface SessionModerationLog {
  id: number;
  username: string;
  isLocked: boolean;
  lockedReason: string | null;
  updatedAt: string;
}

/**
 * Admin user lookup and account lock/unlock console (`GET /api/users/:id/profile` + `PATCH /api/admin/users/:id/status`).
 */
export function AdminUserLockPanel() {
  const { user } = useAuth();
  const [userIdInput, setUserIdInput] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [latestLockState, setLatestLockState] = useState<UpdateUserLockResponse | null>(null);
  const [sessionLogs, setSessionLogs] = useState<SessionModerationLog[]>([]);

  const [dialogMode, setDialogMode] = useState<'lock' | 'unlock' | null>(null);
  const [lockReason, setLockReason] = useState('');
  const [submittingLock, setSubmittingLock] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericId = Number(userIdInput.trim());
    if (!Number.isInteger(numericId) || numericId <= 0) {
      setLookupError('Vui lòng nhập User ID là số nguyên dương (ví dụ: 4).');
      return;
    }

    setLoading(true);
    setLookupError(null);
    setLatestLockState(null);
    try {
      const userProfile = await fetchUserPublicProfile(numericId);
      setProfile(userProfile);
    } catch (err) {
      setProfile(null);
      const parsed = parseApiError(err, `Không tìm thấy người dùng #${numericId}.`);
      setLookupError(parsed.message);
    } finally {
      setLoading(false);
    }
  };

  const openActionDialog = (mode: 'lock' | 'unlock') => {
    setLockReason(mode === 'lock' ? '' : '');
    setDialogMode(mode);
  };

  const handleConfirmLockAction = async () => {
    if (!profile || !dialogMode) {
      return;
    }
    const willLock = dialogMode === 'lock';
    setSubmittingLock(true);
    try {
      const response = await updateAdminUserLock(profile.id, {
        isLocked: willLock,
        lockedReason: willLock ? lockReason.trim() || null : null,
      });
      setLatestLockState(response);
      setSessionLogs((prev) => [
        {
          id: response.id,
          username: response.username,
          isLocked: response.isLocked,
          lockedReason: response.lockedReason,
          updatedAt: response.updatedAt,
        },
        ...prev,
      ]);
      toast.success(
        willLock
          ? `Đã khóa tài khoản @${response.username} (JWT sẽ bị từ chối với 403).`
          : `Đã mở khóa tài khoản @${response.username}.`
      );
      setDialogMode(null);
    } catch (err) {
      const parsed = parseApiError(err, 'Không thể cập nhật trạng thái khóa tài khoản.');
      toast.error(parsed.message);
    } finally {
      setSubmittingLock(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Lookup Bar + Security Notice */}
      <div className="flex flex-col gap-4 rounded-md border border-border-subtle bg-surface p-5">
        <form
          onSubmit={(e) => void handleLookup(e)}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="flex-1 max-w-sm">
            <Label htmlFor="admin-user-id-lookup" className="mb-1.5 block">
              Tra cứu tài khoản theo User ID
            </Label>
            <Input
              id="admin-user-id-lookup"
              type="number"
              min={1}
              className="font-mono ca-tabular"
              placeholder="Nhập User ID (ví dụ: 4)"
              value={userIdInput}
              onChange={(e) => {
                setUserIdInput(e.target.value);
                setLookupError(null);
              }}
            />
          </div>
          <Button type="submit" variant="secondary" isLoading={loading}>
            <Search className="size-4" aria-hidden="true" />
            Tra cứu hồ sơ
          </Button>
        </form>

        <div className="flex items-start gap-2.5 rounded-sm border border-warning/30 bg-warning/10 px-3.5 py-2.5 text-xs text-ink-secondary">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <p>
            Khi chuyển <code className="font-mono text-ink-primary">isLocked = true</code>, filter
            JWT ở Backend sẽ từ chối ngay mọi request đang dùng token của user này với mã{' '}
            <code className="font-mono text-ink-primary">403 Forbidden</code>. Do{' '}
            <code className="font-mono text-ink-primary">GET /api/users/:id/profile</code> không trả
            về trạng thái <code className="font-mono text-ink-primary">isLocked</code>, UI chỉ hiển
            thị nhãn trạng thái sau khi bạn thực hiện khóa/mở khóa trong phiên hiện tại.
          </p>
        </div>
      </div>

      {/* Lookup State */}
      {loading ? (
        <LoadingState variant="skeleton" rows={3} label="Đang tải hồ sơ người dùng..." />
      ) : lookupError ? (
        <ErrorState title="Không thể tra cứu người dùng" message={lookupError} />
      ) : !profile ? (
        <EmptyState
          title="Chưa chọn tài khoản để thao tác"
          description="Nhập User ID ở thanh tìm kiếm phía trên để kiểm tra thông tin ELO, vai trò và thực hiện khóa/mở khóa."
        />
      ) : (
        <div className="flex flex-col divide-y divide-border-subtle rounded-md border border-border-subtle bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="flex items-center gap-3.5">
              <div
                aria-hidden="true"
                className="flex size-11 shrink-0 items-center justify-center rounded-md border border-border-muted bg-elevated font-mono text-sm font-bold text-ink-primary"
              >
                {profile.displayName.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-ink-primary">
                    {profile.displayName}
                  </h2>
                  <Badge tone="info" mono>
                    {profile.role}
                  </Badge>
                  {latestLockState && latestLockState.id === profile.id ? (
                    <Badge tone={latestLockState.isLocked ? 'danger' : 'success'} mono>
                      {latestLockState.isLocked ? 'LOCKED' : 'ACTIVE'}
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-0.5 font-mono text-xs text-ink-muted">
                  ID #{profile.id} · @{profile.username} · Tham gia{' '}
                  {formatCompactDateTime(profile.createdAt)}
                </p>
              </div>
            </div>

            <div className="flex flex-col items-end gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={user?.id === profile.id}
                  onClick={() => openActionDialog('lock')}
                >
                  <Lock className="size-3.5" aria-hidden="true" />
                  Khóa tài khoản
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openActionDialog('unlock')}
                >
                  <Unlock className="size-3.5" aria-hidden="true" />
                  Mở khóa
                </Button>
              </div>
              {user?.id === profile.id ? (
                <span className="text-[11px] text-ink-muted">
                  Không thể tự khóa tài khoản Admin đang đăng nhập.
                </span>
              ) : null}
            </div>
          </div>

          <dl className="grid grid-cols-2 divide-x divide-border-subtle bg-subtle sm:grid-cols-4">
            <div className="px-4 py-3">
              <dt className="text-[11px] uppercase tracking-wider text-ink-muted">ELO Rating</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-ink-primary ca-tabular">
                {profile.eloRating}
              </dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-[11px] uppercase tracking-wider text-ink-muted">Danh hiệu</dt>
              <dd className="mt-0.5 text-sm font-medium text-ink-primary">{profile.rankTitle}</dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-[11px] uppercase tracking-wider text-ink-muted">Thắng / Thua / Hòa</dt>
              <dd className="mt-0.5 font-mono text-sm text-ink-primary ca-tabular">
                {profile.winsCount}W / {profile.lossesCount}L / {profile.drawsCount}D
              </dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-[11px] uppercase tracking-wider text-ink-muted">Lý do gần nhất</dt>
              <dd className="mt-0.5 truncate text-xs text-ink-secondary">
                {latestLockState && latestLockState.id === profile.id
                  ? latestLockState.lockedReason || 'Không có'
                  : 'Chưa thay đổi trong phiên'}
              </dd>
            </div>
          </dl>
        </div>
      )}

      {/* Session Audit Log */}
      {sessionLogs.length > 0 ? (
        <section className="flex flex-col gap-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Nhật ký thao tác trong phiên ({sessionLogs.length})
          </h3>
          <div className="rounded-md border border-border-subtle bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tài khoản</TableHead>
                  <TableHead>Trạng thái mới</TableHead>
                  <TableHead>Lý do</TableHead>
                  <TableHead>Thời điểm</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessionLogs.map((entry, idx) => (
                  <TableRow key={`${entry.id}-${entry.updatedAt}-${idx}`}>
                    <TableCell className="font-mono text-xs text-ink-primary">
                      #{entry.id} · @{entry.username}
                    </TableCell>
                    <TableCell>
                      <Badge tone={entry.isLocked ? 'danger' : 'success'} mono>
                        {entry.isLocked ? 'LOCKED' : 'UNLOCKED'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-ink-secondary">
                      {entry.lockedReason || '—'}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-ink-muted ca-tabular">
                      {formatCompactDateTime(entry.updatedAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      ) : null}

      {/* Confirmation Dialog for Lock/Unlock */}
      <Dialog
        open={dialogMode !== null}
        onOpenChange={(open) => {
          if (!open && !submittingLock) {
            setDialogMode(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialogMode === 'lock'
                ? `Khóa tài khoản @${profile?.username ?? ''}?`
                : `Mở khóa tài khoản @${profile?.username ?? ''}?`}
            </DialogTitle>
            <DialogDescription>
              {dialogMode === 'lock'
                ? 'Tài khoản bị khóa sẽ bị từ chối mọi phiên đăng nhập và API request (HTTP 403) cho tới khi được Admin mở lại.'
                : 'Tài khoản sẽ được khôi phục quyền truy cập bình thường và xóa lý do khóa hiện tại.'}
            </DialogDescription>
          </DialogHeader>

          {dialogMode === 'lock' ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="admin-lock-reason">Lý do khóa tài khoản (tùy chọn)</Label>
                <span className="font-mono text-[11px] text-ink-muted ca-tabular">
                  {lockReason.length}/255
                </span>
              </div>
              <Textarea
                id="admin-lock-reason"
                rows={3}
                maxLength={255}
                placeholder="Ví dụ: Vi phạm nội quy gian lận trong contest hoặc spam hệ thống."
                value={lockReason}
                onChange={(e) => setLockReason(e.target.value)}
              />
            </div>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={submittingLock}
              onClick={() => setDialogMode(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant={dialogMode === 'lock' ? 'danger' : 'primary'}
              isLoading={submittingLock}
              onClick={() => void handleConfirmLockAction()}
            >
              {dialogMode === 'lock' ? 'Xác nhận khóa' : 'Xác nhận mở khóa'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
