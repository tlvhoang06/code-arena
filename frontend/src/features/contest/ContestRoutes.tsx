import { Navigate, Route, Routes } from 'react-router-dom';
import { ArenaPreview } from '@/core/router/ArenaPreview';
import { ContestDetailPage } from './ContestDetailPage';
import { ContestListPage } from './ContestListPage';

/**
 * Nested AppShell routes for Contest browsing (`/contests/*`).
 */
export function ContestAppRoutes() {
  return (
    <Routes>
      <Route index element={<ContestListPage />} />
      <Route path=":contestId" element={<ContestDetailPage />} />
      <Route path="*" element={<Navigate to="/contests" replace />} />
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
