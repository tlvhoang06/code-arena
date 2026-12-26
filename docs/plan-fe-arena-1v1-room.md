# Kế hoạch & Bộ nhớ nhánh Frontend: `feature/fe-arena-1v1-room`

> **Nhánh làm việc:** `feature/fe-arena-1v1-room` (tách từ `main` @ `1e6e4ae`)  
> **Phạm vi gộp chung (3 task FE, triển khai tuần tự từng tab):**
> 1. **Tab 1:** Sảnh Arena Cockpit & Match Found Modal (Ready Check 15s)
> 2. **Tab 2:** Phòng đấu 1vs1 Realtime & Màn hình kết quả ELO
> 3. **Tab 3:** Giao diện Phòng riêng (Private Room Lobby)  
> **Tài liệu đối soát BE đi kèm:** [backend-match-integration-gaps.md](./backend-match-integration-gaps.md)  
> **Phân vùng sở hữu (`docs/git-workflow.md`):** Chỉ sửa/tạo file trong `docs/`, `frontend/src/core/`, `frontend/src/shared/` (chỉ khi cần thiết & phải cập nhật `ui-catalog.json`), `frontend/src/features/arena/`, `frontend/src/features/private-room/`. **Không đụng** `backend/`, `frontend/src/features/turn-based/`, `frontend/src/features/contest/`, `frontend/src/features/admin/`, `frontend/package.json`.

---

## 1. Bảng theo dõi tiến độ (Living Status Table)

> Cập nhật bảng này sau mỗi Phase hoàn tất để giữ bối cảnh xuyên suốt nhiều phiên làm việc.

| Phase | Hạng mục | Trạng thái | File chính đã chạm | Kiểm thử / Visual QA | Ghi chú |
| :--- | :--- | :---: | :--- | :--- | :--- |
| **Phase 0** | Tạo nhánh + Tài liệu BE gaps + Living Plan | `[x]` Done | `docs/backend-match-integration-gaps.md`, `docs/plan-fe-arena-1v1-room.md` | `git status` sạch | Đã tách từ `main` @ `1e6e4ae` |
| **Phase 1** | Hạ tầng Realtime STOMP/Polling & Server Clock | `[x]` Done | `core/realtime/stompClient.ts`, `useServerClock.ts`, `index.ts`, `stompClient.test.ts` | PASS (`4/4` unit tests) | Chuẩn envelope §1.7/§9 + auto fallback REST polling |
| **Phase 2** | Tab 1 — Arena Cockpit & Match Found 15s | `[x]` Done | `shared/ui/ModeCard.tsx`, `Dialog.tsx`, `FlipCountdownTimer.tsx`, `ui-catalog.json`, `arena/matchmakingApi.ts`, `useMatchmaking.ts`, `MatchmakingQueueModal.tsx`, `MatchFoundDialog.tsx`, `ArenaDashboardPage.tsx`, `matchmaking.test.tsx`, `ArenaLandingPage.test.tsx` | PASS + Browser QA (`1440×900` Dark/Light, `390×844` Mobile) | Đã sửa `hideCloseButton`, header `pr-0`, và căn chỉnh midline `FlipCountdownTimer` |
| **Phase 3** | Tab 2 — 1vs1 Realtime Workspace & ELO Modal | `[x]` Done | `arena/matchRealtimeApi.ts`, `useRealtimeMatch.ts`, `MatchOpponentStrip.tsx`, `MatchResultModal.tsx`, `MatchWorkspacePage.tsx`, `match-workspace.test.tsx`, `arena/index.ts`, `App.test.tsx` | PASS (`typecheck` 0, `24/24` files / `184/184` tests, `build` `451.14 kB` entry) + Browser QA (`1440×900` Dark) | Tách bỏ re-export `MatchWorkspacePage` khỏi `arena/index.ts` để giữ Monaco lazy-split (`index-*.js`: `4,709.87 kB → 451.14 kB`); sửa `<SelectTrigger>`, `MatchOpponentStrip` 2 hàng cân đối, bỏ backticks trong `MOCK_PROBLEM` |
| **Phase 4** | Tab 3 — Private Room Lobby (`/rooms/*`) | `[x]` Done | `core/api/httpClient.ts`, `private-room/privateRoomApi.ts`, `usePrivateRoom.ts`, `PrivateRoomHubPage.tsx`, `PrivateRoomLobbyPage.tsx`, `PrivateRoomRoutes.tsx`, `private-room.test.tsx`, `arena/ArenaDashboardPage.tsx`, `ArenaLandingPage.test.tsx`, `App.test.tsx` | PASS (`typecheck` 0, `17/17` targeted tests, `build` `451.61 kB` entry / `46.39 kB` lazy) + Browser QA (`1440×900` Dark/Light, `390×844` Mobile) | Bổ sung `retryAfterSeconds` tùy chọn vào `ApiClientError`; sửa đều chiều cao 2 thẻ Host/Guest (`184px`), tương phản nút gạt Ranked, viền nút DEV bar |
| **Phase 5** | QA tổng thể & Chuẩn bị PR | `[x]` Done | Toàn bộ nhánh (`32` file so với `main`) | Stage A audit (`0` vi phạm) + `typecheck` (0) + `test:ci` (`25/25` files, `188/188` tests, `28.48s`) + `build` (`451.61 kB` entry) | Sẵn sàng mở PR vào `main` |

