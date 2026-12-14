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

## 2. Cấu trúc thư mục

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

## 3. Phân công thành viên (Nhóm 10)

| Thành viên | MSSV | Vai trò & Phạm vi chính |
| :--- | :--- | :--- |
| **Trương Lê Vũ Hoàng** | `24120056` | **Nhóm trưởng**, Git/CI, PostgreSQL ERD, Module `auth`, `user`, `problem`, `leaderboard` (BE), Admin/Setter UI & Deploy VPS |
| **Nguyễn Ngọc Quang** | `24120127` | **Frontend Lead & QA**, React SPA Shell, Practice + Monaco Editor, 1vs1 & Private Room UI, E2E Test |
| **Nguyễn Gia Hưng** | `24120185` | **Sandbox & Contest**, Docker `go-judge`, `submission` pipeline, `contest` (BE+FE), `leaderboard` (FE), Integration & Load Test |
| **Trần Nam Việt** | `24120155` | **Competition Engine**, API Contract, Matchmaking ELO, Adaptive Selection, `match` (1vs1, Private Room, Turn-based BE+FE), Unit Test |

---

## 4. Hướng dẫn khởi chạy cục bộ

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

## 5. Chạy Automated Tests

Chạy toàn bộ kiểm thử Backend (JUnit 5 + JaCoCo coverage) và Frontend (TypeScript typecheck + Vitest + Vite build) bằng một lệnh tại thư mục gốc:

```powershell
.\scripts\run-tests.ps1
```

Báo cáo độ phủ code Backend (JaCoCo) được xuất tại `backend/target/site/jacoco/index.html`.

---

## 6. Quy trình làm việc Git

Mọi thành viên **phải đọc** [docs/git-workflow.md](docs/git-workflow.md) trước khi tạo nhánh và mở Pull Request.

