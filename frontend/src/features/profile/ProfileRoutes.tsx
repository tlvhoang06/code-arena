import { Route, Routes, useParams } from 'react-router-dom';
import { AppFeatureStub } from '@/core/router/FeatureStub';

/**
 * Nested AppShell routes for the authenticated user's profile (`/profile/*`).
 */
export function ProfileAppRoutes() {
  const stubElement = (
    <AppFeatureStub
      title="Hồ sơ cá nhân"
      description="Thông tin tài khoản, chỉ số ELO, biểu đồ lịch sử đấu và bài đã giải."
      owner="Nguyễn Ngọc Quang"
      taskId="Task FE-02"
      apiContractRef="docs/api-contract.md · §3.4 Profile & History"
      sectionTitle="Profile"
    />
  );

  return (
    <Routes>
      <Route index element={stubElement} />
      <Route path="*" element={stubElement} />
    </Routes>
  );
}

/**
 * Public/authenticated user profile view (`/users/:userId`).
 */
export function PublicUserProfilePage() {
  const { userId } = useParams<{ userId: string }>();

  return (
    <AppFeatureStub
      title={`Hồ sơ người dùng #${userId ?? ''}`}
      description="Thông tin ELO công khai, huy hiệu rank và lịch sử trận đấu."
      owner="Nguyễn Ngọc Quang"
      taskId="Task FE-02"
      apiContractRef="docs/api-contract.md · §3.5 Public Profile"
      sectionTitle="Public Profile"
    />
  );
}