---

## 2. Nhật ký quyết định đã chốt (Decision Log)

| # | Quyết định | Nội dung chốt | Lý do |
| :--- | :--- | :--- | :--- |
| **D1** | Vị trí UI hàng chờ tìm trận (Tab 1) | Mở **Modal/Dock chứa `MatchmakingRadar` ngay trên Dashboard** (1 click từ card `Solo Ranked 1vs1`, giữ nguyên HUD ELO/Rank). | Đạt `≤ 3 click` (Hick-Hyman), không tạo route thừa, giữ ngữ cảnh Arena. |
| **D2** | Nút "Từ chối" ở Match Found 15s | Chỉ hiện **1 nút `Sẵn sàng!` (`tactile`)** + ghi chú trung thực *"Không xác nhận trong 15s sẽ tự hủy trận"*. | Backend chưa có API `decline`; không tạo nút giả gây hiểu nhầm. |
| **D3** | Thanh tiến độ đối thủ (Tab 2) | Hiển thị **Opponent Activity Strip** trung thực: tên, ELO, trạng thái (`Online` / `Rời tab 30s` / `Mất kết nối 3m`), số lần nộp bài (`N lần nộp`). | Tôn trọng Q-NFR-04 (`MatchTopicPayloads.java`): BE không trả verdict / `%` test pass đối thủ. |
| **D4** | Nút `Rematch` ở Private Room (Tab 3) | Khi phòng `FINISHED`, nút **Đấu lại (Rematch)** gọi `POST /api/rooms` tạo phòng mới kế thừa cấu hình cũ (`mode`, `durationMinutes`, `isRanked`) + copy mã 6 ký tự ngay. | BE chưa có API `rematch`; ghi vết nâng cấp trong `docs/backend-match-integration-gaps.md`. |
| **D5** | Mặc định Mock & Nơi lưu Plan | **Mặc định gọi Backend thật** (`VITE_MATCH_MOCK=false`, `VITE_ROOM_MOCK=false`); chỉ kích hoạt mock khi dùng `DevRoleSwitcher` (`isDevMockSession`) hoặc đặt biến env mock rõ ràng. Lưu plan sống tại `docs/plan-fe-arena-1v1-room.md`. | Tránh kẹt mock khi ghép BE thật, nhưng vẫn QA trực quan được khi máy thiếu JDK/Postgres. |

---

## 3. Checklist quy tắc FE UI/UX bắt buộc (`frontend/AGENTS.md`)

