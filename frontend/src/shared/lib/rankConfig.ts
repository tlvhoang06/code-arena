import {
  rankExpertUrl,
  rankGrandmasterUrl,
  rankMasterUrl,
  rankNewbieUrl,
  rankPupilUrl,
  rankSpecialistUrl,
} from '@/shared/assets';

export type RankTierId =
  | 'newbie'
  | 'pupil'
  | 'specialist'
  | 'expert'
  | 'master'
  | 'grandmaster';

export interface RankTierConfig {
  id: RankTierId;
  label: string;
  minElo: number;
  maxElo: number | null;
  medalUrl: string;
}

export interface RankProgressInfo {
  tier: RankTierId;
  current: RankTierConfig;
  next: RankTierConfig | null;
  displayLabel: string;
  progress: number;
  eloToNext: number;
}

export const RANK_TIERS: RankTierConfig[] = [
  {
    id: 'newbie',
    label: 'NEWBIE',
    minElo: 0,
    maxElo: 1200,
    medalUrl: rankNewbieUrl,
  },
  {
    id: 'pupil',
    label: 'PUPIL',
    minElo: 1200,
    maxElo: 1500,
    medalUrl: rankPupilUrl,
  },
  {
    id: 'specialist',
    label: 'SPECIALIST',
    minElo: 1500,
    maxElo: 1800,
    medalUrl: rankSpecialistUrl,
  },
  {
    id: 'expert',
    label: 'EXPERT',
    minElo: 1800,
    maxElo: 2100,
    medalUrl: rankExpertUrl,
  },
  {
    id: 'master',
    label: 'MASTER',
    minElo: 2100,
    maxElo: 2400,
    medalUrl: rankMasterUrl,
  },
  {
    id: 'grandmaster',
    label: 'GRANDMASTER',
    minElo: 2400,
    maxElo: null,
    medalUrl: rankGrandmasterUrl,
  },
];

const RANK_TITLE_MATCHERS: ReadonlyArray<{ match: RegExp; tier: RankTierId }> = [
  { match: /grandmaster|legend/i, tier: 'grandmaster' },
  { match: /master/i, tier: 'master' },
  { match: /expert/i, tier: 'expert' },
  { match: /specialist|candidate/i, tier: 'specialist' },
  { match: /pupil|apprentice/i, tier: 'pupil' },
  { match: /newbie/i, tier: 'newbie' },
];

/**
 * Resolves a visual rank tier ID from backend `rankTitle` first, falling back to ELO thresholds.
 */
export function resolveRankTier(rankTitle?: string, elo = 0): RankTierId {
  const normalizedTitle = rankTitle?.trim();
  if (normalizedTitle) {
    const matched = RANK_TITLE_MATCHERS.find((entry) => entry.match.test(normalizedTitle));
    if (matched) {
      return matched.tier;
    }
  }

  const safeElo = Math.max(0, Math.round(elo));
  const byElo = RANK_TIERS.find(
    (tier) => safeElo >= tier.minElo && (tier.maxElo === null || safeElo < tier.maxElo)
  );
  return byElo?.id ?? 'grandmaster';
}

/**
 * Computes honest ELO progress within the current rank span while honoring backend `rankTitle`.
 */
export function getRankProgress(elo: number, rankTitle?: string): RankProgressInfo {
  const safeElo = Math.max(0, Math.round(elo));
  let idx = RANK_TIERS.findIndex(
    (tier) => safeElo >= tier.minElo && (tier.maxElo === null || safeElo < tier.maxElo)
  );
  if (idx === -1) {
    idx = RANK_TIERS.length - 1;
  }

  const current = RANK_TIERS[idx];
  const next = idx < RANK_TIERS.length - 1 ? RANK_TIERS[idx + 1] : null;
  const tier = resolveRankTier(rankTitle, safeElo);
  const displayLabel = rankTitle?.trim() ? rankTitle.trim().toUpperCase() : current.label;

  if (!next || current.maxElo === null) {
    return {
      tier,
      current,
      next: null,
      displayLabel,
      progress: 1,
      eloToNext: 0,
    };
  }

  const span = Math.max(1, current.maxElo - current.minElo);
  const progress = Math.max(0, Math.min(1, (safeElo - current.minElo) / span));
  const eloToNext = Math.max(0, current.maxElo - safeElo);

  return {
    tier,
    current,
    next,
    displayLabel,
    progress,
    eloToNext,
  };
}
