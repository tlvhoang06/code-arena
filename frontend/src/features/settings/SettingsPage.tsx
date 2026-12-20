import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { AvatarMood, AvatarState } from 'open-bot-avatar';
import {
  Check,
  LogOut,
  Moon,
  Palette,
  Sparkles,
  Sun,
  SunMoon,
  User,
} from 'lucide-react';
import { useAuth } from '@/core/auth';
import { useTheme, type ColorPalette } from '@/core/theme/ThemeProvider';
import { PageHeader } from '@/shared/layouts';
import { cn } from '@/shared/lib/cn';
import { Badge, Button, MascotSlot } from '@/shared/ui';

type SettingsSectionId = 'mascot' | 'color' | 'appearance' | 'account';

interface SettingsNavItem {
  id: SettingsSectionId;
  label: string;
  icon: typeof Sparkles;
}

const SETTINGS_NAV_ITEMS: readonly SettingsNavItem[] = [
  { id: 'mascot', label: 'Mascot', icon: Sparkles },
  { id: 'color', label: 'Màu sắc', icon: Palette },
  { id: 'appearance', label: 'Giao diện', icon: SunMoon },
  { id: 'account', label: 'Tài khoản', icon: User },
];

const MASCOT_STATES: ReadonlyArray<{ id: AvatarState; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'thinking', label: 'Thinking' },
  { id: 'working', label: 'Working' },
  { id: 'waiting', label: 'Waiting' },
  { id: 'blocked', label: 'Blocked' },
  { id: 'done', label: 'Done' },
];

const MASCOT_MOODS: ReadonlyArray<{ id: AvatarMood; label: string }> = [
  { id: 'neutral', label: 'Neutral' },
  { id: 'happy', label: 'Happy' },
];

interface PaletteOption {
  id: ColorPalette;
  name: string;
  tag: string;
  blockBackground: string;
  swatches: readonly string[];
}

const PALETTE_OPTIONS: readonly PaletteOption[] = [
  {
    id: 'emerald',
    name: 'Emerald',
    tag: 'Mặc định',
    blockBackground: 'linear-gradient(120deg, #117A37 0%, #268545 48%, #69F591 100%)',
    swatches: ['#69F591', '#268545', '#117A37'],
  },
  {
    id: 'sunset',
    name: 'Sunset',
    tag: 'Đỏ cam',
    blockBackground: 'linear-gradient(90deg, #EA6113 0%, #F88F22 38%, #FBB931 72%, #FFE3B3 100%)',
    swatches: ['#EA6113', '#F88F22', '#FBB931', '#FFE3B3'],
  },
  {
    id: 'game',
    name: 'Game Green',
    tag: 'Sắc nét',
    blockBackground: 'linear-gradient(120deg, #235210 0%, #337418 52%, #5DD62C 100%)',
    swatches: ['#5DD62C', '#337418'],
  },
  {
    id: 'legacy',
    name: 'Tensor Olive',
    tag: 'Bản cũ',
    blockBackground: 'linear-gradient(120deg, #367212 0%, #5CA32A 55%, #7AC943 100%)',
    swatches: ['#7AC943', '#5CA32A'],
  },
];

const MASCOT_SKIN_STORAGE_KEY = 'codearena.mascotSkin';
const DEFAULT_MASCOT_SKIN = 'neon-citrus-orb';

function readStoredMascotSkin(): string {
  try {
    return localStorage.getItem(MASCOT_SKIN_STORAGE_KEY) || DEFAULT_MASCOT_SKIN;
  } catch {
    return DEFAULT_MASCOT_SKIN;
  }
}

/**
 * GitHub-style scrollable Settings page with sticky left navigation,
 * minimalist Mascot preview & skin picker, rectangular color schema selector,
 * Dark/Light appearance switch, and read-only account summary.
 */
