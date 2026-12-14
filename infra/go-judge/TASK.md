# Task #3 — Dựng Docker `go-judge` Sandbox & Test cục bộ

> **Phụ trách:** Nguyễn Gia Hưng (`infra/`, module `submission`)
> **Trạng thái:** trên Linux (Ubuntu 24.04, kernel 6.14) image build được và smoke test đạt **16/16** (2026-12-05). **Chưa test trên WSL2**, chưa kiểm tra tay C1.

## 0. Tiêu chí hoàn thành

- [ ] Image `go-judge` có `g++`, `openjdk-17`, `python3`, khai báo trong `docker-compose.yml`
- [ ] Code người dùng chạy **không có mạng** và **không phải root**
- [ ] Giới hạn RAM **256MB** có hiệu lực (xem mục 2)
- [ ] Gọi `/run` và `/file` thành công trên **Linux** và **WSL2**
- [ ] Ghi bằng chứng vào `results/linux.md`, `results/wsl2.md`

Nguồn yêu cầu: PA01 `NFR-03`, `PR-08`; PA02 mục "Bảo mật Máy chấm (Sandbox)"; `docs/api-contract.md` mục 6.

## 1. Đã thay đổi

| Hạng mục | Trước | Hiện tại |
|---|---|---|
| Image | `criyle/go-judge:latest`, không kèm compiler | Build từ `Dockerfile`, binary ghim `v1.14.2`, thêm `g++`, `openjdk-17`, `python3` |
| Cổng | Mở trên mọi interface | Chỉ `127.0.0.1` |
| Mạng | Chung với `postgres` | Network `judge` riêng |
| RAM | `mem_limit: 1g` | Thêm `memswap_limit`; mỗi lần chạy gửi `memoryLimit` 256MB |
| User | Chưa cấu hình | `-container-cred-start=10000` |
| Healthcheck | Chưa có | Gọi `/version` |

Chưa làm: pipeline chấm bài trong module `submission` (task sau).

## 2. Ba điểm cần chốt với nhóm

### 2.1. "Tắt root"
Tài liệu go-judge yêu cầu container chạy `--privileged` để tạo sandbox lồng bên trong; không thấy tài liệu nào mô tả cách chạy thay thế. Vì vậy:

- **Làm được:** code người dùng chạy bằng uid không phải root, trong namespace và cgroup riêng.
- **Không làm được với cấu hình được tài liệu hỗ trợ:** tiến trình server `go-judge` vẫn là root trong container privileged. Nếu bị thoát sandbox thì kẻ tấn công có quyền rất cao trên máy host.
- **Giảm thiểu:** chỉ bind `127.0.0.1`, network riêng, ghim version, trên VPS không publish cổng 5050.

Câu "Container bị tắt quyền root" trong PA02 nên sửa thành "mã nguồn người dùng được thực thi không có quyền root".

### 2.2. "RAM 256MB"

| Cách hiểu | Hệ quả |
|---|---|
| **(Đã chọn)** 256MB cho **mỗi lần chạy bài** (`memoryLimit`), container 1GB | Khớp `memory_limit_mb <= 256` trong ERD |
| 256MB cho **cả container** (đúng câu chữ PA02) | Rất dễ OOM: riêng tiến trình điều khiển và mỗi sandbox đã tốn khoảng 20MB cộng tmpfs, còn `g++` với `bits/stdc++.h` và `javac` cần thêm vài trăm MB |

Bước biên dịch dùng giới hạn riêng (đề xuất 512MB). go-judge không tự áp 256MB: **backend phải gửi `memoryLimit` trong mọi request**.

### 2.3. "Tắt mạng"
Không dùng được `network_mode: none` vì backend cần gọi cổng 5050. "Tắt mạng" áp dụng cho **tiến trình trong sandbox**: mặc định nó có network namespace riêng, miễn là **không bật `-net-share`**. Phải kiểm chứng bằng test N1.

Lưu ý: bản thân container `go-judge` vẫn ra được internet. Mạng `internal: true` chặn được nhưng cũng làm mất cổng publish, nên chỉ dùng khi backend cũng chạy trong compose (VPS).

