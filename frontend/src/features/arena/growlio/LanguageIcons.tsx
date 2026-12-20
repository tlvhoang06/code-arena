import React from 'react';

export interface LanguageIconItem {
  id: string;
  label: string;
  render: () => React.ReactNode;
}

export const LANGUAGE_ICONS: readonly LanguageIconItem[] = [
  {
    id: 'cpp',
    label: 'C++',
    render: () => (
      <svg width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path
          d="M16 3L27.5 9.6V22.4L16 29L4.5 22.4V9.6L16 3Z"
          stroke="var(--gr-accent)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <text
          x="16"
          y="20"
          textAnchor="middle"
          fill="var(--gr-ink)"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontSize="10.5"
          fontWeight="700"
        >
          C++
        </text>
      </svg>
    ),
  },
  {
    id: 'java',
    label: 'Java',
    render: () => (
      <svg width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path
          d="M9 14H22V19C22 22.3 19.3 25 16 25H15C11.7 25 9 22.3 9 19V14Z"
          stroke="var(--gr-ink)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M22 15.5H24C25.4 15.5 26.5 16.6 26.5 18C26.5 19.4 25.4 20.5 24 20.5H22" stroke="var(--gr-ink)" strokeWidth="2" />
        <path d="M12.5 10.5C12.5 9 14 8.5 14 7" stroke="var(--gr-accent)" strokeWidth="2" strokeLinecap="round" />
        <path d="M17.5 10.5C17.5 9 19 8.5 19 7" stroke="var(--gr-accent)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'python',
    label: 'Python',
    render: () => (
      <svg width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path
          d="M16 5C11.5 5 11.5 7 11.5 9.5V12H20.5V13.5H9.5C7 13.5 5 15.5 5 19C5 22.5 6.8 24 9.5 24H11.5V21C11.5 18.8 13.3 17 15.5 17H20.5C22.4 17 24 15.4 24 13.5V9.5C24 6.5 20.5 5 16 5Z"
          stroke="var(--gr-accent)"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <circle cx="13.5" cy="8.8" r="1.2" fill="var(--gr-ink)" />
        <path
          d="M16 27C20.5 27 20.5 25 20.5 22.5V20H11.5V18.5H22.5C25 18.5 27 16.5 27 13C27 10.5 25.8 9 24 8.4"
          stroke="var(--gr-ink)"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="18.5" cy="23.2" r="1.2" fill="var(--gr-accent)" />
      </svg>
    ),
  },
  {
    id: 'js',
    label: 'JS',
    render: () => (
      <svg width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="24" height="24" rx="5" stroke="var(--gr-accent)" strokeWidth="2" />
        <text
          x="16"
          y="21"
          textAnchor="middle"
          fill="var(--gr-ink)"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontSize="12"
          fontWeight="800"
        >
          JS
        </text>
      </svg>
    ),
  },
  {
    id: 'ts',
    label: 'TS',
    render: () => (
      <svg width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="24" height="24" rx="5" stroke="var(--gr-ink)" strokeWidth="2" />
        <text
          x="16"
          y="21"
          textAnchor="middle"
          fill="var(--gr-accent)"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontSize="12"
          fontWeight="800"
        >
          TS
        </text>
      </svg>
    ),
  },
  {
    id: 'go',
    label: 'Go',
    render: () => (
      <svg width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M5 13H10M4 16.5H8.5M6 20H10.5" stroke="var(--gr-accent)" strokeWidth="2" strokeLinecap="round" />
        <text
          x="19.5"
          y="20.5"
          textAnchor="middle"
          fill="var(--gr-ink)"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontSize="12"
          fontWeight="800"
        >
          GO
        </text>
      </svg>
    ),
  },
  {
    id: 'rust',
    label: 'RS',
    render: () => (
      <svg width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <circle cx="16" cy="16" r="10.5" stroke="var(--gr-ink)" strokeWidth="2" strokeDasharray="4 2.5" />
        <text
          x="16"
          y="20"
          textAnchor="middle"
          fill="var(--gr-accent)"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontSize="11"
          fontWeight="800"
        >
          RS
        </text>
      </svg>
    ),
  },
  {
    id: 'csharp',
    label: 'C#',
    render: () => (
      <svg width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path
          d="M16 3L27.5 9.6V22.4L16 29L4.5 22.4V9.6L16 3Z"
          stroke="var(--gr-ink)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <text
          x="16"
          y="20"
          textAnchor="middle"
          fill="var(--gr-accent)"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontSize="11"
          fontWeight="800"
        >
          C#
        </text>
      </svg>
    ),
  },
  {
    id: 'sql',
    label: 'SQL',
    render: () => (
      <svg width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <ellipse cx="16" cy="8.5" rx="9" ry="3.5" stroke="var(--gr-accent)" strokeWidth="2" />
        <path d="M7 8.5V16C7 17.9 11 19.5 16 19.5C21 19.5 25 17.9 25 16V8.5" stroke="var(--gr-ink)" strokeWidth="2" />
        <path d="M7 16V23.5C7 25.4 11 27 16 27C21 27 25 25.4 25 23.5V16" stroke="var(--gr-ink)" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: 'bash',
    label: 'SH',
    render: () => (
      <svg width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="4" y="6" width="24" height="20" rx="4" stroke="var(--gr-ink)" strokeWidth="2" />
        <path d="M9.5 12L14 16L9.5 20" stroke="var(--gr-accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="16.5" y1="20" x2="22.5" y2="20" stroke="var(--gr-ink)" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'git',
    label: 'Git',
    render: () => (
      <svg width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <circle cx="10" cy="8.5" r="2.8" stroke="var(--gr-accent)" strokeWidth="2" />
        <circle cx="10" cy="23.5" r="2.8" stroke="var(--gr-ink)" strokeWidth="2" />
        <circle cx="22" cy="14" r="2.8" stroke="var(--gr-accent)" strokeWidth="2" />
        <path d="M10 11.3V20.7M12.6 22C16.5 22 20 19.5 21.4 16.8" stroke="var(--gr-ink)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'code',
    label: '</>',
    render: () => (
      <svg width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M11.5 10L5.5 16L11.5 22" stroke="var(--gr-accent)" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M20.5 10L26.5 16L20.5 22" stroke="var(--gr-accent)" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M18 7.5L14 24.5" stroke="var(--gr-ink)" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    ),
  },
] as const;
