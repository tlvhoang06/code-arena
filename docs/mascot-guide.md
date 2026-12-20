# Hướng dẫn Biểu cảm & Tùy biến Mascot (`Neon Citrus Orb`)

Tài liệu gọn tập trung vào các biểu cảm sẵn có của `open-bot-avatar` trong CodeArena và cách kết hợp / mở rộng sau này.

---

## 1. Cấu trúc file

- `frontend/src/shared/ui/MascotSlot.tsx` — wrapper chuẩn của CodeArena (a11y, kích thước, fallback jsdom, map preset).
- `frontend/src/shared/ui/mascot/`:
  - `MascotAvatar.tsx` — component React chạy Canvas 2D (live) hoặc inline SVG (`still={true}`).
  - `orb.json` — hình dáng cơ thể (`body.path`) và vị trí mắt (`eyes`).
  - `palette.ts` — dải gradient 5 mốc màu Neon Citrus, màu mắt (`#151515`), màu ribbon (`#12B5A6`).
  - `paintGradient.ts` / `renderSvg.ts` — bộ vẽ gradient liền mạch không phân sọc.
  - `index.ts` — barrel export.

---

## 2. `state` và `mood` hoàn toàn độc lập

`open-bot-avatar` tách riêng **hành động (`state`)** và **cảm xúc (`mood`)**, và tự nội suy mượt (`MOOD_MS = 420ms` smoothstep) khi đổi giữa bất kỳ tổ hợp nào — kể cả khi bấm liên tục khi chuyển động chưa kết thúc.

### 6 `state` sẵn có (Mascot đang làm gì)

| `state` | Biểu hiện trên màn hình | Lưu ý |
|---|---|---|
| `idle` | Thở nhẹ, chớp mắt, đảo mắt tự nhiên | Nếu kèm `mood="happy"` sẽ nhún nhẹ. |
| `thinking` | Thay thân orb bằng **3 dấu chấm nổi** gradient | Dùng khi chờ suy luận / tải. |
| `working` | **1 vòng ribbon** quét quanh thân orb theo chu kỳ | Hợp với lúc đang chấm bài / xử lý. |
| `waiting` | Mắt nheo thành khe ngang mảnh (`slit`) | Hợp khi có bản nháp đang đợi tiếp tục. |
| `blocked` | Thay thân orb bằng **dấu chấm than `!`** đứng yên | Hiện dùng cho preset `error`. |
| `done` | Xoay ăn mừng + **3 ribbon** bay quanh rồi nghỉ theo chu kỳ (`DONE_CYCLE_S = 6.2s`) | Tự diễn lại theo chu kỳ. |

### 2 `mood` sẵn có (Mascot đang cảm thấy gì)

| `mood` | Hình dạng mắt |
|---|---|
| `neutral` | Mắt viên thuốc đứng chuẩn (trừ khi `state="waiting"` chuyển thành khe ngang). |
| `happy` | Mắt cong cười (`arc`) phủ lên **bất kỳ `state` nào** có thân orb (`idle`, `working`, `waiting`, `done`). |

> Vì 2 trục độc lập, bạn có thể ghép tự do, ví dụ `avatarState="working" avatarMood="happy"` (vừa có vòng ribbon quét vừa cười).

---

## 3. Preset của `MascotSlot` & Kích thước

### 5 preset `mood` (tương thích ngược)

| Preset `mood` | `state` mặc định | `mood` mặc định | Chế độ mặc định |
|---|---|---|---|
| `idle` | `idle` | `neutral` | Live Canvas |
| `waiting` | `waiting` | `neutral` | Live Canvas |
| `celebrate` | `done` | `happy` | Live Canvas |
| `error` | `blocked` (`!`) | `neutral` | Live Canvas |
| `empty` | `idle` | `neutral` | Static SVG (`still`) |

> Truyền `avatarState` và/hoặc `avatarMood` sẽ ghi đè độc lập lên preset trên (`data-avatar-state` và `data-avatar-mood` được gắn lên thẻ bọc `role="img"`).

### 4 kích thước

| `size` | Class | Pixel |
|---|---|---|
| `sm` | `size-10` | `40px` |
| `md` | `size-16` | `64px` |
| `lg` | `size-24` | `96px` |
| `xl` | `size-32` | `128px` |

### Tương tác hiện tại ở Arena Dashboard

Tại `frontend/src/features/arena/ArenaDashboardPage.tsx`, mascot dùng `size="xl"` (`128px`) kèm `followPointer`. Khi chạm/bấm vào mascot, nó xoay vòng **không quay về `(idle, neutral)`**:

1. `(idle, happy)`
2. `(working, happy)`
3. `(waiting, neutral)`
4. `(working, neutral)` → quay lại `(idle, happy)`

---

## 4. Cách thay thế hoặc bổ sung hiệu ứng sau này

### (a) Kết hợp nhanh `state` + `mood` mới
```tsx
<MascotSlot
  mood="idle"
  avatarState="working"
  avatarMood="happy"
  size="xl"
  followPointer
/>
```

### (b) Thêm chuyển động riêng bằng `AvatarStateDefinition`
Truyền 1 object `{ id, pose(ctx) }` vào prop `avatarState` (hàm thuần theo `StateContext`, tự tôn trọng `reducedMotion`):

```ts
import type { AvatarStateDefinition } from 'open-bot-avatar';

const waveBounceState: AvatarStateDefinition = {
  id: 'wave-bounce',
  pose(ctx) {
    const rest = ctx.rest();
    return {
      ...rest,
      lift: -Math.abs(ctx.wave(1.1)) * 6,
      roll: ctx.wave(1.1) * 8,
    };
  },
};
```
```tsx
<MascotSlot avatarState={waveBounceState} avatarMood="happy" size="xl" />
```

### (c) Đổi bảng màu / gradient
Chỉnh `NEON_CITRUS_GRADIENT`, `DEFAULT_EYE_COLOR`, `DEFAULT_RIBBON_COLOR` trong `frontend/src/shared/ui/mascot/palette.ts` (hoặc truyền prop `gradient` vào `<MascotAvatar />`).

### (d) Đổi hình dáng thân orb hoặc thay hẳn asset
- **Đổi silhouette giữ nguyên engine animation:** sửa `body.path` và `eyes` trong `frontend/src/shared/ui/mascot/orb.json` (1 subpath khép kín trong `viewBox 0 0 100 100`).
- **Thay hoàn toàn bằng SVG/Lottie/ảnh riêng:** truyền `<MascotSlot asset={<img src={...} alt="" />} />`.

---

## 5. 2 quy tắc bắt buộc khi đặt Mascot

1. **Giữ `overflow: visible`:** Canvas live vẽ rộng `150%` (`left/top: -25%`) để không cắt nhịp nhảy và ribbon bay quanh.
2. **`0% Mascot` trong không gian code:** Không gắn `MascotSlot` / `MascotAvatar` bên trong `WorkspaceShell` (`/practice/solve/:id`, `/matches/:id`).
