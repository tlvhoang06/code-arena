# CodeArena — API & WebSocket Contract (Starter)

> **Người phụ trách hoàn thiện (Task #4):** Trần Nam Việt (phối hợp chốt cùng Hoàng, Quang, Hưng trước khi code Giai đoạn 1).

## 1. Quy ước chung
- **Base REST URL:** `http://localhost:8080/api`
- **WebSocket (STOMP) Endpoint:** `ws://localhost:8080/ws`
- **Authentication Header:** `Authorization: Bearer <jwt_token>`
- **Định dạng dữ liệu:** JSON (`Content-Type: application/json`), thời gian chuẩn ISO-8601 UTC.

### Định dạng lỗi chuẩn (`ApiErrorResponse`)
```json
{
  "timestamp": "2026-11-27T09:30:00Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Mô tả lỗi chi tiết",
  "path": "/api/..."
}
```

---

## 2. Health Check (Đã cài đặt sẵn)
- `GET /api/health` *(Public)*
  - Response `200 OK`:
    ```json
    {
      "status": "UP",
      "service": "codearena-backend",
      "sandbox": "go-judge",
      "version": "0.1.0"
    }
    ```

---

## 3. Danh sách Endpoint theo 6 Module (Cần chi tiết hóa ở Task #4)
1. **Auth (`/api/auth`)** — Hoàng:
   - `POST /api/auth/register`
   - `POST /api/auth/login`
   - `POST /api/auth/logout`
2. **User (`/api/users`)** — Hoàng:
   - `GET /api/users/me`, `PATCH /api/users/me`
   - `GET /api/users/{id}/profile`
   - `PATCH /api/admin/users/{id}/status` *(Admin RBAC)*
3. **Problem (`/api/problems`)** — Hoàng:
   - `GET /api/problems`, `GET /api/problems/{id}`
   - `POST /api/problems`, `PUT /api/problems/{id}`, `POST /api/problems/{id}/testcases` *(Setter/Admin)*
   - `PATCH /api/admin/problems/{id}/status` *(Published / Hidden)*
4. **Submission & `go-judge` (`/api/submissions`)** — Hưng:
   - `POST /api/submissions` *(trả ngay `202 Accepted` kèm `submissionId`, trạng thái `Queued`)*
   - `GET /api/submissions/{id}`, `GET /api/submissions/me`
5. **Match, ELO, Private Room & Turn-based (`/api/matches`, `/api/rooms`)** — Việt:
   - `POST /api/matches/queue/join`, `DELETE /api/matches/queue/leave`
   - `POST /api/matches/{id}/ready`, `GET /api/matches/{id}`
   - `POST /api/rooms`, `POST /api/rooms/join`, `POST /api/rooms/{code}/kick`, `POST /api/rooms/{code}/start`
6. **Contest & Leaderboard (`/api/contests`, `/api/leaderboard`)** — Hưng:
   - `GET /api/contests`, `POST /api/contests`, `POST /api/contests/{id}/register`
   - `GET /api/leaderboard`, `GET /api/contests/{id}/leaderboard`

---

## 4. STOMP WebSocket Topics
- `/topic/submission/{submissionId}` — Cập nhật verdict realtime từ `go-judge`
- `/topic/match/{matchId}` — Trạng thái trận đấu (`Ready`, `In-Progress`, `Finished`), đồng hồ server, tiến độ đối thủ, chuyển lượt Turn-based
- `/topic/room/{roomCode}` — Cập nhật Lobby Private Room (`Host`/`Guest`, `Ready`, `Ranked` consensus)
- `/topic/contest/{contestId}` — Cập nhật bảng xếp hạng Contest realtime

