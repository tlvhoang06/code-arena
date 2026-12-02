import { Route, Routes } from 'react-router-dom';
import { AppFeatureStub } from '@/core/router/FeatureStub';

/**
 * Nested AppShell routes for Problem Setter workspace (`/setter/*`).
 */
export function SetterAppRoutes() {
  const stubElement = (
    <AppFeatureStub
      title="Khu vực Problem Setter"
      description="Tạo/chỉnh sửa đề bài, quản lý bộ test case và gửi duyệt lên Admin."
      owner="Trương Lê Vũ Hoàng"
      taskId="Task FE-09"
      apiContractRef="docs/api-contract.md · §9.1 Setter"
      sectionTitle="Setter"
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
 * Nested AppShell routes for Admin moderation & system console (`/admin/*`).
 */
export function AdminAppRoutes() {
  const stubElement = (
    <AppFeatureStub
      title="Quản trị hệ thống (Admin)"
      description="Duyệt đề bài chờ kiểm duyệt, quản lý tài khoản và nhật ký vi phạm."
      owner="Trương Lê Vũ Hoàng"
      taskId="Task FE-09"
      apiContractRef="docs/api-contract.md · §9.2 Admin Moderation"
      sectionTitle="Admin"
    />
  );

  return (
    <Routes>
      <Route index element={stubElement} />
      <Route path="*" element={stubElement} />
    </Routes>
  );
}
