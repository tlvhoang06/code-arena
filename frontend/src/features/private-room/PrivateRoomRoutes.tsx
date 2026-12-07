import { Route, Routes } from 'react-router-dom';
import { ArenaPreview } from '@/core/router/ArenaPreview';

/**
 * Nested AppShell routes for Private Room lobby (`/rooms/*`).
 */
export function PrivateRoomAppRoutes() {
  const lobbyPreview = (
    <ArenaPreview
      variant="page"
      title="Phòng riêng (Private Room)"
      description="Tạo hoặc tham gia phòng đấu 1vs1 cùng bạn bè bằng mã phòng 6 ký tự (mặc định Unranked)."
      sectionTitle="Private Room"
      wireframe="lobby"
      highlights={[
        'Tạo phòng với mã mời 6 ký tự và tùy chọn độ khó đề thi.',
        'Trạng thái sẵn sàng (Ready) hai phía trước khi mở đề đồng bộ.',
        'Giữ nguyên tốc độ chấm go-judge mà không ảnh hưởng ELO Ranked.',
      ]}
    />
  );

  return (
    <Routes>
      <Route index element={lobbyPreview} />
      <Route
        path=":roomCode"
        element={
          <ArenaPreview
            variant="page"
            title="Phòng chờ Private Room"
            description="Kiểm tra trạng thái sẵn sàng (Ready) của hai đấu thủ trước khi bắt đầu trận đấu."
            sectionTitle="Room Lobby"
            wireframe="lobby"
            highlights={[
              'Chia sẻ nhanh mã phòng 6 ký tự cho đối thủ.',
              'Xác nhận ngôn ngữ và đề bài đã chọn cho trận đấu.',
              'Bắt đầu đồng hồ đếm ngược ngay khi cả hai sẵn sàng.',
            ]}
          />
        }
      />
      <Route path="*" element={lobbyPreview} />
    </Routes>
  );
}
