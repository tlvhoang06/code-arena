import { useEffect, useId, useState, type ReactNode } from 'react';
import { Calendar, Mail } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { buildMeshBackground, CODEARENA_GREEN_MESH } from '@/shared/lib/meshColor';
import { RollingNumber } from './RollingNumber';

export interface IllustratedAvatarProps {
  className?: string;
}

/**
 * Zero-Network inline SVG avatar illustration (`useId`-safe for multiple instances).
 */
export function IllustratedAvatar({ className = 'size-full' }: IllustratedAvatarProps) {
  const uid = useId().replace(/:/g, '');
  const clipId = `${uid}-avatar-clip`;

  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="User avatar illustration"
      className={className}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="48" cy="48" r="46" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <circle cx="48" cy="48" r="46" fill="#FAFBF6" />
        <path
          d="M27 89C29 77 37 72 48 72C59 72 67 77 69 89"
          fill="#FFFFFF"
          stroke="#1E2942"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M42 66V74C42 76.5 44.5 78 48 78C51.5 78 54 76.5 54 74V66"
          fill="#FAFBF6"
          stroke="#1E2942"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <circle cx="29" cy="52" r="5" fill="#FAFBF6" stroke="#1E2942" strokeWidth="3.2" />
        <circle cx="67" cy="52" r="5" fill="#FAFBF6" stroke="#1E2942" strokeWidth="3.2" />
        <path
          d="M31 46C31 35 38.5 29 48 29C57.5 29 65 35 65 46V53C65 62.5 57.5 69 48 69C38.5 69 31 62.5 31 53V46Z"
          fill="#FFFFFF"
          stroke="#1E2942"
          strokeWidth="3.2"
        />
        <path
          d="M26 49C25 32 34 21 48 21C62 21 71 32 70 49C68.5 44 65 40 61 38C59 42 54 44.5 49 44.5C47.5 41.5 45 40 42.5 42.5C38 45.5 33 44 30 39C28 42 27 45.5 26 49Z"
          fill="#1E2942"
          stroke="#1E2942"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <circle cx="41.5" cy="52.5" r="2.2" fill="#1E2942" />
        <circle cx="54.5" cy="52.5" r="2.2" fill="#1E2942" />
        <path
          d="M44.5 59.5C46.3 61.2 49.7 61.2 51.5 59.5"
          stroke="#1E2942"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export interface ProfileUserCardProps {
  displayName: string;
  username: string;
  email?: string;
  avatarUrl: string | null;
  rankBadge: ReactNode;
  eloRating: number;
  eloDelta?: number;
  winsCount: number;
  lossesCount: number;
  drawsCount: number;
  createdAtFormatted: string;
  ctaAction?: ReactNode;
  className?: string;
}

const GREEN_BANNER_BG = buildMeshBackground(CODEARENA_GREEN_MESH);

/**
 * Tokenized split-variant profile card with fixed CodeArena green mesh banner,
 * overlapping `IllustratedAvatar` fallback, ELO RollingNumber, and W/D/L summary stats.
 */
export function ProfileUserCard({
  displayName,
  username,
  email,
  avatarUrl,
  rankBadge,
  eloRating,
  eloDelta,
  winsCount,
  lossesCount,
  drawsCount,
  createdAtFormatted,
  ctaAction,
  className,
}: ProfileUserCardProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  const totalMatches = winsCount + lossesCount + drawsCount;
  const winRate =
    totalMatches > 0 ? `${((winsCount / totalMatches) * 100).toFixed(1)}%` : '0.0%';
  const winPct = totalMatches > 0 ? (winsCount / totalMatches) * 100 : 0;
  const drawPct = totalMatches > 0 ? (drawsCount / totalMatches) * 100 : 0;
  const lossPct = totalMatches > 0 ? (lossesCount / totalMatches) * 100 : 0;
  const shouldRenderImg = Boolean(avatarUrl && avatarUrl.trim().length > 0 && !avatarFailed);

  return (
    <article
      aria-label={`Hồ sơ ${displayName}`}
      className={cn(
        'flex w-full flex-col overflow-hidden rounded-lg border border-border-subtle bg-surface p-4 text-ink-primary',
        className
      )}
    >
      {/* Layer 1: Fixed CodeArena green mesh banner + overlapping circular avatar */}
      <div className="relative">
        <div
          aria-hidden="true"
          style={{ backgroundImage: GREEN_BANNER_BG }}
          className="h-24 w-full rounded-md"
        />
        <div className="absolute -bottom-8 left-3 size-[76px] overflow-hidden rounded-full bg-surface ring-4 ring-surface">
          {shouldRenderImg ? (
            <img
              src={avatarUrl!}
              alt={displayName}
              width={76}
              height={76}
              decoding="async"
              onError={() => setAvatarFailed(true)}
              className="size-full object-cover"
            />
          ) : (
            <IllustratedAvatar className="size-full" />
          )}
        </div>
      </div>

      {/* Layer 2: Identity, rank badge & metadata */}
      <div className="mt-10 flex flex-col gap-2 px-1">
        <div className="min-w-0">
          <h2 className="break-words text-xl font-bold leading-tight tracking-tight text-ink-primary">
            {displayName}
          </h2>
          <p className="mt-0.5 truncate font-mono text-xs text-ink-muted">@{username}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">{rankBadge}</div>

        <div className="mt-1 flex flex-col gap-1.5 text-xs text-ink-muted">
          {email ? (
            <div className="flex items-center gap-2 truncate">
              <Mail className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{email}</span>
            </div>
          ) : null}
          <div className="flex items-center gap-2">
            <Calendar className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Tham gia: {createdAtFormatted}</span>
          </div>
        </div>
      </div>

      <hr className="my-4 border-0 border-t border-border-subtle" />

      {/* Layer 3: ELO block + 3-col W/D/L stats + win-rate strip */}
      <div className="flex flex-col gap-3 px-1">
        <div className="rounded-md border border-border-subtle bg-subtle/60 px-3 py-2.5">
          <div className="text-[11px] font-medium text-ink-muted">Chỉ số ELO</div>
          <RollingNumber
            value={eloRating}
            delta={eloDelta}
            deltaLabel={typeof eloDelta === 'number' ? 'trận gần nhất' : undefined}
            size="md"
            ariaLabel={`ELO ${eloRating.toLocaleString('en-US')}`}
          />
        </div>

        <dl className="grid grid-cols-3 gap-2">
          <div className="rounded-md border border-border-subtle bg-subtle/40 px-2.5 py-2">
            <dt className="text-[11px] text-ink-muted">Thắng</dt>
            <dd
              data-testid="stat-wins"
              className="mt-0.5 font-mono text-base font-bold leading-tight ca-tabular tabular-nums text-success"
            >
              {winsCount}
            </dd>
          </div>
          <div className="rounded-md border border-border-subtle bg-subtle/40 px-2.5 py-2">
            <dt className="text-[11px] text-ink-muted">Hòa</dt>
            <dd
              data-testid="stat-draws"
              className="mt-0.5 font-mono text-base font-bold leading-tight ca-tabular tabular-nums text-warning"
            >
              {drawsCount}
            </dd>
          </div>
          <div className="rounded-md border border-border-subtle bg-subtle/40 px-2.5 py-2">
            <dt className="text-[11px] text-ink-muted">Thua</dt>
            <dd
              data-testid="stat-losses"
              className="mt-0.5 font-mono text-base font-bold leading-tight ca-tabular tabular-nums text-danger"
            >
              {lossesCount}
            </dd>
          </div>
        </dl>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
            <span>Tỉ lệ thắng ({totalMatches} trận)</span>
            <span className="font-mono font-semibold ca-tabular tabular-nums text-ink-primary">
              {winRate}
            </span>
          </div>
          <div
            aria-hidden="true"
            className="flex h-1.5 w-full overflow-hidden rounded-full bg-elevated"
          >
            {winPct > 0 ? (
              <span className="h-full bg-success" style={{ width: `${winPct}%` }} />
            ) : null}
            {drawPct > 0 ? (
              <span className="h-full bg-warning" style={{ width: `${drawPct}%` }} />
            ) : null}
            {lossPct > 0 ? (
              <span className="h-full bg-danger" style={{ width: `${lossPct}%` }} />
            ) : null}
          </div>
        </div>
      </div>

      {/* Layer 4: Full-width action slot (e.g., Edit Profile button on /profile) */}
      {ctaAction ? <div className="mt-4 px-1">{ctaAction}</div> : null}
    </article>
  );
}
