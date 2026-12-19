import { useParams } from 'react-router-dom';
import { ArenaPreview } from '@/core/router/ArenaPreview';

/**
 * Full-viewport Contest problem solving workspace (`/contests/:contestId/problems/:problemId`).
 */
export function ContestWorkspacePage() {
  const { contestId, problemId } = useParams<{ contestId: string; problemId: string }>();

  return (
    <ArenaPreview
      variant="workspace"
      modeLabel="CONTEST"
      title={`Contest #${contestId ?? '1'} · Bài ${problemId ?? '1'}`}
      description="Không gian giải bài trong kỳ thi Contest đang được hoàn thiện đồng bộ."
      backTo="/contests"
      backLabel="Contests"
      centerLabel="Contest Timer"
      wireframe="contest"
      highlights={[
        'Đồng hồ đếm ngược thời gian còn lại của kỳ thi.',
        'Trình soạn thảo Monaco hỗ trợ C++17, Java 17 và Python 3.',
        'Cập nhật điểm bài thi ngay sau khi go-judge hoàn tất chấm.',
      ]}
    />
  );
}
