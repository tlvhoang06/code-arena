import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { EloHistoryItem, RecentMatchSummary } from '@/core/types/api';
import {
  buildMatchHeatmapDataset,
  buildSolvedHeatmapDataset,
  type HeatmapMetric,
} from '@/shared/lib/heatmapData';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  HeatmapCells,
  HeatmapChart,
  HeatmapInteractionBoundary,
  HeatmapInteractionProvider,
  HeatmapLegend,
  HeatmapTooltip,
  HeatmapXAxis,
  HeatmapYAxis,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui';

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

export interface ProfileActivityHeatmapCardProps {
  eloHistory?: ReadonlyArray<EloHistoryItem>;
  recentMatches: ReadonlyArray<RecentMatchSummary>;
  className?: string;
}

/**
 * Full-width yearly activity heatmap card with metric switcher (`Match` / `Solved`).
 * Uses real deduplicated match history and honest zero state when backend lacks yearly solved dates.
 */
export function ProfileActivityHeatmapCard({
  eloHistory = [],
  recentMatches,
  className,
}: ProfileActivityHeatmapCardProps) {
  const [metric, setMetric] = useState<HeatmapMetric>('match');

  const matchDataset = useMemo(
    () => buildMatchHeatmapDataset(eloHistory, recentMatches),
    [eloHistory, recentMatches]
  );
  const solvedDataset = useMemo(() => buildSolvedHeatmapDataset(), []);

  const activeDataset = metric === 'match' ? matchDataset : solvedDataset;
  const unitLabel = metric === 'match' ? 'Match' : 'Solved';

  return (
    <Card className={className}>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0 pb-3">
        <CardTitle
          data-testid="heatmap-headline"
          className="text-sm font-semibold text-ink-primary ca-tabular"
        >
          {activeDataset.totalCount} {unitLabel} in the last year
        </CardTitle>

        <Select
          value={metric}
          onValueChange={(value) => {
            if (value === 'match' || value === 'solved') {
              setMetric(value);
            }
          }}
        >
          <SelectTrigger
            aria-label="Chọn dữ liệu biểu đồ hoạt động"
            className="h-8 w-32 text-xs"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            <SelectItem value="match">Match</SelectItem>
            <SelectItem value="solved">Solved</SelectItem>
          </SelectContent>
        </Select>
      </CardHeader>

      <CardContent className="pt-0">
        <HeatmapInteractionProvider>
          <HeatmapInteractionBoundary>
            <HeatmapChart data={activeDataset.columns}>
              <HeatmapXAxis />
              <HeatmapYAxis tickFilter="even" />
              <HeatmapCells inactiveOpacity={0.35} unitLabel={unitLabel} />
              <HeatmapTooltip unitLabel={unitLabel} />
            </HeatmapChart>
            <HeatmapLegend inactiveOpacity={0.35} />
          </HeatmapInteractionBoundary>
        </HeatmapInteractionProvider>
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
                  className="flex flex-col gap-2 rounded-md border border-border-subtle bg-subtle/40 p-3"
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
