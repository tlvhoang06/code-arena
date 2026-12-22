import { useParams } from 'react-router-dom';
import { ArenaPreview } from '@/core/router/ArenaPreview';

/**
 * Full-viewport 1v1 ranked/private match workspace entry point (`/matches/:matchId`).
 */
export function MatchWorkspacePage() {
  const { matchId } = useParams<{ matchId: string }>();

  return (
    <ArenaPreview
      variant="workspace"
      modeLabel="1VS1 MATCH"
      title={`Phòng đấu 1vs1 #${matchId ?? '1'}`}
      description="Đấu trường 1vs1 tốc độ theo thời gian thực đang được hoàn thiện cho mùa giải chính thức."
      backTo="/"
      backLabel="Dashboard"
      centerLabel="15:00"
      wireframe="match"
      highlights={[
        'Ghép cặp đối thủ tương đương ELO qua hàng đợi thời gian thực.',
        'Nộp bài trực tiếp lên go-judge, so sánh tốc độ AC và bộ nhớ.',
        'Cập nhật biến động ELO và lịch sử đối đầu ngay khi kết thúc.',
      ]}
    />
  );
}
