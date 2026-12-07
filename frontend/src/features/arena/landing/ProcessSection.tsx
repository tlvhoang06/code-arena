import { Award, Compass, Cpu, Radar } from 'lucide-react';

const PROCESS_STEPS = [
  {
    step: '01',
    title: 'Ghép trận ELO ±100',
    description:
      'Vào hàng chờ tìm đối thủ cùng trình độ, tự động nới biên độ +50 mỗi 15 giây và kích hoạt Ready Check 15 giây.',
    icon: Radar,
  },
  {
    step: '02',
    title: 'Chọn đề thích ứng',
    description:
      'Thuật toán Adaptive Selection chọn bài PUBLISHED phù hợp ELO trung bình, loại trừ bài thuộc 10 trận gần nhất.',
    icon: Compass,
  },
  {
    step: '03',
    title: 'Chấm cô lập go-judge',
    description:
      'Compile một lần, cache binary chạy tuần tự từng testcase trong container không mạng, giới hạn RAM ≤ 256MB.',
    icon: Cpu,
  },
  {
    step: '04',
    title: 'Chốt ELO Idempotent',
    description:
      'Xác định thắng thua theo verdict AC sớm hơn và cập nhật ELO đúng một lần trong Database Transaction có khóa.',
    icon: Award,
  },
] as const;

/**
 * Full-width 4-step editorial battle and judging workflow section.
 */
export function ProcessSection() {
  return (
    <section
      aria-label="Quy trình vận hành một trận đấu"
      className="border-y border-border-subtle bg-subtle py-12 lg:py-16"
    >
      <div className="flex w-full flex-col gap-8 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3">
          <div className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="size-2 rounded-[2px] bg-brand" />
            <span className="font-mono text-xs font-semibold tracking-wider text-ink-muted uppercase">
              Luồng xử lý chuẩn
            </span>
          </div>
          <h2 className="max-w-3xl text-2xl font-bold tracking-tight text-balance text-ink-primary sm:text-4xl">
            Từ hàng chờ Matchmaking đến bảng điểm ELO trong 4 bước khép kín
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {PROCESS_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.step}
                className="flex flex-col justify-between gap-6 rounded-md border border-border-subtle bg-surface p-6 transition-colors hover:border-border-muted"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-brand ca-tabular">
                    STEP {item.step}
                  </span>
                  <span className="inline-flex size-8 items-center justify-center rounded-sm border border-border-subtle bg-elevated text-ink-secondary">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  <h3 className="text-base font-bold text-ink-primary">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-ink-secondary">
                    {item.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
