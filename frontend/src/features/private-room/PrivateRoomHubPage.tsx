import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  KeyRound,
  Plus,
  Repeat2,
  ShieldCheck,
  Swords,
} from 'lucide-react';
import { useAuth } from '@/core/auth';
import type { ActiveSessionResponse, RoomMode } from '@/core/types/api';
import { cn } from '@/shared/lib/cn';
import { PageHeader } from '@/shared/layouts';
import { Badge, Button, Input, Label, RoomCodeInput, type RoomCodeStatus } from '@/shared/ui';
import {
  createMockPrivateRoomApi,
  DEFAULT_DURATION_MINUTES,
  extractRoomApiError,
  httpPrivateRoomApi,
  isRoomMockFlagEnabled,
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
  normalizeRoomCode,
  ROOM_CODE_LENGTH,
  TURN_BASED_DURATION_MINUTES,
} from './privateRoomApi';

const DURATION_PRESETS = [15, 30, 45, 60] as const;

/**
 * Private Room hub (`/rooms`) for joining an existing room by 6-character code
 * or creating a new `SOLO` / `TURN_BASED` lobby with optional Ranked proposal.
 */
export function PrivateRoomHubPage() {
  const { user, isDevMockSession } = useAuth();
  const navigate = useNavigate();

  const api = useMemo(
    () =>
      isDevMockSession || isRoomMockFlagEnabled
        ? createMockPrivateRoomApi(user)
        : httpPrivateRoomApi,
    [isDevMockSession, user]
  );

  const [activeSession, setActiveSession] = useState<ActiveSessionResponse | null>(null);

  const [joinCode, setJoinCode] = useState('');
  const [joinStatus, setJoinStatus] = useState<RoomCodeStatus>('idle');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const [mode, setMode] = useState<RoomMode>('SOLO');
  const [durationInput, setDurationInput] = useState<string>(String(DEFAULT_DURATION_MINUTES));
  const [requestRanked, setRequestRanked] = useState<boolean>(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void api
      .getActiveSession()
      .then((res) => {
        if (active) {
          setActiveSession(res);
        }
      })
      .catch(() => {
        // Non-blocking recovery probe.
      });
    return () => {
      active = false;
    };
  }, [api]);

  const activeMatch = activeSession?.match;
  const activeRoom = activeSession?.room;
  const hasRecoverableMatch = activeMatch?.status === 'IN_PROGRESS';
  const hasRecoverableRoom =
    Boolean(activeRoom) &&
    activeRoom?.status !== 'CLOSED' &&
    activeRoom?.status !== 'FINISHED';

  const handleJoin = async (rawOverride?: string) => {
    const code = normalizeRoomCode(rawOverride ?? joinCode);
    if (code.length !== ROOM_CODE_LENGTH) {
      setJoinStatus('error');
      setJoinError('Vui lòng nhập đủ 6 ký tự mã phòng.');
      return;
    }
    if (joining) {
      return;
    }

    setJoining(true);
    setJoinStatus('checking');
    setJoinError(null);
    try {
      const joined = await api.joinRoom(code);
      setJoinStatus('valid');
      navigate(`/rooms/${joined.roomCode}`);
    } catch (error) {
      const parsed = extractRoomApiError(error);
      setJoinStatus('error');
      setJoinError(parsed.message);
    } finally {
      setJoining(false);
    }
  };

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (creating) {
      return;
    }

    const parsedDuration = Number(durationInput);
    if (
      mode === 'SOLO' &&
      (!Number.isFinite(parsedDuration) ||
        parsedDuration < MIN_DURATION_MINUTES ||
        parsedDuration > MAX_DURATION_MINUTES)
    ) {
      setCreateError(
        `Thời lượng trận SOLO phải từ ${MIN_DURATION_MINUTES} đến ${MAX_DURATION_MINUTES} phút.`
      );
      return;
    }

    setCreating(true);
    setCreateError(null);
    try {
      const created = await api.createRoom({
        mode,
        durationMinutes:
          mode === 'TURN_BASED' ? TURN_BASED_DURATION_MINUTES : Math.round(parsedDuration),
        isRanked: requestRanked,
      });
      navigate(`/rooms/${created.roomCode}`);
    } catch (error) {
      setCreateError(extractRoomApiError(error).message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        breadcrumbs={[{ label: 'Arena', to: '/' }, { label: 'Phòng riêng' }]}
        title="Phòng riêng (Private Room)"
        description="Tạo phòng đấu cùng bạn bè hoặc nhập mã mời 6 ký tự."
        actions={
          api.isMock ? <Badge tone="warning">Chế độ mẫu</Badge> : undefined
        }
      />

      {hasRecoverableMatch && activeMatch ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand/30 bg-[var(--ca-accent-soft)] px-4 py-3 text-sm"
        >
          <div className="flex min-w-0 items-center gap-2">
            <Swords className="size-4 shrink-0 text-brand" aria-hidden="true" />
            <span className="font-medium text-ink-primary">
              Bạn đang có trận đấu #{activeMatch.id} chưa kết thúc
            </span>
          </div>
          <Button asChild variant="outline" size="sm" className="[@media(pointer:coarse)]:min-h-11">
            <Link
              to={
                activeMatch.mode === 'TURN_BASED'
                  ? `/matches/${activeMatch.id}/turn-based`
                  : `/matches/${activeMatch.id}`
              }
            >
              Quay lại trận
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      ) : hasRecoverableRoom && activeRoom ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-muted bg-elevated px-4 py-3 text-sm"
        >
          <div className="flex min-w-0 items-center gap-2">
            <KeyRound className="size-4 shrink-0 text-brand" aria-hidden="true" />
            <span className="font-medium text-ink-primary">
              Bạn đang tham gia phòng{' '}
              <span className="font-mono ca-tabular whitespace-nowrap">{activeRoom.roomCode}</span>
            </span>
          </div>
          <Button asChild variant="outline" size="sm" className="[@media(pointer:coarse)]:min-h-11">
            <Link to={`/rooms/${activeRoom.roomCode}`}>
              Mở phòng chờ
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section
          aria-label="Tham gia bằng mã phòng"
          className="flex flex-col justify-between gap-6 rounded-lg border border-border-subtle bg-surface p-6 lg:col-span-6"
        >
          <div className="flex flex-1 flex-col gap-4">
            <div className="flex items-center gap-2">
              <KeyRound className="size-4 text-brand" aria-hidden="true" />
              <h2 className="text-base font-semibold tracking-tight text-ink-primary">
                Tham gia phòng
              </h2>
            </div>

            <div className="my-auto flex flex-col gap-2 py-4">
              <span className="text-sm font-medium text-ink-primary">Mã phòng 6 ký tự</span>
              <div className="pt-1">
                <RoomCodeInput
                  value={joinCode}
                  onChange={(next) => {
                    setJoinCode(next);
                    if (joinStatus !== 'idle') {
                      setJoinStatus('idle');
                    }
                    if (joinError) {
                      setJoinError(null);
                    }
                  }}
                  onComplete={(code) => void handleJoin(code)}
                  length={ROOM_CODE_LENGTH}
                  mode="alphanumeric"
                  status={joinStatus}
                  disabled={joining}
                  ariaLabel="Mã phòng 6 ký tự"
                />
              </div>
              {api.isMock ? (
                <p className="text-xs text-ink-muted">
                  Phòng mẫu sẵn có:{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setJoinCode('DEMO26');
                      setJoinStatus('idle');
                      setJoinError(null);
                    }}
                    className="cursor-pointer font-mono font-semibold text-ink-primary underline underline-offset-2 ca-tabular"
                  >
                    DEMO26
                  </button>
                </p>
              ) : null}
            </div>

            {joinError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-danger/30 bg-[var(--ca-danger-soft)] px-3 py-2.5 text-xs text-danger"
              >
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>{joinError}</span>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-border-subtle pt-4">
            <span className="text-xs text-ink-muted">
              Hỗ trợ dán trực tiếp mã mời.
            </span>
            <Button
              type="button"
              variant="outline"
              isLoading={joining}
              disabled={normalizeRoomCode(joinCode).length !== ROOM_CODE_LENGTH}
              onClick={() => void handleJoin()}
              className="[@media(pointer:coarse)]:min-h-11"
            >
              Vào phòng
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </section>

        <form
          onSubmit={(e) => void handleCreate(e)}
          aria-label="Tạo phòng riêng mới"
          className="flex flex-col justify-between gap-6 rounded-lg border border-border-subtle bg-surface p-6 lg:col-span-6"
        >
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <Plus className="size-4 text-brand" aria-hidden="true" />
              <h2 className="text-base font-semibold tracking-tight text-ink-primary">
                Tạo phòng mới
              </h2>
            </div>

            <div className="flex flex-col gap-2">
              <Label>Chế độ đấu</Label>
              <div
                role="radiogroup"
                aria-label="Chọn chế độ đấu"
                className="grid grid-cols-2 gap-2"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={mode === 'SOLO'}
                  onClick={() => {
                    setMode('SOLO');
                    setCreateError(null);
                  }}
                  className={cn(
                    'flex cursor-pointer flex-col items-start gap-1 rounded-md border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ca-focus-ring)] [@media(pointer:coarse)]:min-h-11',
                    mode === 'SOLO'
                      ? 'border-brand bg-[var(--ca-accent-soft)] text-ink-primary'
                      : 'border-border-subtle bg-subtle/60 text-ink-secondary hover:bg-surface-hover'
                  )}
                >
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                    <Swords className="size-3.5" aria-hidden="true" />
                    1vs1 Tốc độ
                  </span>
                  <span className="text-xs text-ink-muted">SOLO</span>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={mode === 'TURN_BASED'}
                  onClick={() => {
                    setMode('TURN_BASED');
                    setCreateError(null);
                  }}
                  className={cn(
                    'flex cursor-pointer flex-col items-start gap-1 rounded-md border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ca-focus-ring)] [@media(pointer:coarse)]:min-h-11',
                    mode === 'TURN_BASED'
                      ? 'border-brand bg-[var(--ca-accent-soft)] text-ink-primary'
                      : 'border-border-subtle bg-subtle/60 text-ink-secondary hover:bg-surface-hover'
                  )}
                >
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                    <Repeat2 className="size-3.5" aria-hidden="true" />
                    Đấu luân phiên
                  </span>
                  <span className="text-xs text-ink-muted">TURN_BASED</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="room-duration-input" className="inline-flex items-center gap-1.5">
                <Clock className="size-3.5 text-ink-muted" aria-hidden="true" />
                Thời lượng (phút)
              </Label>

              {mode === 'TURN_BASED' ? (
                <div className="rounded-md border border-border-subtle bg-subtle/60 px-3 py-2.5 text-sm font-medium text-ink-secondary ca-tabular">
                  60 phút (6 lượt × 10 phút)
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    {DURATION_PRESETS.map((preset) => {
                      const active = Number(durationInput) === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setDurationInput(String(preset));
                            setCreateError(null);
                          }}
                          className={cn(
                            'h-9 cursor-pointer rounded-sm border px-2.5 font-mono text-xs font-medium ca-tabular transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ca-focus-ring)] [@media(pointer:coarse)]:min-h-11',
                            active
                              ? 'border-brand bg-[var(--ca-accent-soft)] text-ink-primary'
                              : 'border-border-subtle bg-subtle/60 text-ink-secondary hover:bg-surface-hover'
                          )}
                        >
                          {preset}m
                        </button>
                      );
                    })}
                  </div>
                  <Input
                    id="room-duration-input"
                    type="number"
                    min={MIN_DURATION_MINUTES}
                    max={MAX_DURATION_MINUTES}
                    step={1}
                    value={durationInput}
                    onChange={(event) => {
                      setDurationInput(event.target.value);
                      setCreateError(null);
                    }}
                    className="h-9 w-24 font-mono text-base ca-tabular md:text-sm"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 rounded-md border border-border-subtle bg-subtle/60 px-3 py-2.5">
              <div className="flex min-w-0 items-start gap-2">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink-primary">Đề xuất tính điểm ELO</p>
                  <p className="text-xs text-ink-muted">
                    Chỉ bật Ranked khi cả Chủ phòng và Khách cùng đồng ý.
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={requestRanked}
                aria-label="Đề xuất chế độ Ranked"
                onClick={() => setRequestRanked((prev) => !prev)}
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ca-focus-ring)]',
                  requestRanked
                    ? 'border-brand bg-brand'
                    : 'border-border-muted bg-elevated'
                )}
              >
                <span
                  className={cn(
                    'inline-block size-4 rounded-full transition-transform',
                    requestRanked
                      ? 'translate-x-6 bg-brand-foreground'
                      : 'translate-x-1 bg-ink-secondary'
                  )}
                />
              </button>
            </div>

            {createError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-danger/30 bg-[var(--ca-danger-soft)] px-3 py-2.5 text-xs text-danger"
              >
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>{createError}</span>
              </div>
            ) : null}
          </div>

          <div className="flex justify-end border-t border-border-subtle pt-4">
            <Button
              type="submit"
              variant="tactile"
              isLoading={creating}
              className="w-full sm:w-auto [@media(pointer:coarse)]:min-h-11"
            >
              <Plus className="size-4" aria-hidden="true" />
              Tạo phòng đấu
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
