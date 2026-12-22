# Kế hoạch Nâng cấp UI/UX & Nạp Assets Dần Dần — CodeArena

> **Mục đích:** Đây là bảng kế hoạch sống để bạn tự tích chọn (`[x]`), điền dần đường dẫn assets/mẫu tham khảo, và ra lệnh thực hiện **từng đợt nhỏ** mà không bị lệch vị giữa các thành phần.
> **Mốc nền hiện tại:** Commit `7cac43a` (`feature/fe-auth-practice`) — đã dọn chữ thừa trên Dashboard, pass `typecheck` + `90/90` test + `build`.

---

## 1. Cơ chế phối hợp (2 luồng rõ ràng)

Không làm tất cả một lần, và không tự ý đổi gu khi chưa có bạn duyệt:

| Luồng | Cách chạy | Gồm những việc nào |
|---|---|---|
| **Luồng A — Structural Refactor** *(AI tự làm khi bạn duyệt từng đợt)* | Không cần đợi asset ngoài. AI chỉnh cấu trúc, phân tầng bề mặt, nhịp khoảng cách, bỏ viền kép rồi đưa bạn kiểm tra trực quan trước khi commit. | Đợt 1 (Surface Elevation), Đợt 2 (Segmented Control / đồng bộ shape), Đợt 3 (Gọn Header / bỏ lặp ELO), dọn bố cục Đợt 4–6. |
| **Luồng B — Asset & Taste Intake** *(Đợi bạn gửi asset / mẫu)* | Bạn điền đường dẫn file local hoặc ảnh/link/snippet + 1 dòng mô tả điểm bạn thích. AI lọc qua bộ token `--ca-*` hiện có rồi mới lắp vào code. | Mascot, Brand Logo, Rank Badges, style cụ thể cho ModeCard / Bento Card / Button / Table Row. |

> **Lưu ý về thư mục raw asset:** Thư mục thực tế của bạn nằm tại `docs/personal/new-assets/`. Lý do Git và `@`-mention không tự track được là vì `.git/info/exclude` (dòng 9) đang loại trừ toàn bộ `docs/personal/` để giữ các gói demo thô (`node_modules/`, `dist/`) không làm rác Git. File kế hoạch này được đặt tại `docs/ui-ux-evolution-plan.md` để bạn luôn `@`-mention và theo dõi tiến độ dễ dàng.

---

## 2. Bảng theo dõi Assets & Mẫu tham khảo (Asset Intake Board)

Điền đường dẫn local, link hoặc ảnh mẫu vào cột **Nguồn / Đường dẫn** khi bạn tìm được món ưng ý:

| # | Hạng mục | Đích trong `frontend/` | Nguồn / Đường dẫn | Trạng thái | Ghi chú tích hợp |
|---|---|---|---|---|---|
| 1 | **Mascot** | `src/shared/ui/MascotSlot.tsx` (`src/shared/ui/mascot/` hoặc `src/shared/assets/mascot-*.svg`) | `docs/personal/new-assets/neon-citrus-orb` | **Đã tích hợp** (Phương án A — npm `open-bot-avatar@^0.5.2`) | Gồm bản live Canvas+SVG (`src/mascot/`, 6 file). Xem chi tiết biểu cảm & cách mở rộng tại `docs/mascot-guide.md`. |
| 2 | **Brand Logo** | `src/shared/assets/brand-logo.svg` | *(Điền tại đây)* | Chờ mẫu | Đang dùng emblem SVG hiện tại. |
| 3 | **Rank Badges** | `src/shared/assets/rank-<tier>.svg` | *(Điền tại đây)* | Chờ mẫu | Đồng bộ các hạng (Newbie → Expert → Grandmaster...). |
| 4 | **Button & Segmented Control** | `src/shared/ui/Button.tsx`, `Tabs.tsx` | *(Điền tại đây)* | Chờ chốt / mẫu | Thích dáng `8px` machined hay `pill`? |
| 5 | **ModeCard / Bento Card** | `src/shared/ui/ModeCard.tsx` (`GlowingEffect.tsx`) | `Aceternity UI GlowingEffect (adapted)` | Đã tích hợp (chờ duyệt hình ảnh) | Viền glow trắng luôn hiển thị không cần hover (`alwaysVisible`, `insetBorder`), dùng lại `framer-motion` và `--ca-glow-white-*`. |
| 6 | **DataRow / Table** | `src/shared/ui/DataRow.tsx`, `Table.tsx` | *(Điền tại đây)* | Chờ mẫu | Gợi ý nguồn: *Linear issue list*, *LeetCode modern table*. |
| 7 | **Workspace / Profile** | `WorkspaceShell.tsx`, `ProfilePage.tsx` | *(Điền tại đây)* | Chờ mẫu | Gợi ý nguồn: *Zed / Cursor pane tabs*, *Linear profile/settings*. |

