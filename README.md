# CodeArena – Competitive Online Judge Platform

Đồ án môn **Nhập môn Công nghệ Phần mềm (NMCNPM_3 — Nhóm 10)**.
Nền tảng luyện tập thuật toán, tổ chức Contest và **thi đấu đối kháng 1vs1 thời gian thực** (Solo Ranked ELO, Turn-based, Private Room) tích hợp trình soạn thảo Monaco Editor và sandbox chấm bài **`go-judge`**.

---

## 1. Tech Stack

- **Frontend:** React 19 + TypeScript + Vite (Monaco Editor)
- **Backend:** Java 17+ / Spring Boot 3.5 (Modular Monolith: `auth`, `user`, `problem`, `submission`, `match`, `contest`)
- **Database:** PostgreSQL 15 + Flyway Migration
- **Code Execution Sandbox:** `go-judge` (`criyle/go-judge` — 1 container Docker nhẹ, hỗ trợ native cgroup v2)
- **CI/CD & Testing:** JUnit 5, MockMvc, JaCoCo, Vitest, React Testing Library, GitHub Actions

---

## 2. Kiến trúc hệ thống

### Kiến trúc hiện tại (Current System Architecture)

Hệ thống đồ án vận hành theo mô hình **Modular Monolith (Spring Boot 3.5)** kết hợp hàng đợi chấm bài nội bộ, **PostgreSQL 15** và sandbox **`go-judge`** chạy cô lập bằng `cgroup v2`:

![CodeArena Current System Architecture](docs/architecture/current-system-architecture.png)

*(File vector: [current-system-architecture.svg](docs/architecture/current-system-architecture.svg))*

- **Năng lực xử lý thực tế theo cấu hình hiện tại:**
  - **API & WebSocket (`Spring Boot Monolith` — 1 instance):** Chạy trên cấu hình VPS khuyến nghị (`4 vCPU / 8 GB RAM` theo [PA01](docs/reports/PA01-Project-Proposal.md)), đáp ứng mục tiêu đồ án **`~100 concurrent users`** (`p95 < 2.0s` cho các luồng đọc/matchmaking/STOMP).
  - **Submission Judge Pipeline (điểm nghẽn chính):** `JudgeDispatcher` giới hạn **`Executors.newFixedThreadPool(2)`** (`app.judge.workers: 2`), container `go-judge` giới hạn **`mem_limit: 1g`**, **`-parallelism=2`**, cùng khóa **`Semaphore(1, true)`** ở bước biên dịch (`512 MB/lượt`, timeout HTTP `15s`). Do đó tại một thời điểm hệ thống chấm **tối đa 2 bài song song** (và **1 lượt biên dịch C++/Java**), đạt thông lượng ước tính **`~0.7 – 2 submissions/giây` (~40 – 120 bài/phút)** — phù hợp quy mô **`~20 – 50` thí sinh nộp bài đồng thời**, chưa scale ngang được do hàng đợi nằm trong JVM và `fileId` biên dịch gắn với 1 container `go-judge`.

### Đề xuất kiến trúc tương lai (Proposed Future Architecture)

Hướng mở rộng theo chiều ngang cho bài toán chịu tải lớn: tách **Spring Boot API** thành các replica stateless, bổ sung **Redis** (cache, rate-limit, Pub/Sub), **RabbitMQ** (backpressure với bounded `prefetch`, Manual ACK, DLQ) và cụm **Worker + `go-judge` sidecar 1-1**:

![CodeArena Proposed Future Architecture](docs/architecture/proposed-future-architecture.png)

*(File vector: [proposed-future-architecture.svg](docs/architecture/proposed-future-architecture.svg))*

- **Năng lực chịu tải dự kiến khi tối ưu & scale ngang *(ước tính lý thuyết theo thiết kế, chưa benchmark đa node)*:**
  - **API & Realtime (`N` Stateless Replicas + Redis):** Cache `TestCases`, Leaderboard `ZSET`, Sliding Window Rate-Limit (`429`) và STOMP Pub/Sub trên Redis giúp giảm tải đọc lặp vào PostgreSQL, cho phép mở rộng tuyến tính theo `N` API replicas để phục vụ **`~500 – 1,000+ concurrent users`** duyệt đề, đấu 1v1 và xem BXH realtime.
  - **Submission Judge Cluster (`M` Sidecar Pairs `Worker + go-judge` 1-1 + RabbitMQ):** RabbitMQ giữ backpressure bằng `Prefetch = K`, Manual ACK + Retry/DLQ; mỗi cặp sidecar Worker/`go-judge` giữ `fileId` cục bộ nên mở rộng tuyến tính theo số node **`M`**: với mỗi node `2–4 vCPU / 2 GB RAM` (`parallelism = 2–4`, ~1.5–2s/bài) đạt **`~1.5 – 2.5 submissions/giây/node`**; khi scale **`M = 4 – 8` nodes**, toàn cụm đạt **`~6 – 20 submissions/giây` (~360 – 1,200 bài/phút)**, đáp ứng **`~300 – 500+` thí sinh contest nộp bài đồng thời** mà không nghẽn API hay OOM sandbox.

