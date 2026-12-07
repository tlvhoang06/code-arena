import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Swords } from 'lucide-react';
import { Link } from 'react-router-dom';

const FOOTER_GROUPS = [
  {
    title: 'Chế độ thi đấu',
    links: [
      { label: 'Practice Dojo', to: '/practice' },
      { label: 'Solo Ranked 1vs1', to: '/matches/1' },
      { label: 'Private Room', to: '/rooms' },
      { label: 'Contest', to: '/contests' },
    ],
  },
  {
    title: 'Hệ thống',
    links: [
      { label: 'Leaderboard', to: '/leaderboard' },
      { label: 'Dashboard Arena', to: '/arena' },
      { label: 'Trang giới thiệu', to: '/hero' },
    ],
  },
  {
    title: 'Tài khoản',
    links: [
      { label: 'Đăng nhập', to: '/login' },
      { label: 'Đăng ký', to: '/register' },
      { label: 'Hồ sơ cá nhân', to: '/profile' },
    ],
  },
] as const;

interface PupilOffset {
  x: number;
  y: number;
}

/**
 * Full-width editorial footer featuring mouse-tracking mascot eyes rendered with pure local SVG and Tensor tokens.
 */
export function ArenaFooter() {
  const eyesRef = useRef<HTMLDivElement>(null);
  const [pupilOffset, setPupilOffset] = useState<PupilOffset>({ x: 0, y: 0 });

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setPupilOffset({ x: 0, y: 0 });
      return;
    }

    const handleMouseMove = (event: MouseEvent) => {
      const container = eyesRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const dx = event.clientX - centerX;
      const dy = event.clientY - centerY;
      const angle = Math.atan2(dy, dx);
      const dist = Math.min(8, Math.hypot(dx, dy) * 0.04);

      setPupilOffset({
        x: Math.round(Math.cos(angle) * dist * 10) / 10,
        y: Math.round(Math.sin(angle) * dist * 10) / 10,
      });
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  return (
    <footer className="border-t border-border-subtle bg-subtle py-12 lg:py-16">
      <div className="flex w-full flex-col gap-12 px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div className="flex flex-col items-start gap-4 lg:col-span-5">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-ink-primary hover:text-brand"
            >
              <span className="inline-flex size-8 items-center justify-center rounded-sm border border-brand/40 bg-brand-soft text-brand">
                <Swords className="size-4" aria-hidden="true" />
              </span>
              <span>
                Code<span className="text-brand">Arena</span>
              </span>
            </Link>

            <p className="max-w-sm text-sm leading-relaxed text-ink-secondary">
              Nền tảng thi đấu lập trình đối kháng 1vs1, chấm bài tự động qua Docker go-judge và cập nhật ELO minh bạch.
            </p>

            <div
              ref={eyesRef}
              aria-hidden="true"
              className="mt-2 inline-flex items-center gap-3 rounded-md border border-border-muted bg-surface px-4 py-3"
            >
              <svg width="88" height="36" viewBox="0 0 88 36" fill="none">
                <rect
                  x="1"
                  y="1"
                  width="38"
                  height="34"
                  rx="4"
                  fill="var(--ca-bg-elevated)"
                  stroke="var(--ca-border-strong)"
                  strokeWidth="1.5"
                />
                <circle
                  cx={20 + pupilOffset.x}
                  cy={18 + pupilOffset.y}
                  r="6"
                  fill="var(--ca-brand)"
                />
                <rect
                  x="49"
                  y="1"
                  width="38"
                  height="34"
                  rx="4"
                  fill="var(--ca-bg-elevated)"
                  stroke="var(--ca-border-strong)"
                  strokeWidth="1.5"
                />
                <circle
                  cx={68 + pupilOffset.x}
                  cy={18 + pupilOffset.y}
                  r="6"
                  fill="var(--ca-brand)"
                />
              </svg>
              <span className="font-mono text-xs text-ink-muted">
                Arena Judge Ready
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
            {FOOTER_GROUPS.map((group) => (
              <div key={group.title} className="flex flex-col gap-3">
                <h3 className="font-mono text-xs font-semibold tracking-wider text-ink-muted uppercase">
                  {group.title}
                </h3>
                <ul className="flex flex-col gap-2">
                  {group.links.map((item) => (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        className="inline-flex items-center gap-1 text-sm text-ink-secondary transition-colors hover:text-brand"
                      >
                        <span>{item.label}</span>
                        <ArrowUpRight className="size-3 text-ink-muted" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border-subtle pt-6 text-xs text-ink-muted">
          <span>© CodeArena · Nhóm 10 (NMCNPM_3)</span>
          <span className="font-mono">React 19 · Tailwind v4 · go-judge · Zero-Network UI</span>
        </div>
      </div>
    </footer>
  );
}