---

## 3. Lộ trình thực hiện từng đợt (Tích chọn để bắt đầu)

### Đợt 0 — Tích hợp Asset #1: Mascot `neon-citrus-orb`
- **Vị trí nguồn:** `docs/personal/new-assets/neon-citrus-orb`
- **Chọn 1 trong 2 phương án (chỉ tích 1):**
  - [x] **Phương án A — Live tương tác (Khuyên dùng):**
    - Copy 6 file trong `src/mascot/` (`index.ts`, `MascotAvatar.tsx`, `orb.json`, `palette.ts`, `paintGradient.ts`, `renderSvg.ts`) vào `frontend/src/shared/ui/mascot/`.
    - **Cần bạn xác nhận cài package mới:** `open-bot-avatar@^0.5.2` (MIT license, 0 runtime dependency).
    - `frontend/tsconfig.app.json` đã bật `allowImportingTsExtensions: true` (giữ nguyên import `.ts`/`.tsx` bên trong 4 file). Kiểm tra thêm `resolveJsonModule` nếu `tsc` yêu cầu khi import `./orb.json`.
    - Map 5 mood của `MascotSlot`:
      - `idle` → `state="idle" mood="neutral"`
      - `waiting` → `state="waiting" mood="neutral"`
      - `celebrate` → `state="done" mood="happy"`
      - `error` → `state="blocked" mood="neutral"`
      - `empty` → `state="idle" mood="neutral" still`
    - Đảm bảo container bọc ngoài có `overflow: visible` (vùng đệm 25% để không cắt hiệu ứng hop/orbiting ribbons/floating marks).
    - Fallback `still={true}` trong môi trường jsdom/test (không phụ thuộc Canvas 2D loop) và giữ nguyên quy tắc **`0% Mascot` trong `WorkspaceShell`**.
  - [ ] **Phương án B — Static SVG (0 dependency):**
    - Copy `exports/orb-fluid.svg` vào `frontend/src/shared/assets/mascot-idle.svg` và đăng ký vào `ui-catalog.json`.
    - Không cài thêm npm package, dung lượng cực nhẹ, nhưng không có animation theo trạng thái hay gaze tracking theo con trỏ.
- **Các vị trí hiện đang dùng `MascotSlot` (sẽ tự động cập nhật theo):**
  - `frontend/src/features/arena/ArenaDashboardPage.tsx` (Identity Card — `size="lg"`)
  - `frontend/src/features/auth/AuthPages.tsx` (Login / Register — `size="sm"`)
  - `frontend/src/shared/ui/EmptyState.tsx` (`size="md"`)
  - `frontend/src/shared/ui/ErrorState.tsx` (`size="md"`)
  - `frontend/src/core/router/ArenaPreview.tsx` (`size="md"`)
  - `frontend/src/core/dev/UiKitShowcasePage.tsx` (showcase 5 mood)