## 3. Hệ thống thư mục

```text
infra/go-judge/
├── TASK.md                # file này
├── Dockerfile             # go-judge + g++, openjdk-17, python3
├── .dockerignore
├── mount.yaml             # filesystem sandbox nhìn thấy
├── tests/
│   ├── smoke_test.py      # test tự động, chỉ dùng thư viện chuẩn Python
│   └── requests/          # payload JSON cho /run
└── results/
    ├── linux.md           # bằng chứng test trên Linux
    └── wsl2.md            # bằng chứng test trên WSL2
```

## 4. Các bước còn lại

### Bước 1 — Cài Docker

**Linux (Ubuntu 24.04):** cài bản `apt`. Tránh bản `snap` (xem mục 5).

```bash
sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2
```

```bash
sudo usermod -aG docker "$USER"
```

Đăng xuất rồi đăng nhập lại. Thành viên nhóm `docker` có quyền tương đương root trên máy.

**WSL2 (Windows):** chạy `wsl --update` trong PowerShell, cài Docker Desktop và bật *Settings → Resources → WSL Integration*.

**Cả hai:** kiểm tra cgroup, kỳ vọng ra `2`.

```bash
docker info --format '{{.CgroupVersion}}'
```

Nếu WSL2 ra `1`, thêm vào `%UserProfile%\.wslconfig` rồi chạy `wsl --shutdown`:

```ini
[wsl2]
kernelCommandLine = cgroup_no_v1=all
```

### Bước 2 — Build & kiểm tra phiên bản

Chạy các lệnh từ thư mục gốc repo.

```bash
docker compose up -d --build go-judge
```

```bash
docker compose exec go-judge sh -c 'g++ --version; javac -version; python3 --version'
```

```bash
docker compose logs go-judge
```

Trong log, xác nhận cgroup được khởi tạo thành công. Cấu hình nằm ở [Dockerfile](Dockerfile), [mount.yaml](mount.yaml) và `docker-compose.yml`.

### Bước 3 — Chạy smoke test

```bash
python3 infra/go-judge/tests/smoke_test.py
```

| # | Test | Kỳ vọng |
|---|---|---|
| F1a–c | `/run` Python, C++17, Java 17 (biên dịch một lần, chạy bằng `fileId`) | `Accepted`, stdout đúng |
| F2 | `/file`: upload, list, tải, dùng trong `/run`, xoá | Thành công |
| E1, E2 | Lỗi biên dịch, lỗi runtime | `Nonzero Exit Status` |
| L1 | Vòng lặp vô hạn | `Time Limit Exceeded` |
| L2 | Dùng 150MB | `Accepted` |
| L3 | Dùng 400MB | `Memory Limit Exceeded` |
| L4 | In vô hạn | Không `Accepted`, stdout bị cắt |
| L5 | Fork bomb | Không `Accepted`, server vẫn chấm được bài sau |
| N1 | Mạng trong sandbox | Chỉ có `lo`, không ra internet |
| N2 | Tới `postgres` và API go-judge từ sandbox | Bị chặn |
| S1–S3 | uid/gid, ghi `/usr`, đọc `/etc/shadow` | Không phải root, bị từ chối |
| C1 | **Kiểm tra tay:** gọi `http://<IP-LAN>:5050/version` từ máy khác | Không kết nối được |

Lệnh đóng gói Java phải có `jar -J-Djava.io.tmpdir=/w`: mặc định `jar` tạo file tạm ở `/tmp` rồi chuyển sang `/w`, và bước chuyển bị sandbox từ chối. Nếu có test fail, xem `status`/`stderr` mà script in ra.

### Bước 4 — Gọi tay `/run` và `/file`

Đơn vị: thời gian là **nanosecond**, bộ nhớ là **byte** (256MB = `268435456`). Payload mẫu ở `tests/requests/`; trong `cpp-run.json` và `java-run.json` phải thay `FILE_ID` bằng `fileIds` trả về từ bước biên dịch.

