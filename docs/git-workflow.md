# Quy trình Git & Quy ước làm việc nhóm — CodeArena

Tài liệu này là quy chuẩn bắt buộc cho **4 thành viên Nhóm 10 (NMCNPM_3)** khi phát triển trên repository `code-arena`. GitHub Actions (`pr-check.yml` & `ci.yml`) sẽ tự động kiểm tra các quy ước này trên mỗi Pull Request.

---

## 1. Chiến lược nhánh (Branch Strategy)

- **`main`**: Nhánh chính luôn ở trạng thái **chạy được & pass toàn bộ test**. **Cấm push trực tiếp lên `main`**.
- Mọi thay đổi (tính năng, sửa lỗi, test, tài liệu) đều phải tạo nhánh mới từ `main` và merge vào `main` thông qua **Pull Request (PR)**.

---

## 2. Quy ước đặt tên nhánh (Branch Naming)

Định dạng bắt buộc: `<loại>/<tên-ngắn-kebab-case>` (chỉ dùng chữ thường `a-z`, số `0-9`, dấu `-`, `_`, `.`):

| Tiền tố | Mục đích | Ví dụ chuẩn |
| :--- | :--- | :--- |
| `feature/` | Phát triển tính năng mới (nên kèm `be-` hoặc `fe-`) | `feature/be-auth`, `feature/fe-practice`, `feature/be-matchmaking` |
| `fix/` | Sửa lỗi trên tính năng đã có | `fix/go-judge-timeout`, `fix/elo-rounding` |
| `test/` | Bổ sung Unit / Integration / Load / E2E test | `test/elo-unit-tests`, `test/e2e-u001` |
| `refactor/` | Tối ưu / dọn code không thay đổi hành vi | `refactor/submission-worker` |
| `docs/` | Cập nhật tài liệu (`README`, `api-contract.md`, báo cáo) | `docs/api-contract`, `docs/test-report` |
| `chore/` | Cấu hình Docker, CI/CD, dependencies | `chore/docker-compose-vps` |

---

## 3. Phân vùng nhánh & Thư mục độc quyền theo thành viên

Để hạn chế tối đa xung đột merge (merge conflict), mỗi thành viên làm việc trên các nhánh và thư mục được giao:

| Thành viên | Nhánh gợi ý | Thư mục sở hữu chính |
| :--- | :--- | :--- |
| **1 - Trương Lê Vũ Hoàng** (Nhóm trưởng) | `feature/be-auth`, `feature/be-user`, `feature/be-problem`, `feature/be-leaderboard`, `feature/fe-admin-setter` | `backend/.../modules/auth/`, `user/`, `problem/`, `contest/` (Leaderboard #26), `db/migration/`, `frontend/src/features/admin/`, `.github/` |
| **2 - Nguyễn Ngọc Quang** (FE Lead & QA) | `feature/fe-auth-profile`, `feature/fe-practice`, `feature/fe-arena`, `feature/fe-private-room`, `test/e2e-*` | `frontend/src/core/`, `shared/`, `features/auth/`, `profile/`, `practice/`, `arena/`, `private-room/`, `docs/test-report.md` |
| **3 - Nguyễn Gia Hưng** (`go-judge` & Contest) | `feature/be-submission`, `feature/be-contest`, `feature/fe-contest`, `feature/fe-leaderboard`, `test/be-integration` | `infra/`, `backend/.../modules/submission/`, `contest/`, `frontend/src/features/contest/`, `leaderboard/` |
| **4 - Trần Nam Việt** (Competition Engine) | `docs/api-contract`, `feature/be-matchmaking`, `feature/be-match-engine`, `feature/be-elo`, `feature/be-private-room`, `feature/be-turn-based`, `feature/fe-turn-based` | `docs/api-contract.md`, `backend/.../modules/match/`, `frontend/src/features/turn-based/` |

> **Lưu ý:** Nếu cần sửa file dùng chung (`App.tsx`, `pom.xml`, `package.json`, `application.yml`), hãy nhắn nhóm trước khi mở PR.

---

## 4. Quy ước Commit & Tiêu đề PR (Conventional Commits)

Định dạng bắt buộc:
```text
<type>(<scope>): <mô tả ngắn gọn bằng tiếng Anh hoặc tiếng Việt không dấu/có dấu rõ nghĩa>
```

* **`type` hợp lệ:** `feat`, `fix`, `test`, `docs`, `refactor`, `chore`, `style`, `perf`, `build`, `ci`
* **`scope` gợi ý:** `auth`, `user`, `problem`, `submission`, `go-judge`, `match`, `elo`, `room`, `turn-based`, `contest`, `leaderboard`, `fe`, `ci`, `docker`

**Ví dụ đạt chuẩn:**
- `feat(auth): implement JWT login and BCrypt password hashing`
- `feat(go-judge): add async submission worker with 15s timeout`
- `fix(match): prevent duplicate ELO update on concurrent finish`
- `test(elo): add JUnit unit tests for win/loss/draw idempotency`
- `docs(api): define REST endpoints and STOMP topics for 1v1 match`

---

## 5. Quy trình làm việc 6 bước mỗi ngày

```bash
# Bước 1: Luôn đồng bộ main mới nhất trước khi tạo nhánh
git checkout main
git pull origin main

# Bước 2: Tạo nhánh feature mới đúng quy ước
git checkout -b feature/be-auth

# Bước 3: Code & viết test trong module của mình, kiểm tra local
.\scripts\run-tests.ps1

# Bước 4: Kiểm tra file thay đổi (đảm bảo không có .env hay file rác) & commit
git status
git add .
git commit -m "feat(auth): add register and login endpoints"

# Bước 5: Push nhánh lên GitHub
git push -u origin feature/be-auth
```

**Bước 6: Tạo Pull Request trên GitHub:**
1. Điền đầy đủ mẫu `.github/PULL_REQUEST_TEMPLATE.md` (nhớ tick `[x]` các mục đã hoàn thành).
2. Đặt tiêu đề PR đúng chuẩn Conventional Commits (VD: `feat(auth): add register and login endpoints`).
3. Chờ cả 3 checks tự động pass (`Backend Test & Coverage`, `Frontend Typecheck, Test & Build`, `PR Convention Gate`).
4. Nhờ ít nhất **1 thành viên khác review & Approve**, sau đó chọn **Squash and merge** vào `main`.
5. Cập nhật trạng thái task sang `Đã xong` trên Google Sheet phân công.

---

## 6. Hướng dẫn Nhóm trưởng bật bảo vệ nhánh `main` trên GitHub

Sau khi push commit đầu tiên lên GitHub, Nhóm trưởng vào **Settings → Branches → Add branch protection rule** (hoặc **Rules → Rulesets**):
1. **Branch name pattern:** `main`
2. Bật **Require a pull request before merging** → **Require approvals:** `1`
3. Bật **Require status checks to pass before merging** → Chọn bắt buộc:
   - `Backend Test & Coverage`
   - `Frontend Typecheck, Test & Build`
   - `PR Convention Gate`
4. Bật **Do not allow bypassing the above settings** (tùy chọn, khuyến nghị bật khi cả nhóm đã quen quy trình).

