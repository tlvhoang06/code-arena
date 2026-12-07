import { useState, type ReactNode } from 'react';
import { ArrowRight, Code2, KeyRound, Swords, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  FlipCountdownTimer,
  JudgeProgressBar,
  MatchmakingRadar,
  RoomCodeInput,
} from '@/shared/ui';

interface ModeCardItem {
  index: string;
  tag: string;
  title: string;
  description: string;
  to: string;
  ctaLabel: string;
  secondaryTo?: string;
  secondaryLabel?: string;
  icon: typeof Code2;
  renderPreview: () => ReactNode;
}

const LEADERBOARD_PREVIEW = [
  { rank: '#01', username: 'pro_coder', tier: 'Expert', elo: 1850 },
  { rank: '#02', username: 'setter_1', tier: 'Specialist', elo: 1600 },
  { rank: '#03', username: 'coder_b', tier: 'Apprentice', elo: 1240 },
  { rank: '#04', username: 'coder_a', tier: 'Newbie', elo: 1200 },
] as const;

/**
 * Full-width 4 Core Modes showcase pairing interactive CodeArena UI blocks with real routes.
 */
export function ModesStackSection() {
  const [roomCode, setRoomCode] = useState('ABC123');
  const [selectedCandidate, setSelectedCandidate] = useState<string | null>(null);

  const modes: ModeCardItem[] = [
    {
      index: '01',
      tag: 'U003 · SANDBOX',
      title: 'Luyện tập (Practice Dojo)',
      description:
        'Soạn thảo mã nguồn C++17, Java 17, Python 3 trong Monaco Editor Split-Screen, kiểm tra giới hạn 64 KB và theo dõi tiến độ từng test case qua go-judge.',
      to: '/practice',
      ctaLabel: 'Vào Practice Dojo',
      icon: Code2,
      renderPreview: () => (
        <JudgeProgressBar
          status="RUNNING"
          passed={7}
          total={10}
          title="Submission #1024 · Two Sum"
          subtitle="CPP17 · time limit 1000ms · 256MB"
          steps={[
            { id: '1', label: 'Biên dịch binary & cache fileID trên go-judge', time: '00:01', state: 'done' },
            { id: '2', label: 'Đang chạy bộ hidden test cases (7/10 passed)', time: '00:02', state: 'running' },
          ]}
        />
      ),
    },
    {
      index: '02',
      tag: 'U001 · ELO RANKED',
      title: 'Đấu trường Solo Ranked 1vs1',
      description:
        'Hàng chờ tự động ghép đối thủ lệch ±100 ELO (nới +50 mỗi 15 giây, tối đa 3 phút), xác nhận Ready 15s và phân thắng bại theo timestamp AC.',
      to: '/matches/1',
      ctaLabel: 'Vào đấu trường 1vs1',
      icon: Swords,
      renderPreview: () => (
        <MatchmakingRadar
          scanning
          eloRating={1200}
          tolerance={100}
          elapsedSeconds={18}
          candidates={[
            {
              id: 'coder_b',
              label: 'coder_b',
              elo: 1240,
              angleDeg: 52,
              distanceRatio: 0.48,
              state: selectedCandidate === 'coder_b' ? 'matched' : 'detected',
            },
          ]}
          onCandidateSelect={(id) => setSelectedCandidate((prev) => (prev === id ? null : id))}
        />
      ),
    },
    {
      index: '03',
      tag: 'U002 · CR-01',
      title: 'Phòng riêng (Private Room)',
      description:
        'Tạo phòng với Room Code 6 ký tự chống brute-force, mặc định Unranked bảo vệ điểm ELO — chỉ kích hoạt tính điểm khi cả Host và Guest đồng thuận.',
      to: '/rooms',
      ctaLabel: 'Mở phòng riêng',
      icon: KeyRound,
      renderPreview: () => (
        <div className="flex flex-col gap-4 rounded-md border border-border-subtle bg-elevated p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink-primary">
              Nhập mã phòng 6 ký tự
            </span>
            <Badge tone="neutral" mono>
              Unranked Default
            </Badge>
          </div>
          <RoomCodeInput
            value={roomCode}
            onChange={setRoomCode}
            status={roomCode.length === 6 ? 'valid' : 'idle'}
            message={
              roomCode.length === 6
                ? `Mã phòng ${roomCode} sẵn sàng kết nối`
                : 'Nhập đủ 6 ký tự chữ/số'
            }
          />
        </div>
      ),
    },
    {
      index: '04',
      tag: 'FR-12 · FR-13',
      title: 'Contest & Leaderboard',
      description:
        'Tổ chức kỳ thi theo khung giờ Upcoming → Active → Closed, tự động khóa nộp bài khi hết giờ và cập nhật bảng xếp hạng điểm + penalty realtime.',
      to: '/contests',
      ctaLabel: 'Xem Contest',
      secondaryTo: '/leaderboard',
      secondaryLabel: 'Leaderboard',
      icon: Trophy,
      renderPreview: () => (
        <div className="flex flex-col gap-4 rounded-md border border-border-subtle bg-elevated p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink-primary">
              Spring Open Contest · Active
            </span>
            <FlipCountdownTimer
              remainingSeconds={5400}
              size="sm"
              running={false}
              label="Thời gian Contest"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            {LEADERBOARD_PREVIEW.map((row) => (
              <div
                key={row.username}
                className="flex items-center justify-between rounded-sm border border-border-subtle bg-surface px-3 py-2 text-xs ca-tabular"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-ink-muted">{row.rank}</span>
                  <span className="font-mono font-semibold text-ink-primary">{row.username}</span>
                </div>
                <span className="font-mono font-semibold text-brand">{row.elo}</span>
              </div>
            ))}
          </div>
        </div>
      ),
    },
  ];

  return (
    <section
      aria-label="Các chế độ CodeArena"
      className="bg-app py-12 lg:py-16"
    >
      <div className="flex w-full flex-col gap-8 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-3">
            <div className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="size-2 rounded-[2px] bg-brand" />
              <span className="font-mono text-xs font-semibold tracking-wider text-ink-muted uppercase">
                4 Chế độ cốt lõi
              </span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-balance text-ink-primary sm:text-4xl">
              Một đấu trường, trọn vẹn vòng đời rèn luyện và thi đấu
            </h2>
          </div>

          <p className="max-w-md text-sm leading-relaxed text-ink-secondary">
            Từ luyện tập cá nhân, ghép trận ELO, thách đấu phòng riêng đến kỳ thi Contest — mọi màn hình đều nối trực tiếp vào bộ API thật.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {modes.map((mode) => {
            const Icon = mode.icon;
            return (
              <article
                key={mode.title}
                className="grid grid-cols-1 gap-6 rounded-md border border-border-muted bg-surface p-6 transition-colors hover:border-border-strong md:grid-cols-12 md:items-center"
              >
                <div className="flex flex-col items-start gap-4 md:col-span-6">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex size-9 items-center justify-center rounded-sm border border-border-subtle bg-elevated text-brand">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <Badge tone="neutral" mono>
                      {mode.index} · {mode.tag}
                    </Badge>
                  </div>

                  <h3 className="text-xl font-bold tracking-tight text-ink-primary">
                    {mode.title}
                  </h3>

                  <p className="max-w-prose text-sm leading-relaxed text-ink-secondary">
                    {mode.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button asChild variant="secondary" size="md">
                      <Link to={mode.to}>
                        <span>{mode.ctaLabel}</span>
                        <ArrowRight aria-hidden="true" />
                      </Link>
                    </Button>
                    {mode.secondaryTo && mode.secondaryLabel ? (
                      <Button asChild variant="outline" size="md">
                        <Link to={mode.secondaryTo}>{mode.secondaryLabel}</Link>
                      </Button>
                    ) : null}
                  </div>
                </div>

                <div className="md:col-span-6">{mode.renderPreview()}</div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
