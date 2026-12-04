# Infrastructure & Deployment (`infra/`)

Thư mục lưu cấu hình hạ tầng, container sandbox và triển khai cho CodeArena:

- **Task #3 (Nguyễn Gia Hưng):** Cấu hình bổ sung cho `go-judge` (`criyle/go-judge`) và script kiểm tra sandbox, xem [go-judge/TASK.md](go-judge/TASK.md).
- **Task #35 (Trương Lê Vũ Hoàng & Nguyễn Gia Hưng):** `Dockerfile` cho Backend/Frontend, cấu hình Nginx Reverse Proxy + SSL và script sao lưu PostgreSQL trên Cloud VPS.

File `docker-compose.yml` ở thư mục gốc dùng để khởi động đồng bộ PostgreSQL 15 và `go-judge` ở môi trường phát triển cục bộ.
