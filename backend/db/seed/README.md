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

## 2. Ngân hàng bài toán mẫu (`V4__seed_demo_problems.sql`)

Gồm **17 bài toán** (15 `PUBLISHED` trải đều ELO `800–2000` cho Practice/Matchmaking/Contest, 1 `PENDING_REVIEW` cho hàng đợi Admin, 1 `DRAFT` cho luồng Setter `submit-review`):

| Slug | Độ khó | ELO | Trạng thái | Chủ đề |
| :--- | :--- | :---: | :--- | :--- |
| `sum-two-numbers` | EASY | 800 | `PUBLISHED` | `math,basics` |
| `palindrome-string` | EASY | 850 | `PUBLISHED` | `string,two-pointers` |
| `two-sum` | EASY | 900 | `PUBLISHED` | `array,hash-table` |
| `binary-search` | EASY | 950 | `PUBLISHED` | `binary-search,array` |
| `valid-parentheses` | EASY | 1050 | `PUBLISHED` | `stack,string` |
| `count-distinct-elements` | EASY | 1100 | `DRAFT` | `array,hash-table` |
| `maximum-subarray` | MEDIUM | 1150 | `PUBLISHED` | `array,dp,greedy` |
| `merge-intervals` | MEDIUM | 1250 | `PUBLISHED` | `array,sorting` |
| `climbing-stairs-k-steps` | MEDIUM | 1300 | `PUBLISHED` | `dp,math` |
| `coin-change-min` | MEDIUM | 1400 | `PUBLISHED` | `dp` |
| `shortest-path-grid` | MEDIUM | 1500 | `PUBLISHED` | `bfs,graph` |
| `longest-increasing-subsequence` | MEDIUM | 1600 | `PUBLISHED` | `dp,binary-search` |
| `topological-sort-tasks` | MEDIUM | 1650 | `PUBLISHED` | `graph,topological-sort` |
| `dijkstra-shortest-path` | HARD | 1750 | `PUBLISHED` | `graph,shortest-path` |
| `edit-distance` | HARD | 1850 | `PUBLISHED` | `dp,string` |
| `knapsack-01` | HARD | 1950 | `PENDING_REVIEW` | `dp` |
| `segment-tree-range-sum` | HARD | 2000 | `PUBLISHED` | `segment-tree,data-structures` |
