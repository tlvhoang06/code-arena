import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Crown,
  Link2,
  LogOut,
  Play,
  RefreshCw,
  Repeat2,
  ShieldCheck,
  Swords,
  UserMinus,
} from 'lucide-react';
import { useAuth } from '@/core/auth';
import type { RoomStatus } from '@/core/types/api';
import { cn } from '@/shared/lib/cn';
import { PageHeader } from '@/shared/layouts';
import { resolveRankTier } from '@/shared/lib/rankConfig';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  ErrorState,
  LoadingState,
  MascotSlot,
  RankMedal,
  toast,
} from '@/shared/ui';
import { isMockPrivateRoomApi, type RoomPlayerProfile } from './privateRoomApi';
import { usePrivateRoom } from './usePrivateRoom';

const STATUS_BADGE: Record<
  RoomStatus,
  { tone: 'neutral' | 'warning' | 'success' | 'info' | 'danger'; label: string }
> = {
  WAITING: { tone: 'warning', label: 'Đang chờ' },
  READY: { tone: 'success', label: 'Sẵn sàng' },
  IN_PROGRESS: { tone: 'info', label: 'Đang thi đấu' },
  FINISHED: { tone: 'neutral', label: 'Đã kết thúc' },
  CLOSED: { tone: 'danger', label: 'Đã đóng' },
};

