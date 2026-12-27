# CodeArena — Báo cáo rủi ro & điểm thiếu ở Backend cho luồng Arena / 1vs1 / Private Room

> **Phạm vi đối chiếu:** Nhánh `main` commit `1e6e4ae` (đã gồm PR #29 & PR #30), `docs/api-contract.md` (mục `1.7`, `1.9`, `7.1`–`7.4`, `9.1`–`9.5`), và toàn bộ mã nguồn `backend/src/main/` + `frontend/src/`.  
> **Mục đích tài liệu:**
> 1. Làm cơ sở gửi báo cáo / trao đổi kỹ thuật cho thành viên phụ trách Backend (Competition Engine & hạ tầng WebSocket).
> 2. Làm checklist đối soát lại các điểm tích hợp ở Frontend (`feature/fe-arena-1v1-room`) ngay sau khi Backend hoàn tất cập nhật.  
> **Đánh giá nhanh tính khả thi:** Frontend **có thể triển khai ngay lập tức cả 3 task** (`Arena Cockpit & Match Found 15s`, `1vs1 Realtime Match & ELO Modal`, `Private Room Lobby`) qua bộ REST API sẵn có kết hợp cơ chế **STOMP adapter + fallback REST polling**, rủi ro phải viết lại UI về sau rất thấp.

---

## Phần I — Báo cáo rủi ro & các hạng mục còn thiếu ở Backend

### 1. [P0 — Blocker Realtime] Thiếu cấu hình STOMP Broker & JWT `ChannelInterceptor`

- **Hiện trạng hạ tầng:**
  - `backend/pom.xml:48` đã khai báo `spring-boot-starter-websocket`.
  - `backend/src/main/java/com/codearena/common/config/SecurityConfig.java:59` đã mở `permitAll()` cho handshake `/ws/**`.
  - **Tuy nhiên**, chưa tồn tại class cấu hình `@EnableWebSocketMessageBroker` (registry endpoint `/ws`, simple broker `/topic`, `/queue`, user destination prefix `/user`) và chưa có `ChannelInterceptor` để xác thực JWT ở khung `CONNECT` cũng như phân quyền `SUBSCRIBE` theo `docs/api-contract.md §1.7`.
- **Ảnh hưởng trực tiếp:** Cả 5 publisher đang hoạt động ở chế độ no-op (`log.debug(...)`) khi thiếu bean `SimpMessagingTemplate`:
  - `backend/src/main/java/com/codearena/modules/match/queue/MatchmakingNotificationListener.java:25,80` (`/user/queue/matchmaking` — `MATCH_FOUND`, `QUEUE_EXPIRED`)
  - `backend/src/main/java/com/codearena/modules/match/engine/MatchTopicPublisher.java:24,51` (`/topic/match/{matchId}` — `PLAYER_READY`, `MATCH_STARTED`, `OPPONENT_SUBMITTED`, `OPPONENT_DISCONNECTED`, `TAB_LEAVE_WARNING`, `TURN_CHANGED`, `MATCH_FINISHED`, `MATCH_CANCELLED`)
  - `backend/src/main/java/com/codearena/modules/match/room/RoomTopicPublisher.java:23,50` (`/topic/room/{roomCode}` — `PLAYER_JOINED`, `PLAYER_LEFT`, `PLAYER_KICKED`, `ROOM_READY_UPDATED`, `RANKED_CONSENT_UPDATED`, `ROOM_MATCH_STARTED`, `ROOM_EXPIRED`)
  - `backend/src/main/java/com/codearena/modules/contest/leaderboard/ContestTopicPublisher.java:57` (`/topic/contest/{contestId}` — `CONTEST_LEADERBOARD_UPDATED`)
  - `backend/src/main/java/com/codearena/modules/contest/service/ContestStatusPublisher.java:44` (`/topic/contest/{contestId}` — `CONTEST_STATUS_CHANGED`)
- **Thiếu publisher `/topic/submission/{submissionId}` (§9.1):** Chưa có publisher đẩy `SUBMISSION_RUNNING` / `SUBMISSION_COMPLETED` / `SUBMISSION_SYSTEM_ERROR` từ `backend/src/main/java/com/codearena/modules/submission/service/JudgeWorker.java`.
- **Workaround tạm ở Frontend:** Xây `frontend/src/core/realtime/stompClient.ts` gửi chuẩn JWT trong `connectHeaders` và tự động fallback sang REST polling khi không kết nối được STOMP broker.

---

### 2. [P1 — Thiếu / Lệch hợp đồng API] Ảnh hưởng trực tiếp đến 3 Task Frontend

#### 2.1. Task 1 — Sảnh Arena Cockpit & Match Found Modal (Ready Check 15s)

| Điểm thiếu / lệch | Bằng chứng mã nguồn | Ảnh hưởng & Workaround tạm ở FE |
| :--- | :--- | :--- |
| **Không có API "Từ chối" (Decline) Ready Check 15s** | `MatchController.java:51` chỉ có `POST /api/matches/{id}/ready`; cửa sổ `READY_CHECK_WINDOW = 15s` tại `MatchmakingEngine.java:52`. Quét `decline` / `reject` trong `modules/match/` trả 0 kết quả. | Người chơi không muốn vào trận chỉ có thể đợi hết 15s để scheduler tự hủy (`READY_TIMEOUT`). FE giữ **1 nút `Sẵn sàng!`** duy nhất + ghi chú trung thực timeout 15s (không dựng nút Từ chối giả). |
| **`POST /api/matches/queue/join` không nhận body chọn chế độ** | `MatchmakingQueueController.java:28` không có `@RequestBody`, luôn ghép chế độ `SOLO_RANKED`. | Thẻ `Solo Ranked 1vs1` gọi thẳng `POST /api/matches/queue/join` không body. Nếu sau này có nhiều chế độ queue, BE cần mở thêm DTO chọn mode. |
| **`QueueStatusResponse` lúc `MATCHED` thiếu `opponent`** | `QueueStatusResponse.java:40-43` chỉ trả `(matchId, matchStatus, readyDeadlineAt)` — khác với `MatchFoundPayload` ở §9.5 có kèm `opponent { id, displayName, eloRating }`. | Khi polling thấy `status === 'MATCHED'`, FE phải gọi thêm `GET /api/matches/{id}` để lấy tên/ELO đối thủ hiển thị trong Match Found Modal. |

#### 2.2. Task 2 — Phòng đấu 1vs1 Realtime & Màn hình kết quả ELO

| Điểm thiếu / lệch | Bằng chứng mã nguồn | Ảnh hưởng & Workaround tạm ở FE |
| :--- | :--- | :--- |
| **`MatchDetailResponse` không trả `serverTime`** | `MatchDetailResponse.java:14-31` chỉ có `readyDeadlineAt`, `startedAt`, `endedAt`, `createdAt`, `durationSeconds`. | FE lấy `serverTime` từ `POST /api/matches/{id}/heartbeat` (chu kỳ 10s), `POST /api/matches/{id}/tab-leave`, hoặc `GET /api/matches/active` để hiệu chỉnh `useServerClock`. |
| **`MatchDetailResponse` không trả `eloAfter` / `eloDelta`** | `MatchDetailResponse.java:14-31` chỉ có `eloApplied` (boolean), còn `MatchPlayerView` chỉ có `eloRating` (hiện tại) và `eloBefore` (snapshot). | Khi thiếu STOMP `MATCH_FINISHED.eloChanges`, FE phải gọi fallback `GET /api/users/me/elo-history` (`EloHistoryController.java:26`) và lọc theo `matchId` (hoặc suy tạm từ `eloRating - eloBefore` nếu chưa đồng bộ kịp, nhưng ưu tiên `elo-history`). |
| **Không có `opponentSubmissionCount` qua REST & giới hạn bảo mật Q-NFR-04** | `MatchTopicPayloads.java:14-15,59` ghi rõ không bao giờ gửi source code hoặc verdict đối thủ; event `OPPONENT_SUBMITTED` chỉ có `(matchId, opponentId, submissionCount)` và chưa được mirror ra REST `MatchDetailResponse`. | FE **không** hiển thị thanh `%` test case giả của đối thủ. Thay bằng **Opponent Activity Strip** (tên, ELO, trạng thái Online/Rời tab/Mất kết nối, và bộ đếm `N lần nộp` cập nhật từ STOMP khi có). |
| **Cần xác nhận `reason` kết thúc trận khi F5** | `MatchFinishReason.java` chỉ được phát trong STOMP `MATCH_FINISHED`, không lưu thành cột trong bảng `matches` (`MatchDetailResponse` không có `reason`). | Sau khi F5 vào trận đã kết thúc, Modal chỉ hiển thị chắc chắn kết quả `outcome` (`WIN`/`LOSS`/`DRAW`/`CANCELLED`) và không suy đoán sai lý do (`disconnect`/`tab-leave`/`accepted`). |

#### 2.3. Task 3 — Giao diện Phòng riêng (Private Room Lobby)

| Điểm thiếu / lệch | Bằng chứng mã nguồn | Ảnh hưởng & Workaround tạm ở FE |
| :--- | :--- | :--- |
| **Chưa có endpoint / logic `Rematch`** | `PrivateRoomController.java:44-94` có đủ 8 endpoint (`create`, `join`, `get`, `leave`, `kick`, `ready`, `ranked-consent`, `start`), không có `rematch`. Tìm `rematch` toàn repo trả 0 kết quả. | Khi trận Private Room kết thúc (`FINISHED`), nút **Đấu lại (Rematch)** tạm gọi `POST /api/rooms` tạo phòng mới kế thừa cấu hình cũ (`mode`, `durationMinutes`, `isRanked`) + sao chép mã 6 ký tự ngay. |
| **`RoomResponse` chỉ trả `hostId` / `guestId`** | `RoomResponse.java:14-29` thiếu `displayName`, `eloRating`, `rankTitle`, `avatarUrl` của Host & Guest. | FE phải gọi bổ sung `GET /api/users/{id}/profile` (kèm cache theo `userId` trong phiên) để hiển thị đầy đủ thông tin trên 2 slot Host/Guest. |
| **Cần phân biệt rõ lỗi `429 Retry-After` từ `RoomCodeGuessLimiter` & thiếu expose CORS** | `RoomCodeGuessLimiter.java:39` giới hạn 5 miss/phút/user, 20 miss/phút/IP → `MatchExceptionHandler.java:43-52` trả HTTP `429` kèm header `Retry-After`. Tuy nhiên `backend/src/main/java/com/codearena/common/config/CorsConfig.java:23-28` chưa cấu hình `config.setExposedHeaders(List.of("Retry-After"))`. | Trong request cross-origin (`localhost:5173` → `localhost:8080`), trình duyệt ẩn header `Retry-After` khỏi Axios nếu BE chưa expose qua `Access-Control-Expose-Headers`. FE đã sẵn sàng đọc `ApiClientError.retryAfterSeconds`, cần BE bổ sung `setExposedHeaders` để hiện đúng số giây chờ thực tế. |

---

### 3. [P2 — Rủi ro bảo mật & vận hành trên `main`]

1. **State in-memory (phù hợp 1 instance MVP, đã ghi nhận ở `docs/api-contract.md §1.9`):**
   - `backend/src/main/java/com/codearena/modules/auth/TokenBlacklistService.java:15` — mất danh sách JWT đã logout khi restart BE.
   - `backend/src/main/java/com/codearena/modules/match/room/RoomCodeGuessLimiter.java:39` — reset bộ đếm dò mã phòng khi restart BE.
   - `backend/src/main/java/com/codearena/modules/match/engine/MatchPresenceTracker.java` — mất mốc `lastHeartbeatAt` / `tabLeftAt` khi restart BE.
   - *Khuyến nghị:* Chuyển sang Redis nếu triển khai nhiều instance backend.
2. **Secret dev mặc định & cấu hình Production:**
   - `backend/src/main/resources/application.yml:14,25,31` chứa giá trị mặc định dev (`change_me_local_dev`, `http://localhost:5173`, `change_me_to_a_long_random_256bit_secret_key_for_dev_only`).
   - `backend/src/main/resources/application-prod.yml` hiện mới chỉ override `spring.flyway.locations`.
   - *Khuyến nghị:* Trước khi deploy production, bắt buộc truyền biến môi trường `JWT_SECRET`, `POSTGRES_PASSWORD`, `CORS_ALLOWED_ORIGINS` (và cân nhắc bỏ default secret ở profile `prod`).
3. **Cờ mock mặc định trên Frontend (`main` hiện tại):**
   - `frontend/src/features/turn-based/turnBasedApi.ts:21` (`VITE_TURN_BASED_MOCK !== 'false'`) và `frontend/src/features/contest/contestApi.ts` mặc định bật mock nếu không đặt env.
   - *Khuyến nghị:* Khi kiểm thử E2E với Backend thật, nhớ đặt `VITE_TURN_BASED_MOCK=false`, `VITE_CONTEST_MOCK=false` (riêng 3 task mới trên nhánh `feature/fe-arena-1v1-room` sẽ **mặc định gọi Backend thật**).
4. **Môi trường kiểm thử cục bộ chưa có JDK/Maven/Docker images:**
   - Máy phát triển FE hiện có Docker `29.10.2` nhưng không có `java`/`mvn` và chưa cache image `postgres:15-alpine`, `codearena/go-judge:1.14.2`, hay JDK/Maven. Cần bổ sung hoặc kiểm thử E2E trên máy có full stack.

---

## Phần II — Checklist kiểm tra & gỡ workaround Frontend sau khi Backend hoàn tất

> Khi nhóm Backend báo đã xong STOMP hoặc bổ sung API, mở lại bảng này và kiểm tra từng dòng một từ trên xuống dưới.

### 1. Khi Backend bật STOMP Broker (`@EnableWebSocketMessageBroker` + JWT `ChannelInterceptor`)

- [ ] **`frontend/src/core/realtime/stompClient.ts`:**
  - Xác nhận endpoint native WebSocket (`ws://localhost:8080/ws` hoặc `VITE_WS_URL`) bắt tay thành công không cần SockJS (hoặc bổ sung SockJS nếu BE cấu hình `.withSockJS()`).
  - Xác nhận BE chấp nhận header `Authorization: Bearer <jwt>` trong khung `CONNECT`.
  - Xác nhận xử lý khung STOMP `ERROR` khi hết hạn JWT hoặc subscribe sai quyền (không tạo reconnect loop vô hạn).
  - Xác nhận khi STOMP `connected`, adapter tự ngưng/giãn REST polling; khi mất kết nối tạm thời tự bật lại polling và gọi `onResync()` ngay khi reconnect (`api-contract.md §4.7`).
- [ ] **Task 1 (`frontend/src/features/arena/matchmakingApi.ts`, `useMatchmaking.ts`):**
  - Subscribe `/user/queue/matchmaking` nhận trực tiếp `MATCH_FOUND` (có sẵn `opponent`, `readyDeadlineAt`) và `QUEUE_EXPIRED` mà không cần poll `GET /api/matches/queue/status` mỗi 1.5s hoặc gọi thêm `GET /api/matches/{id}` ngay lúc hiện modal.
- [ ] **Task 2 (`frontend/src/features/arena/matchRealtimeApi.ts`, `useRealtimeMatch.ts`, `MatchOpponentStrip.tsx`, `MatchResultModal.tsx`):**
  - Subscribe `/topic/match/{matchId}` nhận đủ `PLAYER_READY`, `MATCH_STARTED`, `OPPONENT_SUBMITTED` (cập nhật ngay `submissionCount` cho đối thủ — bỏ qua nếu `opponentId === me.id`), `OPPONENT_DISCONNECTED`, `TAB_LEAVE_WARNING`, `MATCH_FINISHED` (dùng trực tiếp `eloChanges` & `reason`), `MATCH_CANCELLED`.
  - Giữ lại fallback `GET /api/users/me/elo-history` cho trường hợp người chơi F5 vào lại trận đã kết thúc.
- [ ] **Submission realtime (`frontend/src/features/practice/submissionRealtime.ts`):**
  - Xác nhận nhận `SUBMISSION_RUNNING`, `SUBMISSION_COMPLETED`, `SUBMISSION_SYSTEM_ERROR` từ `/topic/submission/{submissionId}` thay vì poll `2s` liên tục.
- [ ] **Task 3 (`frontend/src/features/private-room/privateRoomApi.ts`, `PrivateRoomLobbyPage.tsx`):**
  - Subscribe `/topic/room/{roomCode}` nhận tức thời `PLAYER_JOINED`, `PLAYER_LEFT`, `PLAYER_KICKED`, `ROOM_READY_UPDATED`, `RANKED_CONSENT_UPDATED`, `ROOM_MATCH_STARTED` (tự điều hướng cả Host & Guest vào trận), `ROOM_EXPIRED`.

### 2. Nếu Backend bổ sung thêm endpoint / trường REST mới

- [ ] **Thêm `POST /api/matches/{id}/decline`:** Bổ sung hàm trong `matchmakingApi.ts` và thêm nút `Từ chối` phụ (không phải Primary CTA) trong `MatchFoundDialog.tsx`.
- [ ] **Thêm `POST /api/rooms/{code}/rematch`:** Cập nhật `privateRoomApi.ts` và thay workaround `createPrivateRoom(...)` trong `PrivateRoomLobbyPage.tsx` / `MatchResultModal.tsx` bằng lời mời Rematch trực tiếp.
- [ ] **Thêm `host` / `guest` profile (`displayName`, `eloRating`) vào `RoomResponse`:** Bỏ gọi bổ sung `GET /api/users/{id}/profile` trong `privateRoomApi.ts`.
- [ ] **Thêm `serverTime` / `eloChanges` / `opponentSubmissionCount` vào `MatchDetailResponse`:** Đồng bộ lại `frontend/src/core/types/api.ts` và giảm các lệnh gọi phụ trong `useRealtimeMatch.ts`.
- [ ] **Expose header `Retry-After` trong `CorsConfig.java`:** Xác nhận khi nhận HTTP `429` cross-origin, `ApiClientError.retryAfterSeconds` đọc được đúng số giây đếm ngược trên UI `PrivateRoomHubPage.tsx`.

### 3. Kịch bản E2E tối thiểu cần chạy sau khi Backend hoàn tất

Biến môi trường Frontend (`.env`):
```env
VITE_API_BASE_URL=http://localhost:8080/api
VITE_WS_URL=http://localhost:8080/ws
VITE_TURN_BASED_MOCK=false
VITE_CONTEST_MOCK=false
VITE_MATCH_MOCK=false
VITE_ROOM_MOCK=false
```

Dùng 2 trình duyệt/profile độc lập (`coder_a` và `coder_b`):
1. **Queue → Match Found 15s:** Cả hai vào Dashboard → bấm `Tìm trận 1vs1` → xác nhận `MATCH_FOUND` hiện đúng tên/ELO đối thủ → 1 người bấm `Sẵn sàng`, người kia không bấm → sau 15s xác nhận `READY_TIMEOUT` và cả hai vào lại hàng chờ được.
2. **1vs1 Realtime → ELO:** Cả hai Ready → vào `/matches/:id` cùng giờ server (lệch `< 1s`) → `coder_b` ẩn tab > 5s xác nhận `coder_a` thấy cảnh báo `TAB_LEAVE_WARNING` → `coder_a` nộp bài `AC` → xác nhận `MatchResultModal` hiển thị đúng Victory/Defeat, `eloBefore → eloAfter (±delta)`, và F5 vẫn đúng ELO trên header.
3. **Private Room → Kick / Ranked / Start / Rematch:** `coder_a` tạo phòng → `coder_b` nhập mã 6 ký tự (thử nhập sai 6 lần xác nhận `429`) → Host Kick Guest (xác nhận Guest không join lại được `403`) → tạo phòng mới, cả hai bật Ranked consent (xác nhận reset Ready khi đổi trạng thái) → Ready → Start → chuyển đúng route `/matches/:id` (`SOLO`) hoặc `/matches/:id/turn-based` (`TURN_BASED`).
