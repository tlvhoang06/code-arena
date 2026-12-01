# Seed Data — CodeArena (Task #6)

Dữ liệu mẫu được Flyway tự động nạp khi khởi động Backend (`backend/src/main/resources/db/migration/`). Toàn bộ câu lệnh SQL dùng cơ chế kiểm tra tồn tại (`WHERE NOT EXISTS`) để đảm bảo an toàn khi chạy trên cả PostgreSQL 15 và H2 test mode.

## 1. Tài khoản mẫu (`V3__seed_demo_users.sql`)

Mật khẩu chung cho toàn bộ tài khoản demo (đã băm bằng `BCryptPasswordEncoder(10)`): **`CodeArena123`**

| Username | Email | Role | ELO | Trạng thái | Mục đích kiểm thử |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `coder_a` | `coder_a@codearena.dev` | `CODER` | 1200 | Active | Đấu thủ 1 (Matchmaking 1vs1, Practice, Contest) |
| `coder_b` | `coder_b@codearena.dev` | `CODER` | 1240 | Active | Đấu thủ 2 (chênh ±40 ELO so với `coder_a` → ghép trận ngay) |
| `pro_coder` | `pro_coder@codearena.dev` | `CODER` | 1850 | Active | Đấu thủ ELO cao (test Leaderboard & ngưỡng lọc Matchmaking) |
| `setter_1` | `setter_1@codearena.dev` | `SETTER` | 1600 | Active | Tạo/sửa đề bài, upload testcase, gửi duyệt (`submit-review`) |
| `organizer_1` | `organizer_1@codearena.dev` | `ORGANIZER` | 1450 | Active | Khởi tạo và quản lý kỳ thi Contest |
| `admin_1` | `admin_1@codearena.dev` | `ADMIN` | 1500 | Active | Duyệt/ẩn đề bài, khóa/mở tài khoản |
| `locked_user` | `locked_user@codearena.dev` | `CODER` | 1100 | **Locked** | Test từ chối đăng nhập (`403 Forbidden`) khi tài khoản bị khóa |

