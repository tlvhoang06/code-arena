import { ArrowRight, Code2, KeyRound, Swords, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/shared/layouts';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  MascotSlot,
} from '@/shared/ui';

interface ArenaModeItem {
  tag: string;
  tone: 'success' | 'brand' | 'info' | 'purple';
  title: string;
  description: string;
  to: string;
  ctaLabel: string;
  secondaryTo?: string;
  secondaryLabel?: string;
  icon: typeof Code2;
}

const ARENA_MODES: ArenaModeItem[] = [
  {
    tag: 'U003 · SANDBOX',
    tone: 'success',
    title: 'Luyện tập (Practice Dojo)',
    description:
      'Soạn thảo code trên Monaco Editor và chấm tự động qua Docker go-judge.',
    to: '/practice',
    ctaLabel: 'Vào Practice Dojo',
    icon: Code2,
  },
  {
    tag: 'U001 · ELO RANKED',
    tone: 'brand',
    title: 'Đấu trường Solo Ranked 1vs1',
    description:
      'Ghép cặp theo ELO (±100, nới +50/15s), chọn bài thích ứng và cập nhật điểm minh bạch.',
    to: '/matches/1',
    ctaLabel: 'Vào đấu trường 1vs1',
    icon: Swords,
  },
  {
    tag: 'U002 · CR-01',
    tone: 'info',
    title: 'Phòng riêng (Private Room)',
    description:
      'Tạo phòng đấu 1vs1 với Room Code 6 ký tự, mặc định Unranked để thách đấu bạn bè.',
    to: '/rooms',
    ctaLabel: 'Mở phòng riêng',
    icon: KeyRound,
  },
  {
    tag: 'FR-12 · FR-13',
    tone: 'purple',
    title: 'Contest & Leaderboard',
    description:
      'Tổ chức kỳ thi theo khung giờ và theo dõi bảng xếp hạng tổng/contest theo thời gian thực.',
    to: '/contests',
    ctaLabel: 'Xem Contest',
    secondaryTo: '/leaderboard',
    secondaryLabel: 'Leaderboard',
    icon: Trophy,
  },
];

/**
 * Public Arena dashboard showcasing the 4 MVP competitive modes with 1-click NFR-08 navigation.
 */
export function ArenaLandingPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="CodeArena"
        description="Competitive Online Judge Platform · Nhóm 10 (NMCNPM_3)"
        actions={
          <>
            <Button asChild variant="tactile" size="md">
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

      <Card>
        <CardContent className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <MascotSlot mood="idle" size="md" />
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="brand" mono>
                  NFR-08 · 1-CLICK
                </Badge>
                <Badge tone="neutral" mono>
                  go-judge Sandbox
                </Badge>
              </div>
              <p className="text-base font-semibold text-ink-primary">
                Sẵn sàng bước vào đấu trường lập trình thời gian thực
              </p>
              <p className="text-sm text-ink-muted">
                Chọn một chế độ bên dưới để bắt đầu luyện tập, tìm trận ELO, tạo phòng riêng hoặc tham gia Contest.
              </p>
            </div>
          </div>

          <Button asChild variant="primary" size="sm" className="shrink-0">
            <Link to="/matches/1">
              <Swords aria-hidden="true" />
              Đấu 1vs1
            </Link>
          </Button>
        </CardContent>
      </Card>

      <section
        aria-label="Các chế độ CodeArena"
        className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"
      >
        {ARENA_MODES.map((mode) => {
          const Icon = mode.icon;
          return (
            <Card key={mode.title} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={mode.tone} mono>
                    {mode.tag}
                  </Badge>
                  <span className="inline-flex size-8 items-center justify-center rounded-md border border-border-subtle bg-elevated text-ink-secondary">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                </div>
                <CardTitle className="mt-2">{mode.title}</CardTitle>
                <CardDescription>{mode.description}</CardDescription>
              </CardHeader>
              <CardFooter className="flex flex-wrap items-center gap-2">
                <Button asChild variant="tactile" size="sm">
                  <Link to={mode.to}>
                    <span>{mode.ctaLabel}</span>
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
                {mode.secondaryTo && mode.secondaryLabel ? (
                  <Button asChild variant="outline" size="sm">
                    <Link to={mode.secondaryTo}>{mode.secondaryLabel}</Link>
                  </Button>
                ) : null}
              </CardFooter>
            </Card>
          );
        })}
      </section>
    </div>
  );
}
