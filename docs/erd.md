# CodeArena — Thiết kế Cơ sở dữ liệu & ERD (PostgreSQL 15)

Tài liệu đặc tả lược đồ cơ sở dữ liệu quan hệ chuẩn hóa cho **6 module** của CodeArena (`auth`, `user`, `problem`, `submission`, `match`, `contest`), đồng bộ với migration [V2__init_core_schema.sql](../backend/src/main/resources/db/migration/V2__init_core_schema.sql).

---

## 1. Sơ đồ Thực thể – Mối quan hệ (ERD)

```mermaid
erDiagram
    users ||--o{ problems : "authors / approves"
    problems ||--|{ test_cases : "has"
    users ||--o{ submissions : "submits"
    problems ||--o{ submissions : "targeted by"

    users ||--o{ contests : "organizes"
    contests ||--o{ contest_problems : "includes"
    problems ||--o{ contest_problems : "used in"
    contests ||--o{ contest_participants : "has"
    users ||--o{ contest_participants : "joins"
    contests ||--o{ submissions : "receives"

    users ||--o{ private_rooms : "hosts / joins"
    private_rooms ||--o{ private_room_kicked_users : "blocks"
    users ||--o{ private_room_kicked_users : "kicked from"
    private_rooms ||--o{ matches : "starts"

    users ||--o{ matches : "competes"
    problems ||--o{ matches : "assigned to"
    matches ||--o{ match_turns : "tracks turns"
    users ||--o{ match_turns : "acts in"
    matches ||--o{ submissions : "receives"
    matches ||--o{ elo_history : "records delta"
    users ||--o{ elo_history : "earns ELO"
    users ||--o| matchmaking_queue : "waits in"
```

---

## 2. Phân bổ bảng theo Module & Thành viên

| Nhóm bảng | Module | Phụ trách | Mục đích chính |
| :--- | :--- | :--- | :--- |
| `users` | `auth`, `user` | **Hoàng** | Tài khoản, mật khẩu BCrypt (cost ≥ 10), phân quyền RBAC (`CODER`, `SETTER`, `ORGANIZER`, `ADMIN`), điểm ELO, thống kê thắng/thua/hòa, khóa tài khoản (`is_locked`). |
| `problems`, `test_cases` | `problem` | **Hoàng** | Ngân hàng đề bài, độ khó ELO cho Adaptive Selection, giới hạn thời gian/bộ nhớ (`<= 256MB`), quy trình duyệt `DRAFT -> PENDING_REVIEW -> PUBLISHED / HIDDEN`, bộ test Input/Output. |
| `submissions` | `submission` | **Hưng** | Hàng đợi chấm bất đồng bộ (`QUEUED -> RUNNING -> COMPLETED / SYSTEM_ERROR`), ngôn ngữ (`CPP17`, `JAVA17`, `PYTHON3`), verdict từ `go-judge`, lưu `submitted_at` để phân định thắng thua. |
| `contests`, `contest_problems`, `contest_participants` | `contest` | **Hưng** (Contest) · **Hoàng** (Leaderboard #26) | Quản lý kỳ thi (`UPCOMING -> ACTIVE -> CLOSED`), gán bài thi & thang điểm, tính tổng điểm + `penalty_minutes` cho Leaderboard realtime. |
| `matches`, `match_turns`, `private_rooms`, `private_room_kicked_users`, `matchmaking_queue`, `elo_history` | `match` | **Việt** | Hàng chờ tìm trận (±100, nới +50/15s, tối đa 3 phút), vòng đời trận 1vs1 (`MATCHING -> READY -> IN_PROGRESS -> FINISHED / CANCELLED`), lượt đấu Turn-based (10 phút/lượt), phòng riêng Room Code 6 ký tự (mặc định Unranked, Kick list) và lịch sử biến động ELO. |

---

## 3. Ràng buộc toàn vẹn dữ liệu cốt lõi

1. **Chống cập nhật ELO trùng lặp (NFR-06 · Idempotency):**
   - Bảng `matches` có cờ `elo_applied BOOLEAN NOT NULL DEFAULT FALSE`.
   - Bảng `elo_history` đặt `UNIQUE (user_id, match_id)`, bảo đảm ở mức CSDL rằng mỗi trận đấu không thể cộng/trừ ELO lần thứ hai cho cùng người chơi.
2. **Bảo vệ phòng riêng & đấu 1vs1 (U001, U002):**
   - `matches`: `CHECK (player_a_id <> player_b_id)` — không thể tự ghép đấu với chính mình.
   - `private_rooms`: `CHECK (guest_id IS NULL OR guest_id <> host_id)`, `room_code` dài 6 ký tự duy nhất (`UNIQUE`), `is_ranked` mặc định `FALSE` (Unranked).
   - `private_room_kicked_users`: khóa chính ghép `(room_id, user_id)` ngăn người bị Host kick vào lại phòng.
3. **Phân định ngữ cảnh bài nộp (`submissions`):**
   - Một `submission` thuộc đúng 1 ngữ cảnh: Practice (`match_id IS NULL AND contest_id IS NULL`), Match (`match_id IS NOT NULL`), hoặc Contest (`contest_id IS NOT NULL`), ràng buộc bởi `CHECK (NOT (match_id IS NOT NULL AND contest_id IS NOT NULL))`.
4. **Chỉ mục tối ưu truy vấn (`Indexes`):**
   - `idx_problems_status_elo`: phục vụ thuật toán **Adaptive Problem Selection** lọc đề `PUBLISHED` theo khoảng `elo_difficulty`.
   - `idx_matches_players_created`: phục vụ lọc **10 trận gần nhất** của 2 người chơi để tránh lặp đề.
   - `idx_submissions_user_submitted` & `idx_submissions_match`: phục vụ `Submission History` phân trang và kiểm tra verdict trong trận đấu.
   - `idx_contest_participants_leaderboard`: tăng tốc sắp xếp bảng xếp hạng Contest (`total_score DESC, penalty_minutes ASC`).

