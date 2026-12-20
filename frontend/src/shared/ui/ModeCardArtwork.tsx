import { cn } from '@/shared/lib/cn';

export type ModeCardArtworkVariant = 'dojo' | 'pvp' | 'room' | 'contest';

export interface ModeCardArtworkProps {
  variant: ModeCardArtworkVariant;
  className?: string;
}

/**
 * Inline geometric SVG backdrops anchored to the right half of Arena ModeCards.
 * Uses `preserveAspectRatio="xMaxYMid slice"` and unique `ca-*` `<defs>` IDs (Zero-Network).
 */
export function ModeCardArtwork({ variant, className }: ModeCardArtworkProps) {
  const sharedProps = {
    viewBox: '0 0 280 180',
    preserveAspectRatio: 'xMaxYMid slice',
    fill: 'none',
    xmlns: 'http://www.w3.org/2000/svg',
    'aria-hidden': true as const,
    focusable: 'false' as const,
    'data-artwork-variant': variant,
    className: cn('pointer-events-none h-full w-full select-none', className),
  };

  if (variant === 'dojo') {
    return (
      <svg {...sharedProps}>
        <defs>
          <radialGradient id="ca-dojo-glow" cx="82%" cy="46%" r="55%">
            <stop offset="0%" stopColor="var(--ca-accent, #5DD62C)" stopOpacity={0.26} />
            <stop offset="65%" stopColor="var(--ca-accent, #5DD62C)" stopOpacity={0.06} />
            <stop offset="100%" stopColor="var(--ca-accent, #5DD62C)" stopOpacity={0} />
          </radialGradient>
          <linearGradient
            id="ca-dojo-stroke"
            x1="150"
            y1="24"
            x2="270"
            y2="148"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="var(--ca-accent, #5DD62C)" stopOpacity={0.48} />
            <stop offset="100%" stopColor="var(--ca-accent, #5DD62C)" stopOpacity={0.12} />
          </linearGradient>
        </defs>
        <rect width="280" height="180" fill="url(#ca-dojo-glow)" />
        <g stroke="var(--ca-accent, #5DD62C)" strokeOpacity={0.08} strokeWidth={1}>
          <path d="M168 0 V180 M204 0 V180 M240 0 V180 M136 45 H280 M136 90 H280 M136 135 H280" />
        </g>
        <g
          transform="translate(154, 28)"
          stroke="url(#ca-dojo-stroke)"
          strokeWidth={7.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="38,20 10,52 38,84" />
          <line x1="68" y1="12" x2="48" y2="92" />
          <polyline points="78,20 106,52 78,84" />
        </g>
        <g fill="var(--ca-accent, #5DD62C)" fillOpacity={0.32}>
          <circle cx="168" cy="45" r="2.5" />
          <circle cx="240" cy="135" r="2.5" />
          <rect x="248" y="40" width="14" height="4" rx="2" fillOpacity={0.24} />
        </g>
      </svg>
    );
  }

  if (variant === 'pvp') {
    return (
      <svg {...sharedProps}>
        <defs>
          <radialGradient id="ca-pvp-glow" cx="82%" cy="48%" r="52%">
            <stop offset="0%" stopColor="#EF4444" stopOpacity={0.18} />
            <stop offset="65%" stopColor="#EF4444" stopOpacity={0.04} />
            <stop offset="100%" stopColor="#EF4444" stopOpacity={0} />
          </radialGradient>
          <linearGradient
            id="ca-pvp-stroke"
            x1="165"
            y1="22"
            x2="265"
            y2="145"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#F87171" stopOpacity={0.38} />
            <stop offset="100%" stopColor="#FB923C" stopOpacity={0.1} />
          </linearGradient>
        </defs>
        <rect width="280" height="180" fill="url(#ca-pvp-glow)" />
        <g stroke="#F87171" strokeOpacity={0.11} strokeWidth={1}>
          <circle cx="216" cy="84" r="38" />
          <circle cx="216" cy="84" r="62" strokeDasharray="5 5" />
          <circle cx="216" cy="84" r="88" strokeOpacity={0.06} />
        </g>
        <g
          transform="translate(174, 42)"
          stroke="url(#ca-pvp-stroke)"
          strokeWidth={6.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <line x1="12" y1="12" x2="74" y2="74" />
          <line x1="74" y1="12" x2="12" y2="74" />
          <line x1="14" y1="56" x2="30" y2="72" strokeWidth={5.5} />
          <line x1="72" y1="56" x2="56" y2="72" strokeWidth={5.5} />
          <polyline points="12,24 12,12 24,12" strokeWidth={4.5} />
          <polyline points="62,12 74,12 74,24" strokeWidth={4.5} />
        </g>
      </svg>
    );
  }

  if (variant === 'room') {
    return (
      <svg {...sharedProps}>
        <defs>
          <radialGradient id="ca-room-glow" cx="82%" cy="48%" r="52%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity={0.17} />
            <stop offset="65%" stopColor="#0EA5E9" stopOpacity={0.04} />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity={0} />
          </radialGradient>
          <linearGradient
            id="ca-room-stroke"
            x1="168"
            y1="28"
            x2="266"
            y2="144"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#38BDF8" stopOpacity={0.38} />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity={0.1} />
          </linearGradient>
        </defs>
        <rect width="280" height="180" fill="url(#ca-room-glow)" />
        <g stroke="#38BDF8" strokeOpacity={0.14} strokeWidth={1.25}>
          <rect x="164" y="24" width="14" height="18" rx="3" />
          <rect x="182" y="24" width="14" height="18" rx="3" />
          <rect x="200" y="24" width="14" height="18" rx="3" />
          <rect x="224" y="24" width="14" height="18" rx="3" />
          <rect x="242" y="24" width="14" height="18" rx="3" />
          <rect x="260" y="24" width="14" height="18" rx="3" />
        </g>
        <g
          transform="translate(174, 48)"
          stroke="url(#ca-room-stroke)"
          strokeWidth={6.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="26" cy="28" r="18" />
          <circle cx="26" cy="28" r="6" strokeWidth={3.5} strokeOpacity={0.55} />
          <line x1="40" y1="42" x2="84" y2="86" />
          <line x1="64" y1="66" x2="76" y2="54" />
          <line x1="76" y1="78" x2="88" y2="66" />
        </g>
      </svg>
    );
  }

  return (
    <svg {...sharedProps}>
      <defs>
        <radialGradient id="ca-contest-glow" cx="82%" cy="46%" r="52%">
          <stop offset="0%" stopColor="#F59E0B" stopOpacity={0.17} />
          <stop offset="65%" stopColor="#F59E0B" stopOpacity={0.04} />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity={0} />
        </radialGradient>
        <linearGradient
          id="ca-contest-stroke"
          x1="175"
          y1="24"
          x2="262"
          y2="148"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FBBF24" stopOpacity={0.4} />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity={0.11} />
        </linearGradient>
      </defs>
      <rect width="280" height="180" fill="url(#ca-contest-glow)" />
      <g fill="#F59E0B" fillOpacity={0.07}>
        <rect x="164" y="128" width="28" height="52" rx="4" />
        <rect x="200" y="108" width="32" height="72" rx="4" />
        <rect x="240" y="138" width="28" height="42" rx="4" />
      </g>
      <g
        transform="translate(172, 34)"
        stroke="url(#ca-contest-stroke)"
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M22 14 H66 V42 C66 57 56 68 44 68 C32 68 22 57 22 42 Z" />
        <path d="M22 22 H10 C10 38 15 44 22 44" strokeWidth={5} />
        <path d="M66 22 H78 C78 38 73 44 66 44" strokeWidth={5} />
        <line x1="44" y1="68" x2="44" y2="86" />
        <line x1="28" y1="86" x2="60" y2="86" />
      </g>
      <path
        d="M248 26 L250 32 L256 34 L250 36 L248 42 L246 36 L240 34 L246 32 Z"
        fill="#FBBF24"
        fillOpacity={0.3}
      />
    </svg>
  );
}
