# Seed Data — CodeArena (Task #6)

Dữ liệu mẫu được tách riêng vào thư mục `classpath:db/seed/` (`backend/src/main/resources/db/seed/`) dưới dạng **Flyway Repeatable Migrations (`R__01`..`R__03`)**:
- Không xung đột với đánh số `V1, V2, V3...` của `classpath:db/migration/` (kể cả `V3` cho `private_rooms.mode` trong `docs/api-contract.md`).
- Được bật mặc định ở môi trường dev (`application.yml`: `locations: classpath:db/migration,classpath:db/seed`) để fresh clone chạy là có sẵn dữ liệu demo, và **tắt tự động ở `prod`** (`application-prod.yml`).
- Toàn bộ script đều kiểm tra `WHERE NOT EXISTS` để chèn an toàn không trùng lặp. Lưu ý: nếu sửa nội dung dòng đã seed sẵn sau khi DB local đã chạy, cần reset volume DB (`docker compose down -v`).

> **Cảnh báo bảo mật:** Tuyệt đối **không** dùng dữ liệu và mật khẩu demo (`CodeArena123`) trên môi trường public/production; khi deploy VPS hãy chạy với `--spring.profiles.active=prod`.

---

## 1. Bảng quy đổi ELO → `rank_title` (Thống nhất cho #6, #8, #20)

| Khoảng ELO | `rank_title` |
| :---: | :--- |
| `0 – 1200` | `Newbie` |
| `1201 – 1399` | `Apprentice` |
| `1400 – 1599` | `Pupil` |
| `1600 – 1799` | `Specialist` |
| `1800 – 1999` | `Expert` |
| `>= 2000` | `Master` |

---

## 2. Tài khoản mẫu (`R__01_seed_demo_users.sql`)

Mật khẩu chung cho toàn bộ tài khoản demo (băm bằng `BCryptPasswordEncoder(10)`): **`CodeArena123`**

| Username | Email | Role | ELO | `rank_title` | Trạng thái | Mục đích kiểm thử |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| `coder_a` | `coder_a@codearena.dev` | `CODER` | 1200 | `Newbie` | Active | Đấu thủ 1 (Matchmaking 1vs1, Practice, Contest) |
| `coder_b` | `coder_b@codearena.dev` | `CODER` | 1240 | `Apprentice` | Active | Đấu thủ 2 (chênh ±40 ELO so với `coder_a` → ghép trận ngay) |
| `pro_coder` | `pro_coder@codearena.dev` | `CODER` | 1850 | `Expert` | Active | Đấu thủ ELO cao (Leaderboard & Adaptive Selection) |
| `setter_1` | `setter_1@codearena.dev` | `SETTER` | 1600 | `Specialist` | Active | Tạo/sửa đề, upload testcase, gửi duyệt (`submit-review`) |
| `organizer_1` | `organizer_1@codearena.dev` | `ORGANIZER` | 1450 | `Pupil` | Active | Khởi tạo và quản lý kỳ thi Contest |
| `admin_1` | `admin_1@codearena.dev` | `ADMIN` | 1500 | `Pupil` | Active | Duyệt/ẩn đề bài, khóa/mở tài khoản |
| `locked_user` | `locked_user@codearena.dev` | `CODER` | 1100 | `Newbie` | **Locked** | Test từ chối đăng nhập (`403 Forbidden`) khi bị khóa |

---

## 3. Ngân hàng bài toán & Test Cases (`R__02` & `R__03`)

Gồm **17 bài toán** (15 `PUBLISHED` trải đều ELO `800–2000`, 1 `PENDING_REVIEW`, 1 `DRAFT`) và **61 test cases** (mỗi bài gồm `1` test public `is_sample = true` + `2–3` test hidden `is_sample = false`, tổng điểm mỗi bài = `100`). Đây là bộ test chức năng (functional cases); bộ test tải nặng để đo TLE/p95 sẽ được sinh bổ sung ở giai đoạn tích hợp (#16, #33).

| Slug | Độ khó | ELO | Trạng thái | Public / Hidden | Chủ đề |
| :--- | :--- | :---: | :--- | :---: | :--- |
| `sum-two-numbers` | EASY | 800 | `PUBLISHED` | 1 / 3 | `math,basics` |
| `palindrome-string` | EASY | 850 | `PUBLISHED` | 1 / 3 | `string,two-pointers` |
| `two-sum` | EASY | 900 | `PUBLISHED` | 1 / 3 | `array,hash-table` |
| `binary-search` | EASY | 950 | `PUBLISHED` | 1 / 3 | `binary-search,array` |
| `valid-parentheses` | EASY | 1050 | `PUBLISHED` | 1 / 3 | `stack,string` |
| `count-distinct-elements` | EASY | 1100 | `DRAFT` | 1 / 2 | `array,hash-table` |
| `maximum-subarray` | MEDIUM | 1150 | `PUBLISHED` | 1 / 3 | `array,dp,greedy` |
| `merge-intervals` | MEDIUM | 1250 | `PUBLISHED` | 1 / 2 | `array,sorting` |
| `climbing-stairs-k-steps` | MEDIUM | 1300 | `PUBLISHED` | 1 / 3 | `dp,math` |
| `coin-change-min` | MEDIUM | 1400 | `PUBLISHED` | 1 / 3 | `dp` |
| `shortest-path-grid` | MEDIUM | 1500 | `PUBLISHED` | 1 / 3 | `bfs,graph` |
| `longest-increasing-subsequence` | MEDIUM | 1600 | `PUBLISHED` | 1 / 3 | `dp,binary-search` |
| `topological-sort-tasks` | MEDIUM | 1650 | `PUBLISHED` | 1 / 3 | `graph,topological-sort` |
| `dijkstra-shortest-path` | HARD | 1750 | `PUBLISHED` | 1 / 2 | `graph,shortest-path` |
| `edit-distance` | HARD | 1850 | `PUBLISHED` | 1 / 2 | `dp,string` |
| `knapsack-01` | HARD | 1950 | `PENDING_REVIEW` | 1 / 2 | `dp` |
| `segment-tree-range-sum` | HARD | 2000 | `PUBLISHED` | 1 / 2 | `segment-tree,data-structures` |