| Hạng mục | Hiện tại (Course MVP) | Đề xuất tối ưu (Proposed Scale) |
| :--- | :--- | :--- |
| **API & WebSocket** | 1 Spring Boot Monolith (`~100 CCU` NFR) | `N` Stateless Replicas + Redis Pub/Sub (`~500–1,000+ CCU`) |
| **Hàng đợi chấm bài** | In-memory `ThreadPool(2)` + `Semaphore(1)` | RabbitMQ (`Prefetch=K`, Manual ACK, Retry + DLQ) |
| **Sandbox chấm bài** | 1 `go-judge` (`1 GB RAM`, `parallelism=2`) | `M` cặp Sidecar 1-1 (`Worker + go-judge`, `local fileId`) |
| **Thông lượng chấm (ước tính)** | `~0.7 – 2 sub/s` (`~20–50` thí sinh nộp đồng thời) | `~6 – 20 sub/s` với `M = 4–8` nodes (`~300–500+` thí sinh đồng thời) |
| **Bảo vệ DB & Traffic đột biến** | Ghi trực tiếp từng verdict vào PostgreSQL | Redis Cache + Rate-Limit `429` + `JDBC Batch` & Idempotent Guard |

---

## 3. Cấu trúc thư mục

```text
code-arena/
├── .github/
│   ├── PULL_REQUEST_TEMPLATE.md   # Mẫu PR bắt buộc khi tạo Pull Request
│   └── workflows/
│       ├── ci.yml                 # Automated CI: Backend (Maven/JaCoCo) + Frontend (Vitest/Build)
│       └── pr-check.yml           # Kiểm tra tên nhánh, Conventional Commits, checklist & secrets
├── backend/                       # Spring Boot 3 Modular Monolith + Maven Wrapper
│   └── src/main/java/com/codearena/
│       ├── common/                # HealthController, SecurityConfig, CORS, GlobalExceptionHandler
│       └── modules/               # 6 module: auth, user, problem, submission, match, contest
├── frontend/                      # React + TypeScript + Vite SPA + Vitest
│   └── src/
│       ├── core/                  # env, API client
│       ├── shared/                # Dark Mode theme & shared UI
│       └── features/              # auth, profile, practice, arena, private-room, contest, leaderboard, turn-based, admin
├── docs/
│   ├── architecture/              # Sơ đồ kiến trúc hệ thống (hiện tại & đề xuất mở rộng)
│   ├── reports/                   # Tài liệu phân tích & đề xuất (PA01, PA02)
│   ├── git-workflow.md            # Quy ước nhánh, commit & PR cho cả nhóm (BẮT BUỘC ĐỌC)
│   └── api-contract.md            # Đặc tả REST API & WebSocket STOMP
├── infra/                         # Cấu hình hạ tầng, go-judge, Nginx & Docker VPS
├── scripts/
│   └── run-tests.ps1              # Script chạy toàn bộ automated tests (BE + FE)
├── docker-compose.yml             # PostgreSQL 15 + go-judge Sandbox
└── .env.example                   # Mẫu biến môi trường (copy thành .env, không commit .env)
```

---

## 4. Phân công thành viên (Nhóm 10)

| Thành viên | MSSV | Vai trò & Phạm vi chính |
| :--- | :--- | :--- |
| **Trương Lê Vũ Hoàng** | `24120056` | **Nhóm trưởng**, Git/CI, PostgreSQL ERD, Module `auth`, `user`, `problem`, `leaderboard` (BE), Admin/Setter UI & Deploy VPS |
| **Nguyễn Ngọc Quang** | `24120127` | **Frontend Lead & QA**, React SPA Shell, Practice + Monaco Editor, 1vs1 & Private Room UI, E2E Test |
| **Nguyễn Gia Hưng** | `24120185` | **Sandbox & Contest**, Docker `go-judge`, `submission` pipeline, `contest` (BE+FE), `leaderboard` (FE), Integration & Load Test |
| **Trần Nam Việt** | `24120155` | **Competition Engine**, API Contract, Matchmaking ELO, Adaptive Selection, `match` (1vs1, Private Room, Turn-based BE+FE), Unit Test |

---

## 5. Hướng dẫn khởi chạy cục bộ

### Bước 1: Tạo file biến môi trường
```powershell
Copy-Item .env.example .env
```

### Bước 2: Khởi động PostgreSQL và `go-judge` bằng Docker
```powershell
docker compose up -d --build
```
Lần đầu sẽ build image sandbox (`g++`, OpenJDK 17, Python 3). Kiểm tra sandbox (cần Python 3, chạy trên Linux/WSL2):
```bash
python3 infra/go-judge/tests/smoke_test.py
```
Chi tiết: [infra/go-judge/TASK.md](infra/go-judge/TASK.md).

### Bước 3: Chạy Backend (Spring Boot)
```powershell
cd backend
.\mvnw.cmd spring-boot:run
# Kiểm tra: http://localhost:8080/api/health
```

### Bước 4: Chạy Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
# Truy cập: http://localhost:5173
```

---

## 6. Chạy Automated Tests

Chạy toàn bộ kiểm thử Backend (JUnit 5 + JaCoCo coverage) và Frontend (TypeScript typecheck + Vitest + Vite build) bằng một lệnh tại thư mục gốc:

```powershell
.\scripts\run-tests.ps1
```

Báo cáo độ phủ code Backend (JaCoCo) được xuất tại `backend/target/site/jacoco/index.html`.

---

## 7. Quy trình làm việc Git

Mọi thành viên **phải đọc** [docs/git-workflow.md](docs/git-workflow.md) trước khi tạo nhánh và mở Pull Request.

