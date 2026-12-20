import { useRef, useState } from 'react';
import type { AvatarMood, AvatarState } from 'open-bot-avatar';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { getRankProgress } from '@/shared/lib/rankConfig';
import {
  EloSegmentedRing,
  MascotSlot,
  RankMedal,
  StreakFlameBadge,
} from '@/shared/ui';
import type { WeekDayItem } from './streakStorage';

export interface ArenaIdentityCardProps {
  displayName: string;
  elo: number;
  rankTitle?: string;
  streakCount: number;
  weekDays: WeekDayItem[];
  className?: string;
}

const ARENA_MASCOT_STEPS: ReadonlyArray<{ state: AvatarState; mood: AvatarMood }> = [
  { state: 'idle', mood: 'happy' },
  { state: 'working', mood: 'happy' },
  { state: 'waiting', mood: 'neutral' },
  { state: 'working', mood: 'neutral' },
];

/**
 * Center Stage identity card with 1-line greeting, subtle palette-synced ambient mascot aura,
 * 8-segment `--ca-accent` ELO ring around the interactive Mascot, and a smoothly sliding 2-tab
 * Rank <-> Streak bottom dock.
 */
export function ArenaIdentityCard({
  displayName,
  elo,
  rankTitle,
  streakCount,
  weekDays,
  className,
}: ArenaIdentityCardProps) {
  const [activeTab, setActiveTab] = useState<'rank' | 'streak'>('rank');
  const [mascotStep, setMascotStep] = useState<number>(-1);
  const toStreakBtnRef = useRef<HTMLButtonElement>(null);
  const toRankBtnRef = useRef<HTMLButtonElement>(null);

  const { tier, next, displayLabel, progress, eloToNext } = getRankProgress(elo, rankTitle);
  const activeMascotState: AvatarState =
    mascotStep === -1 ? 'idle' : ARENA_MASCOT_STEPS[mascotStep].state;
  const activeMascotMood: AvatarMood =
    mascotStep === -1 ? 'neutral' : ARENA_MASCOT_STEPS[mascotStep].mood;
  const doneDaysCount = weekDays.filter((day) => day.state === 'done').length;
  const hasStreak = streakCount > 0;
  const isRankActive = activeTab === 'rank';
  const isStreakActive = activeTab === 'streak' && hasStreak;

  const switchTab = (nextTab: 'rank' | 'streak') => {
    setActiveTab(nextTab);
    window.requestAnimationFrame(() => {
      if (nextTab === 'streak') {
        toRankBtnRef.current?.focus({ preventScroll: true });
      } else {
        toStreakBtnRef.current?.focus({ preventScroll: true });
      }
    });
  };

  return (
    <div
      className={cn(
        'relative flex h-full flex-col justify-between gap-4 overflow-hidden rounded-lg border border-border-subtle bg-surface p-4 text-ink-primary sm:p-5',
        className
      )}
    >
      <span
        className="ca-identity-card-aura"
        data-testid="identity-mascot-aura"
        aria-hidden="true"
      />

      <h1 className="relative z-[1] text-xl font-bold tracking-tight text-ink-primary sm:text-2xl text-balance">
        Chào {displayName}!
      </h1>

      <div className="relative z-[1] flex flex-1 items-center justify-center py-2">
        <EloSegmentedRing elo={elo} progress={progress} segments={8} size={220}>
          <span className="ca-identity-mascot-halo" aria-hidden="true" />
          <button
            type="button"
            data-testid="arena-mascot-trigger"
            aria-label="Đổi biểu cảm linh vật"
            onClick={() => setMascotStep((prev) => (prev + 1) % ARENA_MASCOT_STEPS.length)}
            className="relative z-[1] cursor-pointer rounded-full p-1 transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ca-focus-ring)]"
          >
            <MascotSlot
              mood="idle"
              avatarState={activeMascotState}
              avatarMood={activeMascotMood}
              size="xl"
              followPointer
            />
          </button>
        </EloSegmentedRing>
      </div>

      <div
        data-testid="identity-rank-streak-dock"
        data-active-tab={activeTab}
        data-rank-tier={tier}
        data-streak-active={isStreakActive ? 'true' : 'false'}
        className={cn(
          'ca-identity-dock u379-dock relative z-[1] min-h-[64px] overflow-hidden rounded-md border border-border-subtle bg-subtle',
          isRankActive && 'is-rank-active',
          isStreakActive && 'is-streak-active'
        )}
      >
        <span
          className={cn('ca-rank-dock-glow', isRankActive && 'is-visible')}
          aria-hidden="true"
        />
        {hasStreak ? (
          <span
            className={cn('u379-dock-glow', isStreakActive && 'is-visible')}
            aria-hidden="true"
          />
        ) : null}

        <div
          className={cn(
            'ca-identity-dock-track relative z-[1] flex w-[200%] items-center',
            activeTab === 'streak' && 'is-streak'
          )}
        >
          {/* Panel 1: Rank */}
          <div
            aria-hidden={activeTab !== 'rank'}
            className="flex min-h-[62px] w-1/2 shrink-0 items-center gap-2 py-2 pl-3 pr-1.5"
          >
            <RankMedal tier={tier} size={40} className="shrink-0" />

            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <div className="truncate text-sm font-bold leading-tight tracking-wide text-ink-primary">
                {displayLabel}
              </div>
              <div className="truncate font-mono text-[11px] leading-tight tabular-nums text-ink-muted/75">
                {next
                  ? `${eloToNext.toLocaleString('en-US')} ELO to ${next.label}`
                  : 'Max rank reached'}
              </div>
            </div>

            <button
              ref={toStreakBtnRef}
              type="button"
              tabIndex={activeTab === 'rank' ? 0 : -1}
              onClick={() => switchTab('streak')}
              aria-label="Chuyển sang xem chuỗi ngày streak"
              className="flex h-10 w-5 shrink-0 items-center justify-center rounded-sm border border-border-subtle/70 bg-surface/40 text-ink-muted transition-colors hover:border-border-muted hover:bg-surface-hover hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ca-focus-ring)]"
            >
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Panel 2: Streak */}
          <div
            aria-hidden={activeTab !== 'streak'}
            className="flex min-h-[62px] w-1/2 shrink-0 items-center gap-1.5 py-2 pl-1.5 pr-2.5"
          >
            <button
              ref={toRankBtnRef}
              type="button"
              tabIndex={activeTab === 'streak' ? 0 : -1}
              onClick={() => switchTab('rank')}
              aria-label="Quay lại xem bậc xếp hạng"
              className="flex h-10 w-5 shrink-0 items-center justify-center rounded-sm border border-border-subtle/70 bg-surface/40 text-ink-muted transition-colors hover:border-border-muted hover:bg-surface-hover hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ca-focus-ring)]"
            >
              <ChevronLeft className="size-3.5" aria-hidden="true" />
            </button>

            <div className="flex min-w-0 flex-1 items-center justify-between gap-1 px-0.5">
              {weekDays.map((day, idx) => (
                <div key={`${day.label}-${idx}`} className="flex flex-col items-center gap-1">
                  <span
                    className={cn(
                      'font-mono text-[10px] leading-none',
                      day.state === 'today'
                        ? 'font-bold text-ink-primary'
                        : day.state === 'missed'
                          ? 'text-ink-muted opacity-65'
                          : 'text-ink-muted'
                    )}
                  >
                    {day.label}
                  </span>

                  {day.state === 'done' ? (
                    <span
                      className="flex size-5 items-center justify-center rounded-full bg-gradient-to-b from-[#FF7A2F] to-[#F04422]"
                      title={`${day.label}: Đã hoàn thành`}
                    >
                      <Check className="size-3 stroke-[2.5] text-white" aria-hidden="true" />
                    </span>
                  ) : null}

                  {day.state === 'today' ? (
                    <span
                      className="flex size-5 items-center justify-center rounded-full border-2 border-warning bg-transparent"
                      title={`${day.label}: Hôm nay`}
                    >
                      <span className="size-1.5 rounded-full bg-warning" />
                    </span>
                  ) : null}

                  {day.state === 'missed' ? (
                    <span
                      className="size-5 rounded-full border border-border-muted bg-surface opacity-60"
                      title={`${day.label}: Bỏ lỡ`}
                    />
                  ) : null}

                  {day.state === 'upcoming' ? (
                    <span
                      className="size-5 rounded-full border border-dashed border-border-muted opacity-70"
                      title={`${day.label}: Chưa tới`}
                    />
                  ) : null}
                </div>
              ))}
            </div>

            <StreakFlameBadge
              count={streakCount}
              doneDays={doneDaysCount}
              size={32}
              className="mr-0.5"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
