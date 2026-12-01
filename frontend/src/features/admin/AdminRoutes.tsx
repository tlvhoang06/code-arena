import { Route, Routes } from 'react-router-dom';
import { AppFeatureStub } from '@/core/router/FeatureStub';

/**
 * Nested AppShell routes for Problem Setter workspace (`/setter/*`).
 */
export function SetterAppRoutes() {
  return (
    <Routes>
      <Route
        index
        element={
          <AppFeatureStub
            title="Khu vực Problem Setter"
            description="Tạo/chỉnh sửa đề bài, quản lý bộ test case và gửi duyệt lên Admin."
            owner="Trương Lê Vũ Hoàng"
            taskId="Task FE-09"
            apiContractRef="docs/api-contract.md · §9.1 Setter"
            sectionTitle="Setter"
          />
        }
      />
      <Route
        path="*"
        element={
          <AppFeatureStub
            title="Khu vực Problem Setter"
            description="Tạo/chỉnh sửa đề bài, quản lý bộ test case và gửi duyệt lên Admin."
            owner="Trương Lê Vũ Hoàng"
            taskId="Task FE-09"
            apiContractRef="docs/api-contract.md · §9.1 Setter"
            sectionTitle="Setter"
          />
        }
      />
    </Routes>
  );
}

/**
 * Nested AppShell routes for Admin moderation & system console (`/admin/*`).
 */
export function AdminAppRoutes() {
  return (
    <Routes>
      <Route
        index
        element={
          <AppFeatureStub
            title="Quản trị hệ thống (Admin)"
            description="Duyệt đề bài chờ kiểm duyệt, quản lý tài khoản và nhật ký vi phạm."
            owner="Trương Lê Vũ Hoàng"
            taskId="Task FE-09"
            apiContractRef="docs/api-contract.md · §9.2 Admin Moderation"
            sectionTitle="Admin"
          />
        }
      />
      <Route
        path="*"
        element={
          <AppFeatureStub
            title="Quản trị hệ thống (Admin)"
            description="Duyệt đề bài chờ kiểm duyệt, quản lý tài khoản và nhật ký vi phạm."
            owner="Trương Lê Vũ Hoàng"
            taskId="Task FE-09"
            apiContractRef="docs/api-contract.md · §9.2 Admin Moderation"
            sectionTitle="Admin"
          />
        }
      />
    </Routes>
  );
}
