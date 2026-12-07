import { Code2, Cpu, Database, Radio, ShieldCheck, Terminal } from 'lucide-react';
import { RollingNumber } from '@/shared/ui';

const STACK_ITEMS = [
  { label: 'C++17 (g++)', icon: Terminal },
  { label: 'Java 17 (OpenJDK)', icon: Code2 },
  { label: 'Python 3', icon: Code2 },
  { label: 'go-judge Sandbox', icon: Cpu },
  { label: 'PostgreSQL 15', icon: Database },
  { label: 'WebSocket STOMP', icon: Radio },
] as const;

const METRICS = [
  {
    value: 17,
    suffix: '+',
    label: 'Bài toán chuẩn (ELO 800–2000)',
    note: '15 PUBLISHED · 1 PENDING · 1 DRAFT',
  },
  {
    value: 2,
    prefix: '< ',
    suffix: 's',
    label: 'Ngưỡng phản hồi p95 (NFR-01)',
    note: 'Compile 1 lần, cache binary đa test',
  },
  {
    value: 4,
    label: 'Vai trò RBAC minh bạch',
    note: 'CODER · SETTER · ORGANIZER · ADMIN',
  },
] as const;

/**
 * Full-width editorial platform capability strip and rolling key metrics band.
 */
export function AboutStatsSection() {
  return (
    <section
      aria-label="Hạ tầng và chỉ số CodeArena"
      className="border-b border-border-subtle bg-subtle py-12 lg:py-16"
    >
      <div className="flex w-full flex-col gap-10 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-subtle pb-6">
          <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold tracking-wider text-ink-muted uppercase">
            <ShieldCheck className="size-4 text-brand" aria-hidden="true" />
            <span>Hạ tầng chấm bài &amp; Thời gian thực</span>
          </span>

          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            {STACK_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary sm:text-sm"
                >
                  <Icon className="size-4 text-brand" aria-hidden="true" />
                  <span className="font-mono">{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-7">
            <div className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="size-2 rounded-[2px] bg-brand" />
              <span className="font-mono text-xs font-semibold tracking-wider text-ink-muted uppercase">
                Về nền tảng
              </span>
            </div>

            <h2 className="max-w-3xl text-2xl font-bold tracking-tight text-balance text-ink-primary sm:text-4xl">
              Công bằng từ thuật toán ghép cặp đến giao dịch chốt ELO
            </h2>

            <p className="max-w-prose text-base leading-relaxed text-ink-secondary">
              Mỗi trận đấu trên CodeArena đều vận hành bằng đồng hồ giờ server UTC, loại trừ đề thuộc 10 trận gần nhất của cả hai người chơi và khóa cập nhật ELO trong một Database Transaction duy nhất để chống trùng lặp tuyệt đối (NFR-06).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-1">
            {METRICS.map((metric) => (
              <div
                key={metric.label}
                className="flex flex-col gap-1.5 rounded-md border border-border-subtle bg-surface p-5"
              >
                <RollingNumber
                  value={metric.value}
                  prefix={'prefix' in metric ? metric.prefix : undefined}
                  suffix={'suffix' in metric ? metric.suffix : undefined}
                  size="lg"
                />
                <p className="text-sm font-semibold text-ink-primary">{metric.label}</p>
                <p className="font-mono text-xs text-ink-muted">{metric.note}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
