import { ArrowRight, Code2, KeyRound, Swords } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/shared/layouts';
import { Button, MascotSlot } from '@/shared/ui';
import { HomeHighlights } from './HomeHighlights';

interface ArenaModeItem {
  tag: string;
  title: string;
  description: string;
  to: string;
  ctaLabel: string;
  secondaryTo?: string;
  secondaryLabel?: string;
}

const ARENA_MODES: ArenaModeItem[] = [
  {
    tag: 'U003 · SANDBOX',
    title: 'Luyện tập (Practice Dojo)',
    description:
      'Soạn thảo code trên Monaco Editor và chấm tự động qua Docker go-judge.',
    to: '/practice',
    ctaLabel: 'Vào Practice Dojo',
  },
  {
    tag: 'U001 · ELO RANKED',
    title: 'Đấu trường Solo Ranked 1vs1',
    description:
      'Ghép cặp theo ELO (±100, nới +50/15s), chọn bài thích ứng và cập nhật điểm minh bạch.',
    to: '/matches/1',
    ctaLabel: 'Vào đấu trường 1vs1',
  },
  {
    tag: 'U002 · CR-01',
    title: 'Phòng riêng (Private Room)',
    description:
      'Tạo phòng đấu 1vs1 với Room Code 6 ký tự, mặc định Unranked để thách đấu bạn bè.',
    to: '/rooms',
    ctaLabel: 'Mở phòng riêng',
  },
  {
    tag: 'FR-12 · FR-13',
    title: 'Contest & Leaderboard',
    description:
      'Tổ chức kỳ thi theo khung giờ và theo dõi bảng xếp hạng tổng/contest theo thời gian thực.',
    to: '/contests',
    ctaLabel: 'Xem Contest',
    secondaryTo: '/leaderboard',
    secondaryLabel: 'Leaderboard',
  },
];

/**
 * Public Arena dashboard showcasing the 4 MVP competitive modes with 1-click NFR-08 navigation.
 */
export function ArenaLandingPage() {
  return (
    <div className="flex flex-col gap-12 py-8">
      <PageHeader
        title="CodeArena"
        description="Competitive Online Judge Platform · Nhóm 10 (NMCNPM_3)"
        actions={
          <>
            <Button asChild variant="primary" size="md">
              <Link to="/practice">
                <Code2 aria-hidden="true" />
                Luyện tập ngay
              </Link>
            </Button>
            <Button asChild variant="outline" size="md">
              <Link to="/rooms">
                <KeyRound aria-hidden="true" />
                Phòng riêng
              </Link>
            </Button>
          </>
        }
      />

      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <MascotSlot mood="idle" size="md" />
          <div className="flex flex-col gap-1">
            <p className="ed-label">NFR-08 · 1-Click / go-judge Sandbox</p>
            <p className="text-lg text-ink-primary">
              Sẵn sàng bước vào đấu trường lập trình thời gian thực
            </p>
            <p className="ed-lede">
              Chọn một chế độ bên dưới để bắt đầu luyện tập, tìm trận ELO, tạo phòng riêng hoặc tham
              gia Contest.
            </p>
          </div>
        </div>

        <Button asChild variant="outline" size="sm" className="shrink-0">
          <Link to="/matches/1">
            <Swords aria-hidden="true" />
            Đấu 1vs1
          </Link>
        </Button>
      </div>

      <HomeHighlights />

      <section aria-label="Các chế độ CodeArena" className="ed-ledger">
        {ARENA_MODES.map((mode) => (
          <article key={mode.title} className="ed-row">
            <div className="min-w-0">
              <p className="ed-label">{mode.tag}</p>
              <h2 className="ed-row-title text-balance">{mode.title}</h2>
              <p className="ed-lede">{mode.description}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 md:justify-end">
              <Button asChild variant="primary" size="md">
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
          </article>
        ))}
      </section>
    </div>
  );
}
