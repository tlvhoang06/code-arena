import { cn } from '@/shared/lib/cn';
import { RANK_TIERS, type RankTierId } from '@/shared/lib/rankConfig';

export interface RankMedalProps {
  tier: RankTierId;
  size?: number;
  decorative?: boolean;
  label?: string;
  className?: string;
}

/**
 * Renders the static SVG rank medal asset via `<img>` to prevent SVG `<defs>` ID collisions.
 */
export function RankMedal({
  tier,
  size = 40,
  decorative = false,
  label,
  className,
}: RankMedalProps) {
  const config = RANK_TIERS.find((item) => item.id === tier) ?? RANK_TIERS[0];
  const altText = decorative ? '' : (label ?? `Huy hiệu ${config.label}`);

  return (
    <img
      src={config.medalUrl}
      alt={altText}
      width={size}
      height={size}
      decoding="async"
      draggable={false}
      aria-hidden={decorative ? true : undefined}
      className={cn('inline-block shrink-0 select-none object-contain', className)}
    />
  );
}
