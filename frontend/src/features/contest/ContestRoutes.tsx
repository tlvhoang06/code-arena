import { Route, Routes, useParams } from 'react-router-dom';
import { ArenaPreview } from '@/core/router/ArenaPreview';

/**
 * Nested AppShell routes for Contest browsing (`/contests/*`).
 */
export function ContestAppRoutes() {
  const listPreview = (
    <ArenaPreview
      variant="page"
      title="Kỳ thi lập trình (Contests)"
      description="Tham gia các kỳ thi theo khung giờ cố định, giải nhiều bài toán và leo bảng xếp hạng."
      sectionTitle="Contests"
      wireframe="contest"
      highlights={[
        'Theo dõi kỳ thi đang diễn ra, sắp mở đăng ký và đã kết thúc.',
        'Bảng điểm tổng hợp điểm từng bài và thời gian phạt chuẩn ACM/IOI.',
        'Lưu lịch sử bài nộp và đồng bộ xếp hạng sau kỳ thi.',
      ]}
    />
  );

  return (
    <Routes>
      <Route index element={listPreview} />
      <Route
        path=":contestId"
        element={
          <ArenaPreview
            variant="page"
            title="Chi tiết kỳ thi Contest"
            description="Xem danh sách bài tập, đồng hồ kỳ thi và thứ hạng hiện tại của thí sinh."
            sectionTitle="Contest Detail"
            wireframe="contest"
            highlights={[
              'Mở thẳng từng bài trong không gian Workspace Split-Screen.',
              'Hiển thị điểm đạt được và số lượt thử theo thời gian thực.',
              'Bảng xếp hạng nội bộ cập nhật liên tục suốt kỳ thi.',
            ]}
          />
        }
      />
      <Route path="*" element={listPreview} />
    </Routes>
  );
}

/**
 * Nested AppShell routes for Organizer/Admin contest management (`/contests/manage/*`).
 */
export function ContestManageRoutes() {
  const managePreview = (
    <ArenaPreview
      variant="page"
      title="Quản lý Contest"
      description="Khởi tạo kỳ thi mới, gán bộ đề và kiểm soát thời gian mở đóng kỳ thi."
      sectionTitle="Quản lý Contest"
      wireframe="console"
      highlights={[
        'Thiết lập khung giờ bắt đầu, kết thúc và quy tắc tính điểm.',
        'Chọn lọc đề bài đã được duyệt từ kho Setter.',
        'Theo dõi trạng thái nộp bài của thí sinh trong suốt kỳ thi.',
      ]}
    />
  );

  return (
    <Routes>
      <Route index element={managePreview} />
      <Route path="*" element={managePreview} />
    </Routes>
  );
}

/**
 * Full-viewport Contest problem solving workspace (`/contests/:contestId/problems/:problemId`).
 */
export function ContestWorkspacePage() {
  const { contestId, problemId } = useParams<{ contestId: string; problemId: string }>();

  return (
    <ArenaPreview
      variant="workspace"
      modeLabel="CONTEST"
      title={`Contest #${contestId ?? '1'} · Bài ${problemId ?? '1'}`}
      description="Không gian giải bài trong kỳ thi Contest đang được hoàn thiện đồng bộ."
      backTo="/contests"
      backLabel="Contests"
      centerLabel="Contest Timer"
      wireframe="contest"
      highlights={[
        'Đồng hồ đếm ngược thời gian còn lại của kỳ thi.',
        'Trình soạn thảo Monaco hỗ trợ C++17, Java 17 và Python 3.',
        'Cập nhật điểm bài thi ngay sau khi go-judge hoàn tất chấm.',
      ]}
    />
  );
}
