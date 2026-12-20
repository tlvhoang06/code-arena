import { resolveRankTier } from '@/shared/lib/rankConfig';
import { Badge, RankMedal, type BadgeProps } from '@/shared/ui';

type BadgeTone = NonNullable<BadgeProps['tone']>;

const RANK_VISUALS: Array<{ match: RegExp; tone: BadgeTone }> = [
  { match: /grandmaster|legend/i, tone: 'danger' },
  { match: /master/i, tone: 'warning' },
  { match: /candidate/i, tone: 'purple' },
  { match: /expert/i, tone: 'brand' },
  { match: /specialist/i, tone: 'info' },
  { match: /pupil/i, tone: 'success' },
  { match: /apprentice/i, tone: 'info' },
];

export interface RankBadgeProps {
  rankTitle: string;
  eloRating?: number;
  className?: string;
}

/**
 * Displays a rank badge mapped from backend `rankTitle` with real SVG rank medal artwork.
 */
export function RankBadge({ rankTitle, eloRating, className }: RankBadgeProps) {
  const matched = RANK_VISUALS.find((entry) => entry.match.test(rankTitle));
  const tone: BadgeTone = matched?.tone ?? 'neutral';
  const tier = resolveRankTier(rankTitle, eloRating);

  return (
    <Badge tone={tone} className={className}>
      <RankMedal tier={tier} size={18} decorative />
      <span>{rankTitle}</span>
      {typeof eloRating === 'number' ? (
        <span className="ml-0.5 font-mono ca-tabular tabular-nums opacity-85">
          ({eloRating})
        </span>
      ) : null}
    </Badge>
  );
}
