import { FaqAccordion, type FaqAccordionItem } from '@/shared/ui';

const CODEARENA_FAQS: readonly FaqAccordionItem[] = [
  {
    id: 'languages',
    question: 'CodeArena hỗ trợ những ngôn ngữ lập trình nào?',
    answer:
      'Hiện tại hệ thống chấm hỗ trợ C++17 (GCC), Java 17 và Python 3 với code mẫu khởi tạo riêng cùng lưu nháp tự động trên trình duyệt.',
    linkLabel: 'Mở Practice Dojo',
    linkTo: '/practice',
  },
  {
    id: 'judge',
    question: 'Bài nộp được chấm và kiểm tra như thế nào?',
    answer:
      'Mỗi bài nộp chạy cô lập trong sandbox go-judge với giới hạn thời gian và bộ nhớ riêng cho từng bài, trả về trạng thái theo thời gian thực.',
  },
  {
    id: 'pricing',
    question: 'CodeArena có thu phí hay yêu cầu gói trả phí không?',
    answer:
      'Không. Toàn bộ Practice Dojo, theo dõi ELO, heatmap hoạt động và tùy chỉnh giao diện đều miễn phí khi đăng ký tài khoản.',
    linkLabel: 'Đăng ký miễn phí',
    linkTo: '/register',
  },
  {
    id: 'elo',
    question: 'Hệ thống ELO và bậc xếp hạng hoạt động ra sao?',
    answer:
      'Người chơi khởi đầu với điểm ELO cơ bản và thăng hạng qua 6 bậc từ Newbie đến Grandmaster dựa trên lịch sử trận đấu và bài giải.',
  },
  {
    id: 'modes',
    question: 'Các chế độ 1vs1, Private Room và Contests khi nào mở?',
    answer:
      'Các chế độ thi đấu thời gian thực đang trong giai đoạn hoàn thiện kết nối API mùa giải; bạn vẫn có thể xem trước cấu trúc từng chế độ trên Dashboard.',
  },
];

const FAQ = () => {
  return (
    <section
      aria-labelledby="codearena-faq-heading"
      className="w-full bg-[var(--gr-canvas)] px-4 py-20 sm:px-6 lg:py-28"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-10">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="inline-flex items-center gap-2">
            <span
              className="size-2 rounded-[2px] bg-[var(--gr-accent)]"
              aria-hidden="true"
            />
            <span className="text-sm font-medium uppercase tracking-wider text-[var(--gr-ink)]">
              FAQ
            </span>
          </div>

          <h2
            id="codearena-faq-heading"
            className="text-3xl font-bold tracking-tight text-[var(--gr-ink)] sm:text-5xl text-balance"
          >
            Câu hỏi thường gặp
          </h2>

          <p className="max-w-xl text-base text-[var(--gr-ink-secondary)]">
            Những thông tin chính về ngôn ngữ hỗ trợ, cơ chế chấm bài và lộ trình mở các chế độ thi đấu.
          </p>
        </div>

        <FaqAccordion items={CODEARENA_FAQS} defaultOpenIndex={0} />
      </div>
    </section>
  );
};

export default FAQ;