function PlayerSlotCard({
  roleLabel,
  isHostSlot,
  isMe,
  profile,
  fallbackId,
  ready,
  rankedAgreed,
  action,
}: {
  roleLabel: string;
  isHostSlot: boolean;
  isMe: boolean;
  profile: RoomPlayerProfile | undefined;
  fallbackId: number;
  ready: boolean;
  rankedAgreed: boolean;
  action?: React.ReactNode;
}) {
  const displayName = profile?.displayName ?? `Đấu thủ #${fallbackId}`;
  const eloRating = profile?.eloRating ?? 1200;
  const rankTier = resolveRankTier(profile?.rankTitle, eloRating);

  return (
    <section
      aria-label={roleLabel}
      className={cn(
        'flex flex-col gap-4 rounded-lg border bg-surface p-5',
        ready ? 'border-success/50' : 'border-border-subtle'
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isHostSlot ? <Crown className="size-4 text-warning" aria-hidden="true" /> : null}
          <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            {roleLabel}
          </span>
          {isMe ? <Badge tone="brand">Bạn</Badge> : null}
        </div>
        <Badge tone={ready ? 'success' : 'neutral'}>
          {ready ? 'Sẵn sàng' : 'Chưa sẵn sàng'}
        </Badge>
      </div>

      <div className="flex items-center gap-3">
        <RankMedal tier={rankTier} size={44} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold text-ink-primary">{displayName}</p>
          <p className="font-mono text-xs ca-tabular whitespace-nowrap text-ink-muted">
            {profile ? `${eloRating} ELO · ${profile.rankTitle}` : `ID #${fallbackId}`}
          </p>
        </div>
      </div>

      <div className="mt-auto flex min-h-8 flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
        <Badge tone={rankedAgreed ? 'brand' : 'neutral'}>
          <ShieldCheck className="size-3" aria-hidden="true" />
          {rankedAgreed ? 'Đồng ý Ranked' : 'Unranked'}
        </Badge>
        {action}
      </div>
    </section>
  );
}

/**
 * Private Room realtime lobby (`/rooms/:roomCode`) with invite code copy,
 * 2-slot Host/Guest view, Kick & Host Leave confirmation dialogs, 2-party Ranked
 * consent, Ready/Start controls, auto-navigation on match start, and D4 Rematch.
 */
export function PrivateRoomLobbyPage() {
  const { roomCode: rawCode } = useParams<{ roomCode: string }>();
  const { user, isDevMockSession } = useAuth();
  const navigate = useNavigate();

  const lobby = usePrivateRoom({
    roomCode: rawCode,
    user,
    isDevMockSession,
  });

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [kickConfirmOpen, setKickConfirmOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);

  useEffect(() => {
    if (!lobby.startedMatch) {
      return;
    }
    const target =
      lobby.startedMatch.mode === 'TURN_BASED'
        ? `/matches/${lobby.startedMatch.matchId}/turn-based`
        : `/matches/${lobby.startedMatch.matchId}`;
    navigate(target, { replace: true });
  }, [lobby.startedMatch, navigate]);

  const handleCopyCode = () => {
    if (!lobby.room) return;
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
    void navigator.clipboard?.writeText(lobby.room.roomCode).catch(() => {});
    toast.success(`Đã sao chép mã ${lobby.room.roomCode}.`);
  };

  const handleCopyLink = () => {
    if (!lobby.room) return;
    const url = `${window.location.origin}/rooms/${lobby.room.roomCode}`;
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
    void navigator.clipboard?.writeText(url).catch(() => {});
    toast.success('Đã sao chép đường dẫn mời vào phòng.');
  };

  const handleLeaveConfirmed = async () => {
    setLeaveConfirmOpen(false);
    const res = await lobby.leaveRoom();
    if (res) {
      toast('Đã rời khỏi phòng riêng.');
      navigate('/rooms', { replace: true });
    }
  };

  const handleKickConfirmed = async () => {
    setKickConfirmOpen(false);
    await lobby.kickGuest();
  };

  const handleRematch = async () => {
    const newCode = await lobby.rematch();
    if (newCode) {
      navigate(`/rooms/${newCode}`);
    }
  };

  if (lobby.loading) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          breadcrumbs={[
            { label: 'Arena', to: '/' },
            { label: 'Phòng riêng', to: '/rooms' },
            { label: lobby.roomCode || 'Phòng chờ' },
          ]}
          title="Đang tải phòng chờ..."
        />
        <LoadingState variant="skeleton" rows={4} label="Đang đồng bộ thông tin phòng..." />
      </div>
    );
  }

  if (lobby.loadError || !lobby.room) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          breadcrumbs={[
            { label: 'Arena', to: '/' },
            { label: 'Phòng riêng', to: '/rooms' },
            { label: lobby.roomCode || 'Không tìm thấy' },
          ]}
          title="Không thể mở phòng riêng"
        />
        <ErrorState
          title="Không tìm thấy phòng chờ"
          message={lobby.loadError?.message ?? 'Mã phòng không tồn tại hoặc đã bị đóng.'}
          onRetry={() => void lobby.reload()}
        />
        <div className="flex justify-center">
          <Button asChild variant="outline">
            <Link to="/rooms">Về sảnh Phòng riêng</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (lobby.kickedMe) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          breadcrumbs={[
            { label: 'Arena', to: '/' },
            { label: 'Phòng riêng', to: '/rooms' },
            { label: lobby.room.roomCode },
          ]}
          title="Bạn đã bị mời khỏi phòng"
        />
        <ErrorState
          title="Quyền truy cập đã kết thúc"
          message="Chủ phòng đã mời bạn ra khỏi phòng này. Bạn không thể tham gia lại phòng cũ."
        />
        <div className="flex justify-center">
          <Button asChild variant="primary">
            <Link to="/rooms">Quay về Phòng riêng</Link>
          </Button>
        </div>
      </div>
    );
  }

  const room = lobby.room;
  const isHost = Boolean(user && room.hostId === user.id);
  const isGuest = Boolean(user && room.guestId === user.id);
  const isMember = isHost || isGuest;
  const isOpen = room.status === 'WAITING' || room.status === 'READY';
  const myReady = isHost ? room.hostReady : isGuest ? room.guestReady : false;
  const myRankedAgreed = isHost
    ? room.hostRankedAgreed
    : isGuest
      ? room.guestRankedAgreed
      : false;
  const statusInfo = STATUS_BADGE[room.status];
  const canJoinAsVisitor = !isMember && room.status === 'WAITING' && room.guestId === null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        breadcrumbs={[
          { label: 'Arena', to: '/' },
          { label: 'Phòng riêng', to: '/rooms' },
          { label: room.roomCode },
        ]}
        title={`Phòng chờ ${room.roomCode}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {lobby.api.isMock ? <Badge tone="warning">Chế độ mẫu</Badge> : null}
            <Badge tone={statusInfo.tone}>{statusInfo.label}</Badge>
          </div>
        }
      />

      {/* Invite code strip */}
      <section
        aria-label="Thông tin và mã mời phòng"
        className="flex flex-col gap-4 rounded-lg border border-border-subtle bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Mã phòng
            </span>
            <span className="font-mono text-2xl font-bold tracking-[0.2em] ca-tabular whitespace-nowrap text-ink-primary">
              {room.roomCode}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">
              {room.mode === 'TURN_BASED' ? (
                <Repeat2 className="size-3" aria-hidden="true" />
              ) : (
                <Swords className="size-3" aria-hidden="true" />
              )}
              {room.mode === 'TURN_BASED' ? 'Đấu luân phiên' : '1vs1 Tốc độ'}
            </Badge>
            <Badge tone="neutral" mono>
              <Clock className="size-3" aria-hidden="true" />
              {room.durationMinutes} phút
            </Badge>
            <Badge tone={room.isRanked ? 'brand' : 'neutral'}>
              <ShieldCheck className="size-3" aria-hidden="true" />
              {room.isRanked ? 'Ranked' : 'Unranked'}
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyCode}
            className="[@media(pointer:coarse)]:min-h-11"
          >
            {copiedCode ? (
              <Check className="size-3.5 text-success" aria-hidden="true" />
            ) : (
              <Copy className="size-3.5" aria-hidden="true" />
            )}
            Sao chép mã
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleCopyLink}
            className="[@media(pointer:coarse)]:min-h-11"
          >
            {copiedLink ? (
              <Check className="size-3.5 text-success" aria-hidden="true" />
            ) : (
              <Link2 className="size-3.5" aria-hidden="true" />
            )}
            Sao chép link
          </Button>
        </div>
      </section>

      {lobby.actionError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-danger/30 bg-[var(--ca-danger-soft)] px-4 py-3 text-sm text-danger"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{lobby.actionError}</span>
        </div>
      ) : null}

      {canJoinAsVisitor ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand/30 bg-[var(--ca-accent-soft)] p-4">
          <p className="text-sm font-medium text-ink-primary">
            Phòng đang còn trống vị trí Khách. Tham gia ngay để chuẩn bị thi đấu.
          </p>
          <Button
            type="button"
            variant="tactile"
            isLoading={lobby.busyAction === 'join'}
            onClick={() => void lobby.joinThisRoom()}
            className="[@media(pointer:coarse)]:min-h-11"
          >
            Tham gia phòng {room.roomCode}
          </Button>
        </div>
      ) : null}

      {/* 2-slot Host / Guest Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <PlayerSlotCard
          roleLabel="Chủ phòng (Host)"
          isHostSlot
          isMe={isHost}
          profile={lobby.profiles[room.hostId]}
          fallbackId={room.hostId}
          ready={room.hostReady}
          rankedAgreed={room.hostRankedAgreed}
        />

        {room.guestId !== null ? (
          <PlayerSlotCard
            roleLabel="Khách (Guest)"
            isHostSlot={false}
            isMe={isGuest}
            profile={lobby.profiles[room.guestId]}
            fallbackId={room.guestId}
            ready={room.guestReady}
            rankedAgreed={room.guestRankedAgreed}
            action={
              isHost && isOpen ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setKickConfirmOpen(true)}
                  disabled={lobby.busyAction !== null}
                  className="text-danger hover:bg-[var(--ca-danger-soft)] hover:text-danger [@media(pointer:coarse)]:min-h-11"
                >
                  <UserMinus className="size-3.5" aria-hidden="true" />
                  Kick
                </Button>
              ) : null
            }
          />
        ) : (
          <section
            aria-label="Khách (Guest)"
            className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border-muted bg-subtle/40 p-6 text-center"
          >
            <MascotSlot mood="waiting" size="sm" />
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-ink-primary">Đang chờ đối thủ vào phòng</p>
              <p className="text-xs text-ink-muted">
                Gửi mã <span className="font-mono font-semibold ca-tabular">{room.roomCode}</span> cho bạn bè.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyCode}
              className="[@media(pointer:coarse)]:min-h-11"
            >
              <Copy className="size-3.5" aria-hidden="true" />
              Sao chép mã
            </Button>
          </section>
        )}
      </div>

      {/* Ranked consent toggle panel */}
      {isMember && isOpen ? (
        <section
          aria-label="Đồng thuận chế độ Ranked"
          className="flex flex-col gap-3 rounded-lg border border-border-subtle bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink-primary">
                Tính điểm ELO (Ranked) — {room.isRanked ? 'Đã bật' : 'Chưa bật'}
              </p>
              <p className="text-xs text-ink-muted">
                Thay đổi trạng thái Ranked sẽ đặt lại nút Sẵn sàng của cả hai đấu thủ.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="text-xs font-medium text-ink-secondary">
              {myRankedAgreed ? 'Bạn đã đồng ý' : 'Chưa đồng ý'}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={myRankedAgreed}
              aria-label="Xác nhận chế độ Ranked"
              disabled={lobby.busyAction !== null}
              onClick={() => void lobby.toggleRankedConsent(!myRankedAgreed)}
              className={cn(
                'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ca-focus-ring)] disabled:cursor-not-allowed disabled:opacity-50',
                myRankedAgreed
                  ? 'border-brand bg-brand'
                  : 'border-border-muted bg-elevated'
              )}
            >
              <span
                className={cn(
                  'inline-block size-4 rounded-full transition-transform',
                  myRankedAgreed
                    ? 'translate-x-6 bg-brand-foreground'
                    : 'translate-x-1 bg-ink-secondary'
                )}
              />
            </button>
          </div>
        </section>
      ) : null}

      {/* Closed / Finished status notice */}
      {room.status === 'CLOSED' ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/30 bg-[var(--ca-danger-soft)] p-4"
        >
          <span className="text-sm font-medium text-danger">
            {lobby.expiredNotice
              ? 'Phòng đã tự đóng do không hoạt động quá 15 phút.'
              : 'Phòng chờ đã được đóng.'}
          </span>
          <Button asChild variant="outline" size="sm" className="[@media(pointer:coarse)]:min-h-11">
            <Link to="/rooms">Tạo phòng mới</Link>
          </Button>
        </div>
      ) : null}

      {/* Action footer */}
      <div className="flex flex-col-reverse gap-3 border-t border-border-subtle pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          {isMember && isOpen ? (
            <Button
              type="button"
              variant="ghost"
              disabled={lobby.busyAction !== null}
              onClick={() => {
                if (isHost) {
                  setLeaveConfirmOpen(true);
                } else {
                  void handleLeaveConfirmed();
                }
              }}
              className="text-danger hover:bg-[var(--ca-danger-soft)] hover:text-danger [@media(pointer:coarse)]:min-h-11"
            >
              <LogOut className="size-4" aria-hidden="true" />
              Rời phòng
            </Button>
          ) : (
            <Button asChild variant="ghost" className="[@media(pointer:coarse)]:min-h-11">
              <Link to="/rooms">Về sảnh Phòng riêng</Link>
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isMember && isOpen ? (
            <>
              <Button
                type="button"
                variant={myReady ? 'secondary' : 'outline'}
                isLoading={lobby.busyAction === 'ready'}
                disabled={lobby.busyAction !== null && lobby.busyAction !== 'ready'}
                onClick={() => void lobby.toggleReady(!myReady)}
                className="[@media(pointer:coarse)]:min-h-11"
              >
                <Check className="size-4" aria-hidden="true" />
                {myReady ? 'Hủy sẵn sàng' : 'Sẵn sàng'}
              </Button>

              {isHost ? (
                <Button
                  type="button"
                  variant="tactile"
                  isLoading={lobby.busyAction === 'start'}
                  disabled={room.status !== 'READY' || lobby.busyAction !== null}
                  onClick={() => void lobby.startMatch()}
                  className="[@media(pointer:coarse)]:min-h-11"
                >
                  <Play className="size-4" aria-hidden="true" />
                  Bắt đầu trận đấu
                </Button>
              ) : null}
            </>
          ) : null}

          {room.status === 'FINISHED' ? (
            <>
              <Button asChild variant="outline" className="[@media(pointer:coarse)]:min-h-11">
                <Link to="/rooms">Về sảnh</Link>
              </Button>
              <Button
                type="button"
                variant="tactile"
                isLoading={lobby.busyAction === 'rematch'}
                onClick={() => void handleRematch()}
                className="[@media(pointer:coarse)]:min-h-11"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                Đấu lại (Rematch)
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {/* Compact DEV-only simulation controls (visible ONLY when mock API is active) */}
      {isMockPrivateRoomApi(lobby.api) ? (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-dashed border-border-muted bg-subtle/40 px-3 py-2 text-xs text-ink-muted">
          <span className="font-semibold text-ink-secondary">Mô phỏng nhanh (DEV):</span>
          {room.guestId === null && isOpen ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                if (isMockPrivateRoomApi(lobby.api)) {
                  lobby.api.simulateGuestJoin(room.roomCode);
                }
              }}
            >
              Khách vào phòng
            </Button>
          ) : null}
          {room.guestId !== null && isOpen ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (isMockPrivateRoomApi(lobby.api)) {
                    lobby.api.simulateOpponentReady(room.roomCode, !(isHost ? room.guestReady : room.hostReady));
                  }
                }}
              >
                Đối thủ Ready
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (isMockPrivateRoomApi(lobby.api)) {
                    lobby.api.simulateOpponentRankedConsent(
                      room.roomCode,
                      !(isHost ? room.guestRankedAgreed : room.hostRankedAgreed)
                    );
                  }
                }}
              >
                Đối thủ bật Ranked
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (isMockPrivateRoomApi(lobby.api)) {
                    lobby.api.simulateMatchFinished(room.roomCode);
                  }
                }}
              >
                Kết thúc trận (test Rematch)
              </Button>
            </>
          ) : null}
        </div>
      ) : null}

      {/* Kick guest confirmation Dialog */}
      <Dialog open={kickConfirmOpen} onOpenChange={setKickConfirmOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Mời đối thủ khỏi phòng?</DialogTitle>
            <DialogDescription>
              Người chơi này sẽ bị đưa ra khỏi phòng và không thể dùng lại mã{' '}
              <span className="font-mono font-semibold ca-tabular">{room.roomCode}</span>.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setKickConfirmOpen(false)}>
              Hủy
            </Button>
            <Button
              type="button"
              variant="danger"
              isLoading={lobby.busyAction === 'kick'}
              onClick={() => void handleKickConfirmed()}
            >
              Xác nhận Kick
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Host leave room confirmation Dialog */}
      <Dialog open={leaveConfirmOpen} onOpenChange={setLeaveConfirmOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Đóng phòng hiện tại?</DialogTitle>
            <DialogDescription>
              Bạn là Chủ phòng. Rời đi sẽ đóng phòng{' '}
              <span className="font-mono font-semibold ca-tabular">{room.roomCode}</span> ngay lập tức.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setLeaveConfirmOpen(false)}>
              Ở lại phòng
            </Button>
            <Button
              type="button"
              variant="danger"
              isLoading={lobby.busyAction === 'leave'}
              onClick={() => void handleLeaveConfirmed()}
            >
              Đóng và rời phòng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