- **Lưu ý màu sắc:** `neon-citrus-orb` dùng gradient Neon Citrus (`#F4FF61 → #B8F94A → #4FE08A → #12B5A6 → #0A5C7A`), mắt `#151515`. Có thể giữ nguyên bản gốc hoặc truyền prop `gradient` tùy chỉnh để khớp khít hơn với Emerald `#69F591` của `theme.css` nếu bạn muốn.

---

### Đợt 1 — Foundations: Phân tầng bề mặt & Bỏ "đóng hộp thừa" *(Luồng A)*
- [ ] Bắt đầu Đợt 1
- **File chạm:** `frontend/src/shared/styles/theme.css`, `frontend/src/shared/ui/Card.tsx`, `frontend/src/features/arena/ArenaDashboardPage.tsx`
- **Hạng mục:**
  - [ ] Phân biệt rõ **Primary Surface** (thẻ chính: nền `#181B1E` + viền mảnh `1px`) vs **Quiet Rail / Subtle Surface** (Bookmarks, Đề bài gợi ý, BXH: nền chìm hoặc đường kẻ chia vùng, giảm số lượng box bo góc cạnh nhau).
  - [ ] Xóa khung viền lồng trong khung viền ở vùng trống `Training Dojo` (giữ 1 bề mặt phẳng + divider `1px`).
  - [ ] Kiểm tra lại độ tương phản tương đương trên **Light Mode**.

---

### Đợt 2 — Core Atoms: Đồng bộ dáng Button, Segmented Control & Badge *(Luồng A + tùy chọn mẫu)*
- [ ] Bắt đầu Đợt 2
- **File chạm:** `frontend/src/shared/ui/Button.tsx`, `Badge.tsx`, `Tabs.tsx`, `Input.tsx`
- **Quyết định hình dáng Button (chỉ tích 1):**
  - [ ] **Chữ nhật machined (`--ca-radius-md: 8px`)** — sắc nét, đồng bộ Linear/Vercel/GitHub.
  - [ ] **Pill (`--ca-radius-pill: 9999px`)** — năng động hơn cho CTA chính, giữ nhất quán giữa `Vào Dojo` và `Xem trước`.
- **Hạng mục:**
  - [ ] Gom 4 nút lọc `Tất cả / Easy / Medium / Hard` thành **Segmented Control** 1 rãnh liền khối.
  - [ ] Tinh gọn `Badge`: tách rõ *status dot* (chấm tròn nhỏ + chữ, không hộp) vs *difficulty tag* vs *rank badge*.
  - [ ] Chuẩn hóa chiều cao và `focus-visible` ring giữa `Input`, `Button`, và filter bar.

---

### Đợt 3 — App Chrome: Gọn Header & Bỏ lặp thông tin *(Luồng A)*
- [ ] Bắt đầu Đợt 3
- **File chạm:** `frontend/src/shared/layouts/AppShell.tsx`, `frontend/src/shared/layouts/MagazineLayout.tsx`, `frontend/src/features/arena/ArenaDashboardPage.tsx`
- **Hạng mục:**
  - [ ] Nhóm điều hướng chính chỉ giữ 4 mục cốt lõi: `Arena · Practice · Contests · Leaderboard`.
  - [ ] Gom quyền quản trị (`Quản lý Contest`, `Setter`, `Admin`) vào dropdown/cụm `Studio` tách bằng vạch đứng mảnh.
  - [ ] Bỏ lặp `ELO / Rank` ở 4 nơi (chốt 1 vị trí chính ở cột trái hoặc Header; gỡ bản thừa trong thẻ Identity / BXH preview).

---

