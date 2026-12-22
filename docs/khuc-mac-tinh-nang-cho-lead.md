# CodeArena — Ghi chú các khúc mắc tính năng & API Contract cần trao đổi với Lead

> **Phạm vi đối chiếu:** `docs/api-contract.md` (v1.1.0), `frontend/src/core/router/routes.tsx`, `frontend/src/features/practice/`, `frontend/src/features/arena/`.  
> **Mục đích:** Tổng hợp các điểm lệch giữa kỳ vọng trải nghiệm thực tế và đặc tả MVP hiện tại để Team Lead cùng nhóm Backend/Frontend chốt phương án xử lý (trong MVP hoặc chuyển sang Post-MVP).

---

## 1. Thiếu API `Run Sample` (chạy thử mẫu / custom test không lưu bài nộp)

- **Hiện trạng API Contract (`docs/api-contract.md` — Mục 6):**
  - Chỉ có `POST /api/submissions` (chấm thật toàn bộ test case qua `go-judge`, lưu lịch sử nộp bài, cập nhật thống kê).
  - **Không** có endpoint chạy thử với dữ liệu mẫu (`sampleInput` / custom input) mà không tạo bản ghi `Submission`.
- **Hiện trạng Frontend (`frontend/src/features/practice/PracticeWorkspacePage.tsx`):**
  - Nút `Run Sample` hiện chỉ kiểm tra code rỗng và giới hạn 64 KB UTF-8 ở trình duyệt rồi chuyển người dùng sang tab `Sample I/O` để tự đối chiếu.
- **Rủi ro UX:** Người dùng có thể hiểu nhầm rằng bấm `Run Sample` sẽ thực thi code và in output thực tế giống LeetCode/Codeforces.
- **Đề xuất trao đổi với Lead:**
  1. **Nếu MVP giữ nguyên không làm API chạy thử:** Cho phép FE đổi lại nhãn & cơ chế nút cho trung thực tuyệt đối (ví dụ `"Kiểm tra & Xem Sample I/O"` hoặc gộp kiểm tra nhanh + nút `"Mở Sample I/O"`), tránh gây kỳ vọng sai.
  2. **Nếu bổ sung ở giai đoạn sau:** Đề xuất thêm `POST /api/submissions/run-sample` (nhận `problemId`, `language`, `sourceCode`, `customInput`, giới hạn rate-limit riêng) trả `stdout`/`stderr`/`compileOutput` mà không ghi DB.

---

## 2. Toàn bộ API nghiệp vụ yêu cầu JWT (chưa có luồng Khách dùng thử)

- **Hiện trạng API Contract (`docs/api-contract.md` — Mục 1.2, 5.1, 5.2):**
  - Chỉ `/api/health`, `/actuator/health`, `/api/auth/register`, `/api/auth/login` và handshake `/ws/**` được mở `permitAll`.
  - `GET /api/problems`, `GET /api/problems/{id}`, `/api/contests`, `/api/leaderboard` đều yêu cầu JWT.
- **Hiện trạng Frontend (`frontend/src/core/router/routes.tsx`):**
  - Đang bọc `<RequireAuth />` cho `/practice/*`, `/practice/solve/:problemId`, `/contests/*`, `/leaderboard/*`, `/rooms/*`.
  - Tuy nhiên `MonacoCodeEditor` đã có sẵn cơ chế lưu code nháp cục bộ theo `(problemId, language)` trong `localStorage`.
- **Quyết định tạm thời cho MVP:** Giữ bắt buộc đăng nhập để bám sát SecurityConfig & API Contract hiện tại.
- **Đề xuất trao đổi với Lead (Post-MVP):** Có nên mở `permitAll` cho `GET /api/problems` (`PUBLISHED`), `GET /api/problems/{id}` (`PUBLISHED`), và `GET /api/leaderboard` để khách vãng lai đọc đề, viết thử code trên Hero/Practice trước rồi mới yêu cầu đăng nhập đúng lúc bấm **Nộp bài** (giữ nguyên code nháp từ `localStorage`) hay không?

---

