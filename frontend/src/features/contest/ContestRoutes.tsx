import { Route, Routes, useParams } from 'react-router-dom';
import { AppFeatureStub, WorkspaceFeatureStub } from '@/core/router/FeatureStub';

/**
 * Nested AppShell routes for public/authenticated Contest browsing (`/contests/*`).
 */
export function ContestAppRoutes() {
  return (
    <Routes>
      <Route
        index
        element={
          <AppFeatureStub
            title="Kỳ thi lập trình (Contests)"
            description="Danh sách kỳ thi đang diễn ra, sắp tới và đã kết thúc theo thời gian thực."
            owner="Nguyễn Gia Hưng"
            taskId="Task FE-06"
            apiContractRef="docs/api-contract.md · §6 Contests"
            sectionTitle="Contests"
          />
        }
      />
      <Route
        path=":contestId"
        element={
          <AppFeatureStub
            title="Chi tiết kỳ thi Contest"
            description="Danh sách bài tập trong kỳ thi, thời gian làm bài và bảng xếp hạng Contest."
            owner="Nguyễn Gia Hưng"
            taskId="Task FE-06"
            apiContractRef="docs/api-contract.md · §6 Contests"
            sectionTitle="Contest Detail"
          />
        }
      />
      <Route
        path="*"
        element={
          <AppFeatureStub
            title="Kỳ thi lập trình (Contests)"
            description="Danh sách kỳ thi đang diễn ra, sắp tới và đã kết thúc theo thời gian thực."
            owner="Nguyễn Gia Hưng"
            taskId="Task FE-06"
            apiContractRef="docs/api-contract.md · §6 Contests"
            sectionTitle="Contests"
          />
        }
      />
    </Routes>
  );
}

/**
 * Nested AppShell routes for Organizer/Admin contest management (`/contests/manage/*`).
 */
export function ContestManageRoutes() {
  return (
    <Routes>
      <Route
        index
        element={
          <AppFeatureStub
            title="Quản lý Contest"
            description="Tạo kỳ thi mới, cấu hình đề thi, khung giờ và theo dõi trạng thái tổ chức."
            owner="Nguyễn Gia Hưng"
            taskId="Task FE-06"
            apiContractRef="docs/api-contract.md · §6.4 Contest Manage"
            sectionTitle="Quản lý Contest"
          />
        }
      />
      <Route
        path="*"
        element={
          <AppFeatureStub
            title="Quản lý Contest"
            description="Tạo kỳ thi mới, cấu hình đề thi, khung giờ và theo dõi trạng thái tổ chức."
            owner="Nguyễn Gia Hưng"
            taskId="Task FE-06"
            apiContractRef="docs/api-contract.md · §6.4 Contest Manage"
            sectionTitle="Quản lý Contest"
          />
        }
      />
    </Routes>
  );
}

/**
 * Full-viewport Contest problem solving workspace (`/contests/:contestId/problems/:problemId`).
 */
export function ContestWorkspacePage() {
  const { contestId, problemId } = useParams<{ contestId: string; problemId: string }>();

  return (
    <WorkspaceFeatureStub
      modeLabel="CONTEST"
      title={`Contest #${contestId ?? '1'} · Bài ${problemId ?? '1'}`}
      backTo="/contests"
      backLabel="Contests"
      owner="Nguyễn Gia Hưng"
      taskId="Task FE-06"
      apiContractRef="docs/api-contract.md · §6 Contest Submissions"
      centerLabel="Contest Timer"
    />
  );
}