### Đợt 4 — Khối điểm nhấn Dashboard: Identity Card + 4 Mode Cards *(Luồng A + Luồng B)*
- [ ] Bắt đầu Đợt 4
- **File chạm:** `frontend/src/features/arena/ArenaDashboardPage.tsx`, `frontend/src/shared/ui/ModeCard.tsx`
- **Hạng mục:**
  - [ ] Cân lại tỷ lệ Identity Card quanh Mascot mới (`neon-citrus-orb`) để không còn khoảng đen trống rỗng; làm nút `Luyện tập ngay` / `Tiếp tục bài dở` nhìn đúng chất CTA (không giống ô input).
  - [ ] Giảm mảnh trang trí trùng lặp trên 4 ModeCard (đã có chấm trạng thái ở eyebrow thì bỏ badge hộp `Đang mở` / `Đang hoàn thiện`; cân nhắc tinh gọn 4 nút `(i)` tròn lặp lại).
  - [ ] Tạo chênh lệch thị giác rõ ràng giữa chế độ `AVAILABLE` (`Practice Dojo`) và 3 chế độ `PREVIEW`.

---

### Đợt 5 — Data Density: Training Dojo & Practice List *(Luồng A + Luồng B)*
- [ ] Bắt đầu Đợt 5
- **File chạm:** `frontend/src/shared/ui/DataRow.tsx`, `Table.tsx`, `frontend/src/features/practice/PracticeListPage.tsx`
- **Hạng mục:**
  - [ ] Hàng phẳng chia `1px`, hover tinh tế, căn thẳng cột `tabular-nums`.
  - [ ] Trạng thái bookmark rõ nhưng nhẹ; empty state gọn 1 dòng không đóng hộp kép.

---

### Đợt 6 — Deep Views: Solve Workspace & Profile *(Luồng A + Luồng B)*
- [ ] Bắt đầu Đợt 6
- **File chạm:** `frontend/src/shared/layouts/WorkspaceShell.tsx`, `frontend/src/features/practice/PracticeWorkspacePage.tsx`, `frontend/src/features/profile/ProfilePage.tsx`
- **Hạng mục:**
  - [ ] Đưa thanh tab, console kết quả chấm bài, và khu vực ELO/Hồ sơ về cùng 1 ngôn ngữ sắc nét như Dashboard.
  - [ ] Đảm bảo **`0% Mascot`** và không có hiệu ứng gây nhiễu trong không gian viết code.

---

## 4. 5 Khóa Chống Lệch Vị (Taste Contract)

Mọi component/mẫu tham khảo nạp vào repo đều phải đi qua 5 khóa sau:

1. **Chất liệu bề mặt:** Phẳng, phân tầng bằng độ sáng nền (`#101113` → `#141619` → `#181B1E` → `#22262A`) + viền hairline `1px` mảnh. Không glassmorphism nặng, không gradient tím/AI-slop.
2. **Bo góc cố định:** 3 nấc token — `4px` (tag/badge) · `8px` (button/input/tab) · `12px` (card/panel). Chọn 1 kiểu duy nhất cho Button.
3. **Nhịp chữ & số:** `Inter` cho UI + `JetBrains Mono` (`tabular-nums`) cho ELO, số thứ tự, mã phòng, thời gian. Tối đa 3 cấp chữ/thẻ.
4. **Ngân sách màu nhấn:** Tối đa **1 điểm Emerald sáng nhất** trên 1 khung nhìn (cho CTA chính).
5. **Mật độ viền:** Không lồng khung viền trong khung viền; ưu tiên đường kẻ ngang `1px` + khoảng trống.

---

## 5. Checklist Nghiệm Thu Sau Mỗi Đợt

Trước khi commit mỗi đợt:
- [ ] `npm --prefix frontend run typecheck` pass
- [ ] `npm --prefix frontend run test:ci` pass
- [ ] `npm --prefix frontend run build` pass (không phát sinh cảnh báo chunk/dual-import mới)
- [ ] Kiểm tra trực quan Dark & Light mode ở `1440×900` và `390×844`
- [ ] Được bạn duyệt hình ảnh rồi mới `git commit` (chỉ stage file thuộc đợt đó, không tự `git push`)
