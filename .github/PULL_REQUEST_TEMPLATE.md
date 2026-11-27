## Mô tả thay đổi
<!-- Tóm tắt ngắn gọn bạn đã làm gì và vì sao -->

## Task / Yêu cầu liên quan
<!-- Ví dụ: Task #7 trên Google Sheet | FR-01, NFR-04 | U003 -->
- Task: #
- Yêu cầu: 

## Loại thay đổi
- [ ] `feat` (Tính năng mới)
- [ ] `fix` (Sửa lỗi)
- [ ] `test` (Bổ sung / sửa test)
- [ ] `refactor` (Tái cấu trúc code, không đổi hành vi)
- [ ] `docs` (Tài liệu)
- [ ] `chore` (Cấu hình, CI, build, dependencies)

## Phạm vi ảnh hưởng
- [ ] Backend (`backend/`)
- [ ] Frontend (`frontend/`)
- [ ] Infra / Docker (`docker-compose.yml`, `.github/`)
- [ ] Docs (`docs/`, `README.md`)

## Cách kiểm thử & Bằng chứng
<!-- Ghi rõ lệnh test đã chạy hoặc đính kèm ảnh chụp UI nếu có -->
- Đã chạy `.\scripts\run-tests.ps1`: 

## Checklist bắt buộc trước khi Merge
- [ ] Tên nhánh đúng quy ước trong `docs/git-workflow.md` (`feature/...`, `fix/...`, `test/...`, `docs/...`, `chore/...`)
- [ ] Tiêu đề PR và commit tuân thủ Conventional Commits (VD: `feat(auth): implement jwt login`)
- [ ] Đã chạy `.\scripts\run-tests.ps1` (Backend + Frontend tests & build) và pass 100%
- [ ] Không commit file `.env`, mật khẩu, JWT secret hay dữ liệu nhạy cảm
- [ ] Chỉ chỉnh sửa trong thư mục module được phân công (hoặc đã báo nhóm trước)
- [ ] Đã cập nhật trạng thái task trên Google Sheet phân công (`Đang review`)

