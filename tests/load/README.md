# tests/load — tải, sandbox, TC-06, bảng điểm Contest

Kiểm thử end-to-end với **backend thật + PostgreSQL + go-judge thật** (không giả lập máy chấm). Code dùng Python thuần, chỉ thư viện chuẩn, giống `tests/integration/submission/`.

| Bộ (`--only`) | File | Kiểm tra |
| :--- | :--- | :--- |
| `sandbox` | `sandbox_test.py`, `cases/sandbox/` | Code người dùng không đọc hoặc ghi được file hệ thống, không ra mạng được |
| `contest` | `contest_scoreboard_test.py` | Bảng điểm Contest khớp với kết quả tự tính lại độc lập, trước và sau khi hết giờ |
| `load` | `load_submissions.py` | Nộp bài đồng thời: p95 dưới 2s |
| `tc06` | `tc06_judge_outage.py` | Tắt hoặc treo go-judge thì bài nhận `SYSTEM_ERROR`, server không sập |

## Chạy

```bash
docker compose up -d
```
```bash
python3 tests/load/run_all.py
```

`run_all.py` làm các bước sau:
1. Build backend.
2. Chạy backend ở cổng `18081` trên một **database tạm** (không đụng database dev).
3. Chạy lần lượt cả 4 bộ.
4. Xóa database tạm.
5. Ghi kết quả vào `results/<ngày>-<hệ điều hành>.md`.

Cả lần chạy mất khoảng 3 phút.

Tùy chọn:
- Chọn bộ: `--only load,sandbox`.
- Đổi mức đồng thời: `--levels 10,25,50,100`.
- Đổi ngôn ngữ của bộ tải: `--languages PYTHON3,CPP17`.

Tên bộ hoặc mức đồng thời không hợp lệ thì script báo lỗi và dừng ngay (exit 2).

Lần chạy riêng lẻ được ghi ra file riêng có tên bộ, ngôn ngữ và mức đồng thời (ví dụ `...-load-python3-75-100.md`). Nếu file đó đã có trong ngày, tên được thêm giờ chạy nên không ghi đè. Lần chạy đầy đủ mặc định thì ghi đè file cùng ngày.

Kiểm tra nhanh các hàm dùng chung (không cần Docker):

```bash
python3 -m unittest discover -s tests/load -p "test_*.py"
```

Mỗi bộ cũng chạy được trên backend đang chạy sẵn:

```bash
python3 tests/load/load_submissions.py --base-url http://localhost:8080 --levels 10,25,50
```

**Lưu ý TC-06:** bộ này **dừng (`docker stop`) và treo (`docker pause`) container `codearena-go-judge`**, rồi luôn bật lại kể cả khi một kiểm tra lỗi. Vì vậy nó luôn chạy cuối cùng. Đừng chạy khi người khác đang dùng chung go-judge đó.

Biến môi trường:
- `GO_JUDGE_URL` (mặc định `http://localhost:5050`);
- `GO_JUDGE_CONTAINER`, `POSTGRES_CONTAINER`;
- `LOAD_SERVER_PORT`.
