import { Route, Routes } from 'react-router-dom';
import { AppFeatureStub } from '@/core/router/FeatureStub';

/**
 * Nested AppShell routes for Private Room lobby (`/rooms/*`).
 */
export function PrivateRoomAppRoutes() {
  const stubElement = (
    <AppFeatureStub
      title="Phòng riêng (Private Room)"
      description="Tạo hoặc tham gia phòng đấu 1vs1 bằng mã phòng 6 ký tự (mặc định Unranked)."
      owner="Nguyễn Ngọc Quang"
      taskId="Task FE-05"
      apiContractRef="docs/api-contract.md · §7.5 Private Room"
      sectionTitle="Private Room"
    />
  );

  return (
    <Routes>
      <Route index element={stubElement} />
      <Route
        path=":roomCode"
        element={
          <AppFeatureStub
            title="Phòng chờ Private Room"
            description="Trạng thái sẵn sàng (Ready) trước khi vào trận đấu 1vs1."
            owner="Nguyễn Ngọc Quang"
            taskId="Task FE-05"
            apiContractRef="docs/api-contract.md · §7.5 Private Room"
            sectionTitle="Room Lobby"
          />
        }
      />
      <Route path="*" element={stubElement} />
    </Routes>
  );
}
