import { motion } from 'framer-motion';
import { Award, CheckCircle2, FileCode2, Search } from 'lucide-react';

const STEPS = [
  {
    index: '01',
    title: 'Chọn bài',
    desc: 'Lọc theo độ khó Easy, Medium, Hard hoặc mở nhanh từ Speed Drills ngay trên Dashboard.',
    icon: Search,
    codeLines: ['filter: EASY · MEDIUM · HARD', 'search: "Dijkstra"', '→ Mở /practice/solve/:id'],
  },
  {
    index: '02',
    title: 'Viết lời giải',
    desc: 'Soạn thảo trên Monaco Editor, tự động lưu nháp cục bộ theo từng ngôn ngữ lập trình.',
    icon: FileCode2,
    codeLines: ['C++17 · Java 17 · Python 3', 'draft: saved locally', 'limit: <= 64 KB'],
  },
  {
    index: '03',
    title: 'Chấm go-judge',
    desc: 'Chạy cô lập theo giới hạn thời gian và bộ nhớ, trả kết quả chi tiết theo từng test case.',
    icon: CheckCircle2,
    codeLines: ['sandbox: go-judge', 'verdict: ACCEPTED (10/10)', 'runtime: isolated per problem'],
  },
  {
    index: '04',
    title: 'Tăng bậc ELO',
    desc: 'Ghi nhận kết quả vào hồ sơ cá nhân, cập nhật bậc xếp hạng 6 cấp và chuỗi ngày.',
    icon: Award,
    codeLines: ['Newbie → Grandmaster', 'ELO sparkline updated', 'streak & heatmap synced'],
  },
] as const;

const SPEC_MARQUEE = [
  'C++17 · GCC',
  'Java 17',
  'Python 3',
  'Monaco Editor',
  'go-judge Sandbox',
  '6 bậc ELO',
];

const Process = () => {
  return (
    <section
      aria-labelledby="codearena-process-heading"
      className="w-full overflow-hidden border-y border-[var(--gr-band-border)] bg-[var(--gr-band-bg)] px-4 py-20 text-[var(--gr-band-ink)] sm:px-6 lg:py-28"
    >
      <style>{`
        @keyframes caProcessMarquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .ca-process-marquee {
          display: flex;
          width: max-content;
          animation: caProcessMarquee 26s linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .ca-process-marquee {
            animation: none;
          }
        }
      `}</style>

      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-14">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 text-center">
          <div className="inline-flex items-center gap-2">
            <span
              className="size-2 rounded-[2px] bg-[var(--gr-band-accent)]"
              aria-hidden="true"
            />
            <span className="text-sm font-medium uppercase tracking-wider text-[var(--gr-band-ink)]">
              Quy trình
            </span>
          </div>

          <h2
            id="codearena-process-heading"
            className="text-3xl font-bold tracking-tight text-[var(--gr-band-ink)] sm:text-5xl text-balance"
          >
            Từ đề bài đến điểm ELO trong 4 bước
          </h2>

          <p className="max-w-xl text-base text-[var(--gr-band-ink-muted)]">
            Luồng làm việc thẳng gọn, không rườm rà giữa đề bài, trình soạn thảo và kết quả chấm.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            return (
              <motion.div
                key={step.index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.45, delay: idx * 0.06 }}
                className="flex flex-col justify-between gap-6 rounded-2xl border border-[var(--gr-band-border)] bg-[var(--gr-band-card)] p-6"
              >
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-bold text-[var(--gr-band-accent)]">
                      {step.index}
                    </span>
                    <Icon className="size-5 text-[var(--gr-band-ink-muted)]" aria-hidden="true" />
                  </div>
                  <h3 className="text-xl font-bold text-[var(--gr-band-ink)]">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-[var(--gr-band-ink-muted)]">
                    {step.desc}
                  </p>
                </div>

                <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--gr-band-border)] bg-[var(--gr-band-outer)] p-3.5 font-mono text-xs text-[var(--gr-band-ink-muted)]">
                  {step.codeLines.map((line) => (
                    <span key={line} className="truncate">
                      {line}
                    </span>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Spec Marquee */}
        <div
          className="overflow-hidden rounded-xl border border-[var(--gr-band-border)] bg-[var(--gr-band-outer)] py-4"
          aria-hidden="true"
        >
          <div className="ca-process-marquee items-center gap-10">
            {[...SPEC_MARQUEE, ...SPEC_MARQUEE].map((spec, idx) => (
              <div key={`${spec}-${idx}`} className="flex items-center gap-10 whitespace-nowrap">
                <span className="font-mono text-sm font-semibold text-[var(--gr-band-ink)]">
                  {spec}
                </span>
                <span className="size-1.5 rounded-full bg-[var(--gr-band-accent)]" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Process;
