import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { RecentMatchSummary } from '@/core/types/api';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  RollingNumber,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui';
import { RankBadge } from './RankBadge';

export function formatShortDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getInitials(displayName: string, username: string): string {
  const source = displayName.trim() || username.trim() || '?';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export interface ProfileSummaryCardProps {
  displayName: string;
  username: string;
  email?: string;
  avatarUrl: string | null;
  eloRating: number;
  rankTitle: string;
  winsCount: number;
  lossesCount: number;
  drawsCount: number;
  createdAt: string;
  eloDelta?: number;
  actions?: ReactNode;
}

/**
 * Shared profile summary header card with safe local initials fallback, ELO RollingNumber, and W/L/D stats.
 */
export function ProfileSummaryCard({
  displayName,
  username,
  email,
  avatarUrl,
  eloRating,
  rankTitle,
  winsCount,
  lossesCount,
  drawsCount,
  createdAt,
  eloDelta,
  actions,
}: ProfileSummaryCardProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);
  const totalMatches = winsCount + lossesCount + drawsCount;
  const winRate =
    totalMatches > 0 ? `${((winsCount / totalMatches) * 100).toFixed(1)}%` : '0.0%';

  const shouldRenderImg = Boolean(avatarUrl && avatarUrl.trim().length > 0 && !avatarFailed);

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {shouldRenderImg ? (
              <img
                src={avatarUrl!}
                alt={displayName}
                width={64}
                height={64}
                decoding="async"
                onError={() => setAvatarFailed(true)}
                className="size-16 shrink-0 rounded-xl border border-border-muted object-cover"
              />
            ) : (
              <div
                aria-hidden="true"
                className="grid size-16 shrink-0 place-items-center rounded-xl border border-brand/30 bg-brand-soft text-lg font-bold text-brand"
              >
                {getInitials(displayName, username)}
              </div>
            )}

            <div className="min-w-0 flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-xl font-bold text-ink-primary">{displayName}</h2>
                <RankBadge rankTitle={rankTitle} />
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
                <span className="font-mono">@{username}</span>
                {email ? <span>{email}</span> : null}
                <span>Tham gia: {formatShortDateTime(createdAt)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-lg border border-border-subtle bg-subtle/50 px-4 py-3">
              <div className="text-xs font-medium text-ink-muted">Chỉ số ELO</div>
              <RollingNumber
                value={eloRating}
                delta={eloDelta}
                deltaLabel={typeof eloDelta === 'number' ? 'trận gần nhất' : undefined}
                size="lg"
                ariaLabel={`ELO ${eloRating.toLocaleString('en-US')}`}
              />
            </div>
            {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-md border border-border-subtle bg-subtle/40 px-3 py-2.5">
            <div className="text-xs text-ink-muted">Thắng</div>
            <div
              data-testid="stat-wins"
              className="mt-1 font-mono text-lg font-bold ca-tabular tabular-nums text-success"
            >
              {winsCount}
            </div>
          </div>
          <div className="rounded-md border border-border-subtle bg-subtle/40 px-3 py-2.5">
            <div className="text-xs text-ink-muted">Thua</div>
            <div
              data-testid="stat-losses"
              className="mt-1 font-mono text-lg font-bold ca-tabular tabular-nums text-danger"
            >
              {lossesCount}
            </div>
          </div>
          <div className="rounded-md border border-border-subtle bg-subtle/40 px-3 py-2.5">
            <div className="text-xs text-ink-muted">Hòa</div>
            <div
              data-testid="stat-draws"
              className="mt-1 font-mono text-lg font-bold ca-tabular tabular-nums text-warning"
            >
              {drawsCount}
            </div>
          </div>
          <div className="rounded-md border border-border-subtle bg-subtle/40 px-3 py-2.5">
            <div className="text-xs text-ink-muted">Tỉ lệ thắng ({totalMatches} trận)</div>
            <div className="mt-1 font-mono text-lg font-bold ca-tabular tabular-nums text-ink-primary">
              {winRate}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

const MATCH_RESULT_TONE: Record<RecentMatchSummary['result'], 'success' | 'danger' | 'warning'> = {
  WIN: 'success',
  LOSS: 'danger',
  DRAW: 'warning',
};

function formatDelta(delta: number | null): string {
  if (delta === null) {
    return '—';
  }
  return delta > 0 ? `+${delta}` : String(delta);
}

/**
 * Responsive recent matches viewer: desktop table + mobile stacked cards under 640px.
 */
export function MatchHistorySection({ matches }: { matches: RecentMatchSummary[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Lịch sử đấu gần đây</CardTitle>
        <CardDescription>Tổng hợp các trận đấu Ranked & Casual gần nhất</CardDescription>
      </CardHeader>
      <CardContent>
        {matches.length === 0 ? (
          <EmptyState
            title="Chưa có trận đấu nào"
            description="Hãy tham gia đấu 1v1 hoặc luyện tập để ghi lại lịch sử thi đấu."
            className="py-6"
          />
        ) : (
          <>
            <div className="hidden sm:block">
              <Table caption="Lịch sử đấu gần đây">
                <TableHeader>
                  <TableRow>
                    <TableHead>Trận</TableHead>
                    <TableHead>Chế độ</TableHead>
                    <TableHead>Đối thủ</TableHead>
                    <TableHead>Kết quả</TableHead>
                    <TableHead className="text-right">Biến động ELO</TableHead>
                    <TableHead className="text-right">Thời gian</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {matches.map((match) => (
                    <TableRow key={match.matchId}>
                      <TableCell className="font-mono ca-tabular tabular-nums text-ink-muted">
                        #{match.matchId}
                      </TableCell>
                      <TableCell>
                        <Badge tone="neutral">{match.mode}</Badge>
                      </TableCell>
                      <TableCell>
                        {match.opponentId ? (
                          <Link
                            to={`/users/${match.opponentId}`}
                            className="font-medium text-ink-primary hover:text-brand hover:underline"
                          >
                            {match.opponentDisplayName}
                          </Link>
                        ) : (
                          <span className="font-medium text-ink-primary">
                            {match.opponentDisplayName}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge tone={MATCH_RESULT_TONE[match.result]}>{match.result}</Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono ca-tabular tabular-nums">
                        {formatDelta(match.eloDelta)}
                      </TableCell>
                      <TableCell className="text-right text-xs text-ink-muted">
                        {formatShortDateTime(match.endedAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex flex-col gap-3 sm:hidden">
              {matches.map((match) => (
                <div
                  key={`mobile-${match.matchId}`}
                  className="rounded-md border border-border-subtle bg-subtle/40 p-3 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs ca-tabular tabular-nums text-ink-muted">
                      #{match.matchId} · {match.mode}
                    </span>
                    <Badge tone={MATCH_RESULT_TONE[match.result]}>{match.result}</Badge>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    {match.opponentId ? (
                      <Link
                        to={`/users/${match.opponentId}`}
                        className="text-sm font-semibold text-ink-primary hover:text-brand"
                      >
                        {match.opponentDisplayName}
                      </Link>
                    ) : (
                      <span className="text-sm font-semibold text-ink-primary">
                        {match.opponentDisplayName}
                      </span>
                    )}
                    <span className="font-mono text-sm font-semibold ca-tabular tabular-nums">
                      ELO {formatDelta(match.eloDelta)}
                    </span>
                  </div>
                  <div className="text-xs text-ink-muted">
                    {formatShortDateTime(match.endedAt)}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
