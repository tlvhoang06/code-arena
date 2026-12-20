# tests/load — 2026-12-21 05:25

- Máy: Linux 6.14.0-27-generic, Python 3.12.4
- go-judge: http://localhost:5050 (container `codearena-go-judge`), backend jar chạy cổng 18081 trên database tạm
- Tổng: **4/6** kiểm tra đạt

## Nộp bài đồng thời: p95 < 2s

    Bài: sum-two-numbers (4 test), ngôn ngữ: PYTHON3
     75 concurrent | accept p50 0.036s p95 0.060s max 0.061s | verdict p50 1.328s p95 2.300s max 2.375s | all judged in 2.5s
    100 concurrent | accept p50 0.099s p95 0.123s max 0.129s | verdict p50 1.512s p95 2.733s max 2.846s | all judged in 3.1s

| Kết quả | Kiểm tra | Chi tiết |
| :---: | :--- | :--- |
| PASS | 75 concurrent: every submission accepted and judged | 75/75 ACCEPTED |
| PASS | 75 concurrent: p95 accept (POST -> 202) < 2s | p95 = 0.060s |
| FAIL | 75 concurrent: p95 verdict (submitted -> judged) < 2s | p95 = 2.300s |
| PASS | 100 concurrent: every submission accepted and judged | 100/100 ACCEPTED |
| PASS | 100 concurrent: p95 accept (POST -> 202) < 2s | p95 = 0.123s |
| FAIL | 100 concurrent: p95 verdict (submitted -> judged) < 2s | p95 = 2.733s |