- **Tier 1 — `codearena-ui-guard` & `ui-catalog.json`:**
  - [x] Tái sử dụng 100% component đã đăng ký: `AppShell`, `WorkspaceShell`, `ResizableSplitLayout`, `PageHeader`, `MagazineLayout`, `ModeCard`, `ModeCardArtwork`, `MatchmakingRadar`, `FlipCountdownTimer`, `RoomCodeInput`, `JudgeProgressBar`, `RollingNumber`, `Dialog`, `Button`, `Badge`, `Tabs`, `Select`, `Input`, `Label`, `Tooltip`, `MascotSlot`, `LoadingState`, `EmptyState`, `ErrorState`, `RankMedal`, `toast`.
  - [x] Không tự tạo primitive mới trong `frontend/src/shared/ui/` chưa qua duyệt `codearena-ui-intake`. Nếu mở rộng prop `onAction` cho `ModeCard`, phải cập nhật `ui-catalog.json` cùng lúc.
  - [x] **0% hardcoded hex/rgb** (chỉ dùng `--ca-*` token).
  - [x] **0% OS emoji** (chỉ dùng `lucide-react` SVG hoặc `@/shared/assets`).
  - [x] **0% gradient tím AI-slop**, **0% `rounded-2xl`/`rounded-3xl`**, **0% lồng `Card` trong `Card`**, **0% double header** trong `WorkspaceShell`.
  - [x] **0% Mascot khi đang thi đấu** trong `MatchWorkspacePage`; chỉ hiện `MascotSlot` ở trạng thái rỗng/lỗi hoặc trong `MatchResultModal` sau khi trận kết thúc.
- **Tier 3 — `ux-math-ergonomics`:**
  - [x] Spacing khóa `8 / 16 / 32` (lưới 4/8pt), không dùng gap lẻ.
  - [x] Tỉ lệ màu `60-30-10`, tối đa `≤ 3` điểm accent / **1 Primary CTA `tactile`** mỗi vùng nhìn.
  - [x] Fitts's Law: Desktop `>= 36px`, touch `@media (pointer: coarse)` `>= 44px`; tách xa & bọc `Dialog` xác nhận cho thao tác phá hủy (`Kick`, `Rời phòng` của Host, thoát trận đang `IN_PROGRESS`).
  - [x] Hick-Hyman: `≤ 3` click từ Dashboard vào hàng chờ; tối đa `2–3` badge/card.
  - [x] Typography: `ca-tabular whitespace-nowrap` cho đồng hồ, ELO, delta (`+13`, `-13`), mã phòng; input mobile `text-base md:text-sm`.
  - [x] Motion: tôn trọng `prefers-reduced-motion: reduce`; phản hồi click/copy `< 100ms`.

---

## 4. Chi tiết kỹ thuật từng Phase

### Phase 1 — Hạ tầng Realtime & Server Clock (`frontend/src/core/realtime/`)
- `frontend/src/core/realtime/stompClient.ts`:
  - Bọc `@stomp/stompjs` theo `docs/api-contract.md §1.7` (`Authorization: Bearer <jwt>` trong `connectHeaders`, normalize `ws(s)://`, parse envelope `{ type, serverTime, data }`).
  - Fallback mượt sang REST polling nếu STOMP chưa sẵn sàng (không spam console error); gọi `onResync()` khi reconnect.
- `frontend/src/core/realtime/useServerClock.ts`:
  - Tính `offset = serverMs - (sentAt + receivedAt) / 2` từ mọi mốc `serverTime` (`heartbeat`, `active`, `tab-leave`, STOMP envelope).
- `frontend/src/core/realtime/stompClient.test.ts`:
  - Test parse envelope, JSON lỗi, fallback polling, tính clock offset.

