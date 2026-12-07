import { useState } from 'react';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
  ctaLabel: string;
  ctaTo: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'matchmaking',
    question: 'Thuật toán ghép trận ELO & chọn đề hoạt động như thế nào?',
    answer:
      'Hàng chờ bắt đầu ghép đối thủ trong khoảng ±100 ELO và tự động nới thêm +50 mỗi 15 giây (tối đa 3 phút). Khi ghép thành công, hệ thống chọn đề PUBLISHED gần với ELO trung bình của hai người và loại trừ tuyệt đối các đề thuộc 10 trận gần nhất.',
    ctaLabel: 'Mở sảnh đấu 1vs1',
    ctaTo: '/matches/1',
  },
  {
    id: 'private-room',
    question: 'Phòng riêng (Private Room) có bị cày ELO gian lận không?',
    answer:
      'Không. Phòng riêng dùng Room Code 6 ký tự chống brute-force và mặc định ở chế độ Unranked (không thay đổi ELO). Trận đấu chỉ tính điểm xếp hạng khi cả Host và Guest đều chủ động bật xác nhận đồng thuận Ranked trước khi bấm Start.',
    ctaLabel: 'Khám phá Phòng riêng',
    ctaTo: '/rooms',
  },
  {
    id: 'go-judge',
    question: 'Sandbox go-judge hỗ trợ ngôn ngữ và giới hạn tài nguyên nào?',
    answer:
      'CodeArena hỗ trợ C++17, Java 17 và Python 3 chạy trong container go-judge cô lập hoàn toàn mạng, giới hạn bộ nhớ tối đa 256MB và timeout 15s kèm retry tự động. Mọi lỗi hệ thống đều trả SYSTEM_ERROR rõ ràng, tuyệt đối không báo nhầm Accepted.',
    ctaLabel: 'Thử nộp bài ở Practice',
    ctaTo: '/practice',
  },
  {
    id: 'reauth',
    question: 'Hết hạn đăng nhập hoặc rớt mạng giữa trận có bị mất code không?',
    answer:
      'Khi phiên JWT hết hạn ngay lúc bạn đang code trong WorkspaceShell, hệ thống mở hộp thoại đăng nhập lại tại chỗ (In-Place Re-auth) mà không điều hướng mất màn hình hay code đang gõ. Nếu rớt kết nối tạm thời giữa trận, hệ thống chờ kết nối lại tới 3 phút.',
    ctaLabel: 'Đăng nhập tài khoản demo',
    ctaTo: '/login',
  },
  {
    id: 'setter-admin',
    question: 'Quy trình đóng góp đề bài và kiểm duyệt của Setter / Admin ra sao?',
    answer:
      'Setter tạo đề ở trạng thái DRAFT, tải bộ test cases public/hidden rồi gửi duyệt (PENDING_REVIEW). Tài khoản ADMIN kiểm tra chất lượng và chuyển sang PUBLISHED hoặc HIDDEN; người chơi thường không thể xem các đề chưa công khai.',
    ctaLabel: 'Xem bảng xếp hạng',
    ctaTo: '/leaderboard',
  },
];

/**
 * Full-width interactive split FAQ paired with contextual CodeArena routes.
 */
export function FaqSection() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const activeItem = FAQ_ITEMS[selectedIndex] ?? FAQ_ITEMS[0];

  return (
    <section aria-label="Câu hỏi thường gặp" className="bg-app py-12 lg:py-16">
      <div className="flex w-full flex-col gap-8 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3">
          <div className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="size-2 rounded-[2px] bg-brand" />
            <span className="font-mono text-xs font-semibold tracking-wider text-ink-muted uppercase">
              Câu hỏi thường gặp
            </span>
          </div>
          <h2 className="max-w-3xl text-2xl font-bold tracking-tight text-balance text-ink-primary sm:text-4xl">
            Giải đáp nhanh về luật đấu, chấm bài &amp; tài khoản
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div
            role="list"
            aria-label="Danh sách câu hỏi"
            className="flex flex-col gap-2 rounded-md border border-border-muted bg-subtle p-3 lg:col-span-5"
          >
            {FAQ_ITEMS.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedIndex(idx)}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-sm px-4 py-3 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                    isSelected
                      ? 'border border-brand bg-surface text-ink-primary'
                      : 'border border-transparent text-ink-secondary hover:bg-elevated hover:text-ink-primary'
                  )}
                >
                  <span>{item.question}</span>
                  <ChevronRight
                    className={cn(
                      'size-4 shrink-0 transition-transform',
                      isSelected ? 'translate-x-0.5 text-brand' : 'text-ink-muted'
                    )}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          <div className="flex flex-col justify-between rounded-md border border-border-muted bg-surface p-6 lg:col-span-7 lg:p-8">
            <div key={activeItem.id} className="flex flex-col gap-4">
              <span className="font-mono text-xs font-semibold tracking-wider text-brand uppercase">
                Trả lời · 0{selectedIndex + 1}
              </span>
              <h3 className="text-xl font-bold text-ink-primary sm:text-2xl">
                {activeItem.question}
              </h3>
              <p className="max-w-prose text-base leading-relaxed text-ink-secondary">
                {activeItem.answer}
              </p>
            </div>

            <div className="mt-8 flex items-center justify-end border-t border-border-subtle pt-4">
              <Button asChild variant="outline" size="sm">
                <Link to={activeItem.ctaTo}>
                  <span>{activeItem.ctaLabel}</span>
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
