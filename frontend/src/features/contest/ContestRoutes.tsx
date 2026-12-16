import { Navigate, Route, Routes } from 'react-router-dom';
import { AppFeatureStub } from '@/core/router/FeatureStub';
import { ContestDetailPage } from './ContestDetailPage';
import { ContestListPage } from './ContestListPage';

/**
 * Nested AppShell routes for public/authenticated Contest browsing (`/contests/*`).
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
  const stubElement = (
    <AppFeatureStub
      title="Quản lý Contest"
      description="Tạo kỳ thi mới, cấu hình đề thi, khung giờ và theo dõi trạng thái tổ chức."
      owner="Nguyễn Gia Hưng"
      taskId="Task FE-06"
      apiContractRef="docs/api-contract.md · §6.4 Contest Manage"
      sectionTitle="Quản lý Contest"
    />
  );

  return (
    <Routes>
      <Route index element={stubElement} />
      <Route path="*" element={stubElement} />
    </Routes>
  );
}