### Phase 2 — Tab 1: Sảnh Arena Cockpit & Match Found Modal
- `frontend/src/features/arena/matchmakingApi.ts`: Gói `POST /matches/queue/join`, `DELETE /matches/queue/leave`, `GET /matches/queue/status`, `GET /matches/active`, `GET /matches/{id}`, `POST /matches/{id}/ready`, STOMP `/user/queue/matchmaking` + polling fallback (`1.5s` khi `SEARCHING`, `1.0s` khi `READY`), dev-mock khi `isDevMockSession` hoặc `VITE_MATCH_MOCK=true`.
- `frontend/src/features/arena/useMatchmaking.ts`: State machine `idle | searching | matched_ready | expired | cancelled | error`; tự gọi `GET /matches/active` khi mount Dashboard; gọi bổ sung `GET /matches/{id}` khi polling thấy `MATCHED` để lấy `opponent`; xử lý `409 Conflict`.
- `frontend/src/features/arena/MatchmakingQueueModal.tsx`: `Dialog` + `MatchmakingRadar` (ELO ± tolerance, `mm:ss`, `Hủy tìm trận`, `EXPIRED`).
- `frontend/src/features/arena/MatchFoundDialog.tsx`: `Dialog` + `FlipCountdownTimer` (15s, chặn đóng nhầm khi bấm nền ngoài) + `RankMedal` + 1 nút `Sẵn sàng!` (`tactile`) + ghi chú timeout 15s + tự điều hướng `/matches/:matchId` khi `bothReady`.
- `frontend/src/shared/ui/ModeCard.tsx` (+ `ui-catalog.json`): Thêm optional prop `onAction?: () => void` tương thích ngược.
- `frontend/src/features/arena/ArenaDashboardPage.tsx`: Mở khóa card `Solo Ranked 1vs1` (`status: 'available'`, 1 click gọi `startQueue()`), thêm banner khôi phục phiên từ `GET /matches/active`.
- `frontend/src/features/arena/matchmaking.test.tsx`: Test đủ luồng queue, cancel, Match Found 15s, Ready, timeout, `409`, F5 recovery.

### Phase 3 — Tab 2: Phòng đấu 1vs1 Realtime & Màn hình kết quả ELO
- `frontend/src/features/arena/matchRealtimeApi.ts`: Gói `GET /matches/{id}`, `heartbeat` (10s), `tab-leave` (`LEAVE`/`RETURN`), `GET /problems/{id}`, `POST /submissions` (kèm `matchId`), `GET /submissions/me`, `GET /users/me/elo-history`, STOMP `/topic/match/{matchId}` + polling fallback `3s`.
- `frontend/src/features/arena/useRealtimeMatch.ts`: Kiểm tra `wrong-mode` (`TURN_BASED`), hiện `MatchFoundDialog` tại chỗ nếu F5 lúc `READY`, đồng bộ `useServerClock`, `syncLost`, `selfTabWarning`, `opponentAlert`, `opponentSubmissionCount`, draft code `sessionStorage` theo `(userId, matchId, language)`, theo dõi bài nộp qua `watchSubmission`, fetch `elo-history` fallback & `refreshUser()` khi kết thúc.
- `frontend/src/features/arena/MatchOpponentStrip.tsx`: Dải gọn Bạn vs Đối thủ (tên, ELO, trạng thái hoạt động, số lần nộp — Q-NFR-04).
- `frontend/src/features/arena/MatchResultModal.tsx`: Victory / Defeat / Draw / Cancelled + `MascotSlot` + `RollingNumber` biến động ELO (`eloBefore → eloAfter`, `±delta`) + nút `Xem lại trận`, `Đấu lại` (Private Room), `Tìm trận mới` / `Về Arena`.
- `frontend/src/features/arena/MatchWorkspacePage.tsx`: Thay `ArenaPreview` bằng `WorkspaceShell` (`100dvh`, single-header, 0% Mascot khi đang thi đấu) + `ResizableSplitLayout` (`44/56` ngang, `68/32` dọc) + `MonacoCodeEditor` + `JudgeProgressBar` + `FlipCountdownTimer` + confirm Dialog khi thoát trận đang `IN_PROGRESS`.
- `frontend/src/features/arena/match-workspace.test.tsx`: Test đầy đủ tải đề, clock sync, tab-leave, syncLost, submit + JudgeProgressBar, Victory/Defeat/Draw ELO (STOMP & fallback), `wrong-mode`.

