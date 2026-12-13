import { Award, Crown, Flame, Shield, Sparkles, Sword, Trophy } from 'lucide-react';
import { Badge, type BadgeProps } from '@/shared/ui';

type BadgeTone = NonNullable<BadgeProps['tone']>;

interface RankVisual {
  tone: BadgeTone;
  Icon: typeof Shield;
}

const RANK_VISUALS: Array<{ match: RegExp; visual: RankVisual }> = [
  { match: /grandmaster|legend/i, visual: { tone: 'danger', Icon: Crown } },
  { match: /master/i, visual: { tone: 'warning', Icon: Trophy } },
  { match: /candidate/i, visual: { tone: 'purple', Icon: Flame } },
  { match: /expert/i, visual: { tone: 'brand', Icon: Sparkles } },
  { match: /specialist/i, visual: { tone: 'info', Icon: Sword } },
  { match: /pupil/i, visual: { tone: 'success', Icon: Award } },
  { match: /apprentice/i, visual: { tone: 'info', Icon: Award } },
];

export interface RankBadgeProps {
  rankTitle: string;
  eloRating?: number;
  className?: string;
}

/**
 * Displays a rank badge mapped from backend `rankTitle` to CodeArena semantic tones.
 */
export function RankBadge({ rankTitle, eloRating, className }: RankBadgeProps) {
  const matched = RANK_VISUALS.find((entry) => entry.match.test(rankTitle));
  const { tone, Icon } = matched?.visual ?? { tone: 'neutral' as BadgeTone, Icon: Shield };

  return (
    <Badge tone={tone} className={className}>
      <Icon className="size-3.5" aria-hidden="true" />
      <span>{rankTitle}</span>
      {typeof eloRating === 'number' ? (
        <span className="ml-0.5 font-mono ca-tabular tabular-nums opacity-85">
          ({eloRating})
        </span>
      ) : null}
    </Badge>
  );
}
