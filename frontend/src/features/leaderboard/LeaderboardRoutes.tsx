import { Route, Routes } from 'react-router-dom';
import { AppFeatureStub } from '@/core/router/FeatureStub';

/**
 * Nested AppShell routes for global and contest leaderboards (`/leaderboard/*`).
 */
export function LeaderboardAppRoutes() {
  return (
    <Routes>
      <Route
        index
        element={
          <AppFeatureStub
            title="Bảng xếp hạng (Leaderboard)"
            description="Bảng xếp hạng ELO toàn hệ thống, cấp bậc Rank và thành tích thi đấu."
            owner="Nguyễn Gia Hưng"
            taskId="Task FE-07"
            apiContractRef="docs/api-contract.md · §8 Leaderboard"
            sectionTitle="Leaderboard"
          />
        }
      />
      <Route
        path="*"
        element={
          <AppFeatureStub
            title="Bảng xếp hạng (Leaderboard)"
            description="Bảng xếp hạng ELO toàn hệ thống, cấp bậc Rank và thành tích thi đấu."
            owner="Nguyễn Gia Hưng"
            taskId="Task FE-07"
            apiContractRef="docs/api-contract.md · §8 Leaderboard"
            sectionTitle="Leaderboard"
          />
        }
      />
    </Routes>
  );
}