### Phase 4 — Tab 3: Giao diện Phòng riêng (`frontend/src/features/private-room/`)
- `frontend/src/features/private-room/privateRoomApi.ts`: Gói 8 endpoint `/api/rooms/**` + `GET /users/{id}/profile` (cache theo `userId`), STOMP `/topic/room/{roomCode}` + polling fallback `2.5s`, dev-mock có kiểm soát.
- `frontend/src/features/private-room/PrivateRoomHubPage.tsx`: Route `/rooms` trong `AppShell` — banner khôi phục phòng đang mở, cột Tạo phòng (`SOLO` / `TURN_BASED`, thời lượng `5–120` hoặc khóa `60 phút` cho `TURN_BASED`, đề xuất Ranked), cột Tham gia bằng **`RoomCodeInput`** 6 ký tự (xử lý `404`, `403`, `409`, `429 Retry-After`).
- `frontend/src/features/private-room/PrivateRoomLobbyPage.tsx`: Route `/rooms/:roomCode` — tiêu đề mã 6 ký tự + nút copy mã/link (`< 100ms`), 2 slot Host/Guest, nút `Kick` có confirm, công tắc Ranked consent 2 phía (cảnh báo reset Ready), `Ready`, `Bắt đầu trận đấu` (`tactile`, tự điều hướng cả hai người sang `/matches/:id` hoặc `/matches/:id/turn-based`), `Rời phòng` (Host có confirm), nút `Đấu lại (Rematch)` khi `FINISHED`.
- `frontend/src/features/private-room/PrivateRoomRoutes.tsx` & `ArenaDashboardPage.tsx`: Thay `ArenaPreview` bằng trang thật; mở khóa card `Private Room` trên Dashboard.
- `frontend/src/features/private-room/private-room.test.tsx`: Test tạo phòng, join `RoomCodeInput` + `403`/`429`, copy code, Kick confirm, Ready, Ranked consent reset Ready, Start chuyển đúng route, Rematch.

### Phase 5 — Kiểm thử tổng thể & Browser Visual QA
- Chạy tuần tự: `npm --prefix frontend run typecheck` → `npm --prefix frontend run test:ci` → `npm --prefix frontend run build`.
- Stage A (static code audit) + Stage B (Browser QA trên `1440×900`, `1366×768`, `390×844` ở cả Dark & Light mode).
- Rà soát PR checklist theo `docs/git-workflow.md` (`PR Convention Gate` dùng `- [x]`).

---

## 5. Ghi chú nâng cấp / Nhật ký chỉnh sửa giữa các phiên

> Thêm mục mới theo ngày/phase mỗi khi có thay đổi yêu cầu UI/UX, contract BE mới, hoặc kết quả QA.

