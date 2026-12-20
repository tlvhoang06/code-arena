import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { heroPreviewDashboardUrl, heroPreviewProfileUrl } from '@/shared/assets';

const CAPABILITIES = [
  'Monaco Editor',
  'go-judge',
  'C++17 · Java 17 · Python 3',
  'Hệ thống ELO',
  'Dark & Light',
];

const About = () => {
  return (
    <section
      aria-labelledby="codearena-about-heading"
      className="w-full border-t border-[var(--gr-band-border)] bg-[var(--gr-band-bg)] px-4 pt-12 sm:px-6 lg:pt-16"
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-10">
        {/* Honest capability strip replacing agency logos */}
        <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4 px-2">
          {CAPABILITIES.map((label) => (
            <span
              key={label}
              className="font-mono text-sm font-semibold tracking-wide text-[var(--gr-band-ink-muted)]"
            >
              {label}
            </span>
          ))}
        </div>

        {/* Main dark showcase card */}
        <div className="flex flex-col items-center gap-12 rounded-t-[36px] border border-b-0 border-[var(--gr-band-border)] bg-[var(--gr-band-card)] px-6 py-14 sm:rounded-t-[48px] sm:px-10 lg:px-14 lg:py-20">
          <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-[1fr_auto_1fr] lg:gap-10">
            <div className="flex flex-col items-center gap-5 sm:flex-row lg:justify-start">
              <motion.p
                className="max-w-xs text-center text-sm leading-relaxed text-[var(--gr-band-ink-muted)] sm:text-left sm:text-base"
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.5 }}
              >
                Đề bài rõ ràng, giới hạn thời gian và bộ nhớ chuẩn thi đấu cho từng ngôn ngữ.
              </motion.p>
              <img
                src={heroPreviewDashboardUrl}
                alt="Xem trước Arena Dashboard"
                className="h-36 w-52 shrink-0 rounded-xl border border-[var(--gr-band-border)] object-cover object-left-top"
              />
            </div>

            <h2
              id="codearena-about-heading"
              className="text-center font-serif text-3xl font-bold tracking-tight text-[var(--gr-band-ink)] sm:text-4xl"
            >
              Giới thiệu
            </h2>

            <div className="flex flex-col-reverse items-center gap-5 sm:flex-row lg:justify-end">
              <img
                src={heroPreviewProfileUrl}
                alt="Xem trước Hồ sơ và biểu đồ ELO"
                className="h-36 w-52 shrink-0 rounded-xl border border-[var(--gr-band-border)] object-cover object-left-top"
              />
              <motion.p
                className="max-w-xs text-center text-sm leading-relaxed text-[var(--gr-band-ink-muted)] sm:text-right sm:text-base"
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.5, delay: 0.1 }}
              >
                Biểu đồ ELO, lịch sử nộp bài và heatmap hoạt động cập nhật trực tiếp trên hồ sơ.
              </motion.p>
            </div>
          </div>

          <div className="flex max-w-4xl flex-col items-center gap-9 text-center">
            <motion.h2
              className="font-serif text-3xl font-normal leading-tight tracking-tight text-[var(--gr-band-ink)] sm:text-5xl lg:text-6xl text-balance"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.6 }}
            >
              Nền tảng luyện tập và thi đấu lập trình gọn gàng, trung thực và tập trung vào code.
            </motion.h2>

            <Link
              to="/register"
              className="animated-btn inline-flex items-center gap-2 rounded-full border-[1.5px] border-[var(--gr-band-accent)] p-1.5 no-underline transition-opacity hover:opacity-90"
            >
              <span
                className="flex size-11 items-center justify-center rounded-full bg-[var(--gr-band-accent)]"
                aria-hidden="true"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M6 5L13 12L6 19"
                    stroke="var(--gr-band-accent-fg)"
                    strokeWidth="2.5"
                    strokeLinecap="square"
                    strokeDasharray="4 5"
                  />
                  <path
                    d="M13 5L20 12L13 19"
                    stroke="var(--gr-band-accent-fg)"
                    strokeWidth="2.5"
                    strokeLinecap="square"
                    strokeDasharray="4 5"
                  />
                </svg>
              </span>
              <span className="flex h-11 items-center justify-center rounded-full bg-[var(--gr-band-accent)] px-6 text-base font-bold text-[var(--gr-band-accent-fg)]">
                Tạo tài khoản miễn phí
              </span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default About;
