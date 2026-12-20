# tests/load — 2026-12-21 05:25

- Máy: Linux 6.14.0-27-generic, Python 3.12.4
- go-judge: http://localhost:5050 (container `codearena-go-judge`), backend jar chạy cổng 18081 trên database tạm
- Tổng: **9/9** kiểm tra đạt

## Nộp bài đồng thời: p95 < 2s

    Bài: sum-two-numbers (4 test), ngôn ngữ: PYTHON3, CPP17
     10 concurrent | accept p50 0.030s p95 0.037s max 0.037s | verdict p50 0.224s p95 0.457s max 0.457s | all judged in 0.6s
     25 concurrent | accept p50 0.036s p95 0.050s max 0.052s | verdict p50 0.513s p95 0.827s max 0.876s | all judged in 0.9s
     50 concurrent | accept p50 0.060s p95 0.081s max 0.083s | verdict p50 0.913s p95 1.604s max 1.646s | all judged in 1.8s

| Kết quả | Kiểm tra | Chi tiết |
| :---: | :--- | :--- |
| PASS | 10 concurrent: every submission accepted and judged | 10/10 ACCEPTED |
| PASS | 10 concurrent: p95 accept (POST -> 202) < 2s | p95 = 0.037s |
| PASS | 10 concurrent: p95 verdict (submitted -> judged) < 2s | p95 = 0.457s |
| PASS | 25 concurrent: every submission accepted and judged | 25/25 ACCEPTED |
| PASS | 25 concurrent: p95 accept (POST -> 202) < 2s | p95 = 0.050s |
| PASS | 25 concurrent: p95 verdict (submitted -> judged) < 2s | p95 = 0.827s |
| PASS | 50 concurrent: every submission accepted and judged | 50/50 ACCEPTED |
| PASS | 50 concurrent: p95 accept (POST -> 202) < 2s | p95 = 0.081s |
| PASS | 50 concurrent: p95 verdict (submitted -> judged) < 2s | p95 = 1.604s |