- **2026-12-26 (Phase 0):** Đã tạo nhánh `feature/fe-arena-1v1-room` từ `main` (`1e6e4ae`), ghi đầy đủ báo cáo Backend tại `docs/backend-match-integration-gaps.md` và chốt 5 quyết định thiết kế D1–D5. Chờ review để bắt đầu Phase 1 + Phase 2 (Tab 1).
- **2026-12-26 (Phase 1 + Phase 2 / Tab 1):** Đã hoàn thành tầng realtime dùng chung (`core/realtime/`) và toàn bộ luồng Sảnh Arena Cockpit + Matchmaking Radar Modal + Match Found 15s Dialog + F5 active-session recovery (`GET /matches/active`). Thử gọi Mobbin MCP nhưng tài khoản hiện tại yêu cầu gói trả phí (`https://mobbin.com/pricing`) nên đã áp dụng trực tiếp design system & catalog nội bộ của CodeArena.
- **2026-12-26 (Visual QA + Polish Tab 1):** Đã kiểm thử trực quan trên `http://localhost:5173` (`1440×900` Dark/Light và `390×844` Mobile, 0 console error, 0 horizontal overflow). Phát hiện và sửa 2 lỗi nhỏ trong `MatchFoundDialog`: ẩn nút `X` vô hiệu hóa khi đang Ready Check (`hideCloseButton` trên `DialogContent`) + bỏ `pr-6` ở header căn giữa; sửa lệch 1–2px đường cắt ngang số của `FlipCountdownTimer` bằng `h-[200%] items-center justify-center leading-none`. Đã xác minh lại trên `final_step_50.png`.
- **2026-12-26 (Phase 3 / Tab 2 — 1vs1 Realtime Workspace & ELO Result Modal):** Đã hoàn thành phòng đấu `/matches/:matchId` (`WorkspaceShell` single-header `100dvh`, `ResizableSplitLayout` 44/56 ngang & 66/34 dọc, `MonacoCodeEditor`, `FlipCountdownTimer`, `JudgeProgressBar`, `MatchOpponentStrip` tuân thủ Q-NFR-04, `MatchResultModal` dùng `MascotSlot` + `RollingNumber` + biến động ELO, giữ `0% Mascot` khi đang thi đấu). Đã tách re-export `MatchWorkspacePage` khỏi `frontend/src/features/arena/index.ts` giúp `dist/assets/index-*.js` giảm từ `4,709.87 kB` xuống `451.14 kB` (`MatchWorkspacePage-*.js` lazy `37.76 kB`). Đã chạy tuần tự: `typecheck` (exit 0), `test:ci` mục tiêu (`match-workspace.test.tsx`, `App.test.tsx`: `13/13` PASS; trước polish toàn bộ `24/24` files / `184/184` tests PASS), `build` (exit 0). Đã kiểm chứng trực quan trên `http://localhost:5173` (`final_step_16.png` cho `MatchResultModal` và `final_step_26.png` cho `/matches/9001` sau 3 polish: `C++17 (GCC)` không cắt chữ, `MatchOpponentStrip` 2 hàng cân đối kèm dấu `·`, không còn backticks markdown thô trong đề `Two Sum`, 0 console error, 0 overflow).
- **2026-12-26 (Phase 4 / Tab 3 — Private Room Hub & Realtime Lobby):** Đã hoàn thành sảnh `/rooms` (`RoomCodeInput` 6 ký tự, tạo phòng `SOLO` 5–120 phút hoặc `TURN_BASED` khóa `60 phút`, đề xuất Ranked, khôi phục phiên từ `GET /matches/active`) và phòng chờ `/rooms/:roomCode` (copy mã/link `< 100ms`, 2 slot Host/Guest kèm `RankMedal`, confirm `Dialog` cho `Kick` & Host `Rời phòng`, đồng thuận Ranked 2 phía kèm reset Ready, `Start` tự chuyển đúng route `/matches/:id` hoặc `/matches/:id/turn-based`, `Đấu lại (Rematch)` kế thừa cấu hình theo D4, thanh mô phỏng chỉ hiện khi `isMock`). Đã mở khóa thẻ `Private Room` (`Đang mở`) trên `ArenaDashboardPage` và bổ sung `retryAfterSeconds` tùy chọn vào `ApiClientError` trong `core/api/httpClient.ts` để giữ trọn header `Retry-After` cho lỗi `429`. Đã kiểm chứng trực quan trên `http://localhost:5173` ở `1440×900` (Dark/Light) và `390×844` (Mobile) — 0 console error, 0 overflow; đã tinh chỉnh cân giữa `Tham gia phòng`, tương phản nút gạt Ranked, đồng bộ viền outline cho DEV bar và căn đều chiều cao 2 thẻ Host/Guest (`184px`, xác minh trên `final_step_68.png`). Đã chạy tuần tự: `typecheck` (exit 0), `test:ci` mục tiêu (`private-room.test.tsx`, `ArenaLandingPage.test.tsx`, `App.test.tsx`: `3/3` files, `17/17` tests PASS), `build` (`48.60s`, `dist/assets/index-C46QfDEh.js` `451.61 kB`, `PrivateRoomRoutes-CyvMcVG6.js` lazy `46.39 kB`).
- **2026-12-26 (Phase 5 — Full Branch QA & PR Readiness):** Đã hoàn tất kiểm toán tĩnh Stage A (`32` file so với `main`, `0` file ngoài phạm vi sở hữu, `0` hardcoded hex/rgb, `0` URL ngoài, `0` `rounded-2xl`/`3xl`, cả `VITE_MATCH_MOCK` và `VITE_ROOM_MOCK` mặc định `false`). Đã chạy tuần tự toàn bộ nhánh: `typecheck` (exit 0), `test:ci` (`25/25` files, `188/188` tests PASS trong `28.48s`), `build` (`35.86s`, `dist/assets/index-C46QfDEh.js` `451.61 kB` / `gzip: 151.31 kB`, `MatchWorkspacePage` lazy `37.76 kB`, `PrivateRoomRoutes` lazy `46.39 kB`). Nhánh `feature/fe-arena-1v1-room` đã sẵn sàng mở Pull Request vào `main`.