export function SettingsPage() {
  const { user, logout } = useAuth();
  const { theme, setTheme, palette, setPalette } = useTheme();
  const [activeSection, setActiveSection] = useState<SettingsSectionId>('mascot');
  const [previewState, setPreviewState] = useState<AvatarState>('working');
  const [previewMood, setPreviewMood] = useState<AvatarMood>('happy');
  const [selectedSkin, setSelectedSkin] = useState<string>(readStoredMascotSkin);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      return;
    }

    const sections = SETTINGS_NAV_ITEMS.map((item) =>
      document.getElementById(item.id)
    ).filter((el): el is HTMLElement => Boolean(el));

    if (sections.length === 0) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const topId = visible[0]?.target.id as SettingsSectionId | undefined;
        if (topId) {
          setActiveSection(topId);
        }
      },
      { rootMargin: '-18% 0px -65% 0px', threshold: [0, 0.25, 0.6] }
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const handleSelectSection = (id: SettingsSectionId) => {
    setActiveSection(id);
    const target = document.getElementById(id);
    if (!target || typeof target.scrollIntoView !== 'function') {
      return;
    }
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  const handleSelectSkin = (skinId: string) => {
    setSelectedSkin(skinId);
    try {
      localStorage.setItem(MASCOT_SKIN_STORAGE_KEY, skinId);
    } catch {
      // Ignore storage write errors.
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 py-2">
      <PageHeader title="Cài đặt" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <nav
            aria-label="Điều hướng cài đặt"
            className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {SETTINGS_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'true' : undefined}
                  onClick={() => handleSelectSection(item.id)}
                  className={cn(
                    'relative inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                    isActive
                      ? 'bg-elevated text-ink-primary'
                      : 'text-ink-secondary hover:bg-surface-hover hover:text-ink-primary'
                  )}
                >
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="hidden h-5 w-1 rounded-full bg-brand lg:block lg:absolute lg:left-0 lg:top-1/2 lg:-translate-y-1/2"
                    />
                  ) : null}
                  <Icon
                    className={cn(
                      'size-4 shrink-0',
                      isActive ? 'text-brand' : 'text-ink-muted'
                    )}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="min-w-0 space-y-10 pb-12">
          {/* Mascot Section */}
          <section id="mascot" className="scroll-mt-20 space-y-4">
            <div className="border-b border-border-subtle pb-3">
              <h2 className="text-lg font-semibold tracking-tight text-ink-primary">
                Mascot
              </h2>
            </div>

            <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-border-subtle bg-surface md:grid-cols-[minmax(0,1.25fr)_minmax(220px,0.85fr)]">
              {/* Left live preview stage — minimalist, no Export/Copy */}
              <div className="flex min-h-[290px] flex-col justify-between gap-4 bg-subtle/70 p-5">
                <div className="flex items-center justify-center sm:justify-end">
                  <div
                    role="radiogroup"
                    aria-label="Biểu cảm linh vật"
                    className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-surface p-1"
                  >
                    {MASCOT_MOODS.map((mood) => {
                      const active = previewMood === mood.id;
                      return (
                        <button
                          key={mood.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setPreviewMood(mood.id)}
                          className={cn(
                            'rounded-full px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                            active
                              ? 'bg-elevated text-ink-primary shadow-sm'
                              : 'text-ink-secondary hover:text-ink-primary'
                          )}
                        >
                          {mood.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-1 items-center justify-center py-2">
                  <MascotSlot
                    mood="idle"
                    avatarState={previewState}
                    avatarMood={previewMood}
                    size="xl"
                    followPointer
                  />
                </div>

                <div
                  role="radiogroup"
                  aria-label="Trạng thái linh vật"
                  className="flex flex-wrap items-center justify-center gap-1.5"
                >
                  {MASCOT_STATES.map((state) => {
                    const active = previewState === state.id;
                    return (
                      <button
                        key={state.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setPreviewState(state.id)}
                        className={cn(
                          'rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                          active
                            ? 'border-border-strong bg-elevated text-ink-primary'
                            : 'border-transparent text-ink-secondary hover:bg-surface-hover hover:text-ink-primary'
                        )}
                      >
                        {state.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right skin picker — minimalist single round skin, no tabs/color bar */}
              <div className="flex flex-col justify-center border-t border-border-subtle bg-surface p-5 md:border-l md:border-t-0">
                <div
                  role="radiogroup"
                  aria-label="Skin linh vật"
                  className="grid grid-cols-1"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selectedSkin === DEFAULT_MASCOT_SKIN}
                    onClick={() => handleSelectSkin(DEFAULT_MASCOT_SKIN)}
                    className={cn(
                      'relative flex flex-col items-center gap-2.5 rounded-xl border-2 p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                      selectedSkin === DEFAULT_MASCOT_SKIN
                        ? 'border-brand bg-elevated/60'
                        : 'border-border-subtle bg-subtle/40 hover:border-border-muted'
                    )}
                  >
                    {selectedSkin === DEFAULT_MASCOT_SKIN ? (
                      <span
                        aria-hidden="true"
                        className="absolute right-2.5 top-2.5 inline-flex size-5 items-center justify-center rounded-full bg-brand text-brand-foreground"
                      >
                        <Check className="size-3" strokeWidth={2.75} />
                      </span>
                    ) : null}
                    <span aria-hidden="true">
                      <MascotSlot mood="idle" size="md" still />
                    </span>
                    <span className="text-xs font-semibold text-ink-primary">
                      Neon Citrus Orb
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Color Schema Section */}
          <section id="color" className="scroll-mt-20 space-y-4">
            <div className="border-b border-border-subtle pb-3">
              <h2 className="text-lg font-semibold tracking-tight text-ink-primary">
                Color
              </h2>
            </div>

            <div
              role="radiogroup"
              aria-label="Bảng màu hệ thống"
              className="grid grid-cols-1 gap-3 sm:grid-cols-2"
            >
              {PALETTE_OPTIONS.map((option) => {
                const isSelected = palette === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    data-palette-option={option.id}
                    onClick={() => setPalette(option.id)}
                    className={cn(
                      'flex flex-col gap-3 rounded-xl border-2 bg-surface p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                      isSelected
                        ? 'border-brand ring-2 ring-brand/20'
                        : 'border-border-subtle hover:border-border-muted'
                    )}
                  >
                    <div
                      aria-hidden="true"
                      className="relative h-14 w-full overflow-hidden rounded-lg border border-black/10 dark:border-white/10"
                      style={{ background: option.blockBackground }}
                    >
                      {isSelected ? (
                        <span className="absolute right-2 top-2 inline-flex size-5 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm">
                          <Check className="size-3" strokeWidth={2.75} />
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-semibold text-ink-primary">
                          {option.name}
                        </span>
                        <span className="text-xs text-ink-muted">{option.tag}</span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1" aria-hidden="true">
                        {option.swatches.map((hex) => (
                          <span
                            key={hex}
                            className="size-3 rounded-full border border-black/15 dark:border-white/20"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Appearance Section */}
          <section id="appearance" className="scroll-mt-20 space-y-4">
            <div className="border-b border-border-subtle pb-3">
              <h2 className="text-lg font-semibold tracking-tight text-ink-primary">
                Giao diện
              </h2>
            </div>

            <div
              role="radiogroup"
              aria-label="Chế độ sáng tối"
              className="grid grid-cols-1 gap-3 sm:grid-cols-2"
            >
              {[
                {
                  id: 'dark' as const,
                  label: 'Tối (Dark)',
                  icon: Moon,
                  previewBg: '#09090B',
                  previewCard: '#18181B',
                  previewLine: 'rgba(255,255,255,0.16)',
                },
                {
                  id: 'light' as const,
                  label: 'Sáng (Light)',
                  icon: Sun,
                  previewBg: '#F6F7F9',
                  previewCard: '#FFFFFF',
                  previewLine: 'rgba(17,19,23,0.18)',
                },
              ].map((option) => {
                const Icon = option.icon;
                const isSelected = theme === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setTheme(option.id)}
                    className={cn(
                      'flex flex-col gap-3 rounded-xl border-2 bg-surface p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                      isSelected
                        ? 'border-brand ring-2 ring-brand/20'
                        : 'border-border-subtle hover:border-border-muted'
                    )}
                  >
                    <div
                      aria-hidden="true"
                      className="flex h-14 w-full items-center gap-2 rounded-lg border border-black/10 p-2.5 dark:border-white/10"
                      style={{ backgroundColor: option.previewBg }}
                    >
                      <div
                        className="h-full flex-1 rounded-md border p-1.5"
                        style={{
                          backgroundColor: option.previewCard,
                          borderColor: option.previewLine,
                        }}
                      >
                        <div
                          className="h-1.5 w-10 rounded-full"
                          style={{ backgroundColor: 'var(--ca-accent)' }}
                        />
                        <div
                          className="mt-1.5 h-1.5 w-16 rounded-full"
                          style={{ backgroundColor: option.previewLine }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink-primary">
                        <Icon className="size-4 text-ink-secondary" aria-hidden="true" />
                        {option.label}
                      </span>
                      {isSelected ? (
                        <Check className="size-4 text-brand" aria-hidden="true" />
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Account Section */}
          <section id="account" className="scroll-mt-20 space-y-4">
            <div className="border-b border-border-subtle pb-3">
              <h2 className="text-lg font-semibold tracking-tight text-ink-primary">
                Tài khoản
              </h2>
            </div>

            <div className="rounded-xl border border-border-subtle bg-surface p-5">
              {user ? (
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="grid grid-cols-2 gap-x-8 gap-y-3 sm:flex sm:flex-wrap sm:items-center">
                    <div className="min-w-0">
                      <p className="text-xs text-ink-muted">Tên hiển thị</p>
                      <p className="truncate text-sm font-semibold text-ink-primary">
                        {user.displayName}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-ink-muted">Tài khoản</p>
                      <p className="truncate font-mono text-sm text-ink-secondary">
                        @{user.username}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-ink-muted">Vai trò</p>
                      <Badge tone="neutral" mono>
                        {user.role}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-xs text-ink-muted">ELO</p>
                      <p className="font-mono text-sm font-semibold tabular-nums text-ink-primary">
                        {user.eloRating.toLocaleString('en-US')}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button asChild variant="outline" size="sm">
                      <Link to="/profile">Mở hồ sơ cá nhân</Link>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        void logout();
                      }}
                    >
                      <LogOut className="size-4" aria-hidden="true" />
                      Đăng xuất
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-ink-secondary">Chưa có thông tin phiên đăng nhập.</p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