```bash
curl -s -H 'Content-Type: application/json' -d @infra/go-judge/tests/requests/python-run.json http://localhost:5050/run
```

```bash
curl -s -F 'file=@infra/go-judge/mount.yaml' http://localhost:5050/file
```

Tên field bắt buộc là `file`; response là chuỗi JSON chứa `fileId`.

```bash
curl -s http://localhost:5050/file
```

Xoá bằng `curl -s -X DELETE http://localhost:5050/file/<fileId>`. Backend phải luôn xoá file cache sau khi chấm xong để không đầy `/dev/shm`.

### Bước 5 — Chạy trên cả hai môi trường

Chạy `smoke_test.py` trên Linux và trong shell WSL2, điền `results/linux.md` và `results/wsl2.md`. Trên WSL2 nên clone repo vào filesystem Linux (`~/...`). `.gitattributes` đã ép `*.sh` dùng LF.

### Bước 6 — PR

- [ ] Nhánh đúng quy ước, ví dụ `chore/docker-go-judge-sandbox` (tên `claude/...` sẽ bị `pr-check.yml` từ chối)
- [ ] Khi deploy VPS: bỏ `ports`, cho backend vào network `judge`, cân nhắc `-auth-token`
- [ ] Tiêu đề PR: `chore(go-judge): add sandbox image with g++, openjdk-17, python3`
- [ ] Báo nhóm trước khi sửa file dùng chung; điền checklist PR; cập nhật Google Sheet

## 5. Sự cố thường gặp

| Triệu chứng | Nguyên nhân khả dĩ | Cách xử lý |
|---|---|---|
| `Internal Error`, tạo container thất bại | Thiếu `privileged` | Kiểm tra compose |
| Container thoát ngay khi khởi động | `-no-fallback` và cgroup lỗi | Xem log, kiểm tra cgroup v2 (Bước 1) |
| Java không khởi động | Thiếu mount `/etc/java-17-openjdk`, `procLimit` hoặc bộ nhớ thấp | Xem `stderr`, chỉnh `mount.yaml` / limit |
| `jar` báo `FileSystemException ... Operation not permitted` | File tạm ở `/tmp` không chuyển được sang `/w` | Thêm `-J-Djava.io.tmpdir=/w` cho `jar` |
| Build lỗi `lookup registry-1.docker.io ... write: permission denied` | Docker bản `snap` bị AppArmor chặn (gặp trên kernel `6.14.0-27`, `snapd 2.78`) | Gỡ bản `snap`, cài `docker.io` bằng `apt` |
| `g++: not found` | Đang chạy image gốc | `docker compose up -d --build` |
| `File Error` | Thiếu file trong `copyOut`/`copyOutCached`, thường do biên dịch lỗi | Đọc `fileError` và `stderr` |
| Container bị OOM khi chấm song song | `parallelism` cao so với `mem_limit` | Giảm `-parallelism` hoặc tăng `mem_limit` |

## 6. Ghi chú cho task sau (module `submission`)

| go-judge `status` | `submissions.verdict` |
|---|---|
| `Accepted` + output khớp / không khớp | `ACCEPTED` / `WRONG_ANSWER` |
| `Nonzero Exit Status` ở bước biên dịch | `COMPILATION_ERROR` |
| `Nonzero Exit Status`, `Signalled`, `Dangerous Syscall` khi chạy | `RUNTIME_ERROR` |
| `Time Limit Exceeded` | `TIME_LIMIT_EXCEEDED` |
| `Memory Limit Exceeded` | `MEMORY_LIMIT_EXCEEDED` |
| `Output Limit Exceeded` | `OUTPUT_LIMIT_EXCEEDED` |
| `Internal Error`, không gọi được go-judge | `SYSTEM_ERROR` |
| `File Error` | Phân loại theo `fileError` |

## Tham khảo

- https://github.com/criyle/go-judge
- https://docs.goj.ac/api
- https://docs.goj.ac/configuration
- https://docs.goj.ac/mount
