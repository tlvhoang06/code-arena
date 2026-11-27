import { useEffect, useState } from 'react';
import { fetchHealth, type HealthResponse } from './core/apiClient';

const ARENA_MODES = [
  {
    tag: 'U003 · SANDBOX',
    title: 'Luyện tập (Practice Dojo)',
    description: 'Soạn thảo code trên Monaco Editor và chấm tự động qua Docker go-judge.',
  },
  {
    tag: 'U001 · ELO RANKED',
    title: 'Đấu trường Solo Ranked 1vs1',
    description: 'Ghép cặp theo ELO (±100, nới +50/15s), chọn bài thích ứng và cập nhật điểm minh bạch.',
  },
  {
    tag: 'U002 · CR-01',
    title: 'Phòng riêng (Private Room)',
    description: 'Tạo phòng đấu 1vs1 với Room Code 6 ký tự, mặc định Unranked để thách đấu bạn bè.',
  },
  {
    tag: 'FR-12 · FR-13',
    title: 'Contest & Leaderboard',
    description: 'Tổ chức kỳ thi theo khung giờ và theo dõi bảng xếp hạng tổng/contest theo thời gian thực.',
  },
];

export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    fetchHealth()
      .then((data) => {
        if (active) {
          setHealth(data);
          setError(false);
        }
      })
      .catch(() => {
        if (active) {
          setError(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="arena-shell">
      <header className="arena-header">
        <div>
          <h1 className="brand-title">
            Code<span className="brand-accent">Arena</span>
          </h1>
          <p className="brand-subtitle">
            Competitive Online Judge Platform · Nhóm 10 (NMCNPM_3)
          </p>
        </div>

        <div
          className={`status-badge ${health ? 'online' : 'offline'}`}
          data-testid="backend-status"
        >
          {health
            ? `API ${health.status} · Sandbox: ${health.sandbox}`
            : error
              ? 'Backend chưa kết nối (Offline)'
              : 'Đang kiểm tra kết nối API...'}
        </div>
      </header>

      <section className="mode-grid" aria-label="Các chế độ CodeArena">
        {ARENA_MODES.map((mode) => (
          <article className="mode-card" key={mode.title}>
            <span className="mode-tag">{mode.tag}</span>
            <h2>{mode.title}</h2>
            <p>{mode.description}</p>
          </article>
        ))}
      </section>
    </main>
  );
}

