import { AlertCircle, Clock, RotateCcw, X } from 'lucide-react';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  MatchmakingRadar,
} from '@/shared/ui';
import type { MatchmakingPhase, QueueState } from './useMatchmaking';

export interface MatchmakingQueueModalProps {
  phase: MatchmakingPhase;
  queueState: (QueueState & { elapsedSeconds: number; tolerance: number }) | null;
  errorMessage: string | null;
  isMock?: boolean;
  onCancel: () => void;
  onRetry: () => void;
  onDismiss: () => void;
}

/**
 * Dashboard matchmaking queue modal wrapping the catalog `MatchmakingRadar`
 * with live elapsed timer, expanding ELO window, and honest timeout/error states.
 */
export function MatchmakingQueueModal({
  phase,
  queueState,
  errorMessage,
  isMock = false,
  onCancel,
  onRetry,
  onDismiss,
}: MatchmakingQueueModalProps) {
  const open =
    phase === 'joining' || phase === 'searching' || phase === 'expired' || phase === 'error';

  const isScanning = phase === 'joining' || phase === 'searching';
  const eloRating = queueState?.eloRating ?? 1200;
  const tolerance = queueState?.tolerance ?? 100;
  const elapsedSeconds = queueState?.elapsedSeconds ?? 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          if (isScanning) {
            onCancel();
          } else {
            onDismiss();
          }
        }
      }}
    >
      <DialogContent
        className="max-w-md"
        onInteractOutside={(event) => {
          if (isScanning) {
            event.preventDefault();
          }
        }}
      >
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle>
              {phase === 'expired'
                ? 'Hết thời gian chờ'
                : phase === 'error'
                  ? 'Không thể tìm trận'
                  : 'Đang tìm đối thủ 1vs1'}
            </DialogTitle>
            <Badge tone="brand">Ranked</Badge>
            {isMock ? <Badge tone="neutral">Chế độ mẫu</Badge> : null}
          </div>
          <DialogDescription>
            {phase === 'expired'
              ? 'Hàng chờ đã hết hạn sau 3 phút mà chưa tìm được đối thủ phù hợp.'
              : phase === 'error'
                ? 'Không thể bắt đầu hàng chờ lúc này. Kiểm tra lại phiên thi đấu hoặc thử lại.'
                : 'Hệ thống tự động mở rộng khoảng ELO sau mỗi 15 giây (tối đa 3 phút).'}
          </DialogDescription>
        </DialogHeader>

        {isScanning ? (
          <div className="flex flex-col gap-4">
            <MatchmakingRadar
              scanning={true}
              eloRating={eloRating}
              tolerance={tolerance}
              elapsedSeconds={elapsedSeconds}
              statusText={
                phase === 'joining'
                  ? 'Đang đăng ký vào hàng chờ...'
                  : `Đang quét đối thủ trong dải ${Math.max(0, eloRating - tolerance)}–${eloRating + tolerance} ELO`
              }
              className="border-border-subtle bg-subtle/40"
            />
            <DialogFooter className="gap-2 sm:justify-between">
              <span className="flex items-center gap-1.5 text-xs text-ink-muted">
                <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="ca-tabular whitespace-nowrap">Tối đa 03:00</span>
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onCancel}
                className="[@media(pointer:coarse)]:min-h-11"
              >
                <X className="size-4" aria-hidden="true" />
                Hủy tìm trận
              </Button>
            </DialogFooter>
          </div>
        ) : phase === 'expired' ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-3 rounded-md border border-border-subtle bg-subtle/50 p-3 text-xs text-ink-secondary">
              <Clock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
              <p>Hiện chưa có đấu thủ cùng dải ELO đang online. Bạn có thể thử tìm lại hoặc tạo Phòng riêng.</p>
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={onDismiss}
                className="[@media(pointer:coarse)]:min-h-11"
              >
                Đóng
              </Button>
              <Button
                type="button"
                variant="tactile"
                onClick={onRetry}
                className="[@media(pointer:coarse)]:min-h-11"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                Tìm trận lại
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div
              role="alert"
              className="flex items-start gap-3 rounded-md border border-danger/40 bg-danger-soft p-3 text-xs text-ink-primary"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />
              <p>{errorMessage ?? 'Không thể kết nối hàng chờ tìm trận lúc này.'}</p>
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={onDismiss}
                className="[@media(pointer:coarse)]:min-h-11"
              >
                Đóng
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={onRetry}
                className="[@media(pointer:coarse)]:min-h-11"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                Thử lại
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
