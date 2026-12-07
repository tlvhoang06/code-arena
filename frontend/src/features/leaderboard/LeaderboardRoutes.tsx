import { Route, Routes } from 'react-router-dom';
import { ArenaPreview } from '@/core/router/ArenaPreview';

/**
 * Nested AppShell routes for global and contest leaderboards (`/leaderboard/*`).
 */
export function LeaderboardAppRoutes() {
  const leaderboardPreview = (
    <ArenaPreview
      variant="page"
      title="Bảng xếp hạng (Leaderboard)"
      description="Bảng xếp hạng ELO toàn hệ thống, cấp bậc Rank và thành tích thi đấu của các đấu thủ."
      sectionTitle="Leaderboard"
      wireframe="leaderboard"
      highlights={[
        'Xếp hạng theo điểm ELO hiện tại và tỉ lệ thắng/thua/hòa.',
        'Gắn huy hiệu cấp bậc từ Newbie đến Grandmaster.',
        'Nhấn vào từng đấu thủ để xem hồ sơ công khai và lịch sử đấu.',
      ]}
    />
  );

  return (
    <Routes>
      <Route index element={leaderboardPreview} />
      <Route path="*" element={leaderboardPreview} />
    </Routes>
  );
}