## 3. Bookmark bài toán chưa có API Backend & `ProblemSummary` chưa trả cờ `solved`

- **Hiện trạng Frontend (`frontend/src/features/practice/practiceApi.ts`, `PracticeListPage.tsx`):**
  - Tính năng đánh dấu bài toán (`Bookmarks`) hiện lưu bằng `localStorage` (`codearena_bookmarked_problems`), nên **không** đồng bộ khi đổi trình duyệt/thiết bị.
  - Bảng danh sách `/practice` hiện chỉ hiển thị `#ID` và nút Bookmark, **không** hiển thị cột trạng thái `Đã giải / Đã thử` vì `GET /api/problems` (§5.1) chưa trả cờ trạng thái theo người dùng hiện tại.
- **Đề xuất trao đổi với Lead:** Xác nhận MVP chấp nhận Bookmark cục bộ & không hiện cột `Solved`, hay sẽ bổ sung trường `solved`/`attempted` trong `GET /api/problems` và endpoint bookmark user ở sprint sau.

---

## 4. Chưa có endpoint cấp/đổi Role (`SETTER` / `ORGANIZER`) trong phạm vi MVP

- **Hiện trạng API Contract (`docs/api-contract.md` — Mục 1.3):**
  - Tài liệu ghi rõ hệ thống chưa có endpoint đổi role (`PATCH /api/admin/users/{id}/role` nằm ngoài MVP); tài khoản `SETTER`, `ORGANIZER`, `ADMIN` được tạo qua Seed Data hoặc cập nhật SQL trực tiếp.
- **Đề xuất trao đổi với Lead:** Chốt lại phạm vi màn hình Admin (`FE-09`) chỉ dừng ở quản lý khóa/mở tài khoản (`is_locked`) và hàng đợi duyệt đề (`PENDING_REVIEW` → `PUBLISHED`/`REJECTED`), tránh thiết kế thừa nút đổi role trên UI Admin khi Backend chưa có API.

---

## 5. Mascot phản ứng theo Verdict ở màn hình giải bài (Ý tưởng Post-MVP)

- **Chốt phạm vi MVP:** Ẩn hoàn toàn Mascot trong màn hình giải bài (`PracticeWorkspacePage`) để giữ trải nghiệm tập trung, nghiêm túc khi viết code.
- **Ý tưởng mở rộng cho giai đoạn sau:** Cho phép hiển thị phản ứng nhỏ, tiết chế (có thể bật/tắt trong cài đặt cá nhân hoặc chỉ hiện ngay khung kết quả `ACCEPTED` / `WRONG_ANSWER` / màn hình thắng-thua `1vs1`) để tạo điểm nhấn cảm xúc mà không gây xao nhãng lúc code.

---

## 6. Hoàn thiện nội dung tiếng Việt & đồng bộ mục `Pricing` trên Hero Page

- **Hiện trạng (`frontend/src/features/arena/ArenaHeroPage.tsx`, `frontend/src/features/arena/growlio/`):**
  - Hero Page hiện dùng nguyên bản bố cục 10 section từ nhánh `feature/fe-hero-page` (`6cd07d0`), đã đồng bộ hoàn toàn sang hệ màu Tensor xanh-đen và dùng Header thống nhất của `AppShell`.
  - Toàn bộ text và dữ liệu minh họa bên trong 10 section hiện vẫn là template tiếng Anh gốc (`Growlio`), bao gồm cả mục `Pricing`.
- **Đề xuất trao đổi với Lead:**
  - Chốt thời điểm nhóm viết lại copy tiếng Việt chuẩn của CodeArena (đấu trường thuật toán, luyện tập, 1vs1, phòng riêng, ELO) thay cho text mẫu tiếng Anh.
  - Chốt hướng xử lý mục `Pricing` trên Hero Page (nếu CodeArena là đồ án phi thương mại/miễn phí hoàn toàn thì thay nội dung card `Pricing` thành *3 Chế độ / Lộ trình cấp bậc ELO* để giữ đúng cấu trúc bố cục mà khớp sản phẩm thật).
