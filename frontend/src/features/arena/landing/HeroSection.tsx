import {
  ArrowRight,
  Code2,
  Cpu,
  KeyRound,
  LayoutDashboard,
  Radio,
  ShieldCheck,
  Swords,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/core/auth';
import {
  Badge,
  Button,
  Card,
  CardContent,
  FlipCountdownTimer,
  GridBeamBackdrop,
  RollingNumber,
} from '@/shared/ui';

const HERO_PILLS = [
  { label: 'C++17 · Java 17 · Python 3', icon: Code2 },
  { label: 'go-judge ≤ 256MB', icon: Cpu },
  { label: 'ELO ±100 Matchmaking', icon: ShieldCheck },
  { label: 'Zero-Latency STOMP', icon: Radio },
] as const;

/**
 * Full-width editorial Hero section adapted onto CodeArena's GridBeamBackdrop and Tensor tokens.
 */
export function HeroSection() {
  const { status } = useAuth();

  return (
    <GridBeamBackdrop className="rounded-none border-x-0 border-t-0">
      <section
        aria-label="CodeArena Hero"
        className="w-full px-4 py-10 sm:px-6 lg:px-8 lg:py-16"
      >
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="flex flex-col items-start gap-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-sm border border-border-muted bg-surface px-3 py-1">
              <span
                aria-hidden="true"
                className="size-2 shrink-0 rounded-[2px] bg-brand"
              />
              <span className="font-mono text-xs font-semibold tracking-wider text-ink-secondary uppercase">
                Competitive Online Judge · go-judge Sandbox
              </span>
            </div>

            <div className="flex flex-col gap-4">
              <h1 className="max-w-4xl text-3xl font-bold tracking-tight text-balance text-ink-primary sm:text-5xl lg:text-6xl lg:leading-[1.08]">
                <span className="text-brand">CodeArena</span> — Đấu trường lập trình 1vs1 thời gian thực
              </h1>

              <p className="max-w-prose text-base leading-relaxed text-ink-secondary sm:text-lg">
                Ghép cặp cân bằng theo ELO, chọn đề thích ứng từ ngân hàng 17+ bài toán chuẩn, và chấm mã nguồn tức thì trong container{' '}
                <span className="font-mono text-ink-primary">go-judge</span> cô lập.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button asChild variant="tactile" size="lg">
                <Link to="/matches/1">
                  <Swords aria-hidden="true" />
                  <span>Tìm trận 1vs1 ngay</span>
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>

              <Button asChild variant="outline" size="lg">
                <Link to="/practice">
                  <Code2 aria-hidden="true" />
                  <span>Vào Practice Dojo</span>
                </Link>
              </Button>

              <Button asChild variant="ghost" size="md">
                <Link to="/rooms">
                  <KeyRound aria-hidden="true" />
                  <span>Tạo phòng riêng</span>
                </Link>
              </Button>

              {status === 'authenticated' ? (
                <Button asChild variant="secondary" size="md">
                  <Link to="/arena">
                    <LayoutDashboard aria-hidden="true" />
                    <span>Mở Dashboard Arena</span>
                  </Link>
                </Button>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              {HERO_PILLS.map((pill) => {
                const Icon = pill.icon;
                return (
                  <div
                    key={pill.label}
                    className="inline-flex items-center gap-2 rounded-sm border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary"
                  >
                    <Icon className="size-3.5 text-brand" aria-hidden="true" />
                    <span>{pill.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5">
            <Card className="border-border-strong bg-surface">
              <CardContent className="flex flex-col gap-6 p-6">
                <div className="flex items-center justify-between gap-2 border-b border-border-subtle pb-4">
                  <div className="flex flex-col gap-1">
                    <span className="font-mono text-xs text-ink-muted">
                      SOLO RANKED · MATCH #01
                    </span>
                    <p className="text-sm font-semibold text-ink-primary">
                      Two Sum · ELO 900 (Easy)
                    </p>
                  </div>
                  <Badge tone="brand" mono>
                    IN_PROGRESS
                  </Badge>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-2 rounded-sm border border-border-subtle bg-elevated p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-ink-primary">
                        coder_a
                      </span>
                      <Badge tone="neutral" mono>
                        Newbie
                      </Badge>
                    </div>
                    <RollingNumber value={1200} size="sm" ariaLabel="coder_a ELO 1200" />
                    <span className="text-xs text-ink-muted">Đã chạy 8/10 test cases</span>
                  </div>

                  <div className="flex flex-col gap-2 rounded-sm border border-brand bg-brand-soft p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-ink-primary">
                        coder_b
                      </span>
                      <Badge tone="success" mono>
                        AC
                      </Badge>
                    </div>
                    <RollingNumber
                      value={1240}
                      delta={16}
                      size="sm"
                      ariaLabel="coder_b ELO 1240"
                    />
                    <span className="text-xs text-ink-secondary">Nộp sớm hơn 00:42</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border-subtle pt-4">
                  <div className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-ink-muted">
                      Thời gian trận đấu còn lại
                    </span>
                    <FlipCountdownTimer
                      remainingSeconds={862}
                      totalSeconds={1800}
                      size="sm"
                      running={false}
                      label="Thời gian trận đấu"
                    />
                  </div>
                  <Button asChild variant="secondary" size="sm">
                    <Link to="/matches/1">
                      <span>Vào phòng đấu</span>
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </GridBeamBackdrop>
  );
}
