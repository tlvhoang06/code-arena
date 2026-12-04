# Kết quả test go-judge trên linux

> **Chưa chạy.** Điền sau khi build và test.

- Ngày test:
- Người test:
- OS / kernel (`uname -r`):
- Docker (`docker version`):
- Cgroup (`docker info --format '{{.CgroupVersion}}'`):

## Output của `python3 infra/go-judge/tests/smoke_test.py`

```text
```

## Kiểm tra tay C1 (cổng 5050 không truy cập được từ máy khác trong LAN)

- Kết quả:

```text
Sat Dec  5 06:43:41 AM +07 2026
6.14.0-27-generic
Docker 29.1.3
cgroup v2
go-judge v1.14.2 tai http://localhost:5050

PASS  F1a /run Python  
PASS  F1b /run C++17: bien dich mot lan, chay bang fileId  time=0ms memory=0MB
PASS  F1c /run Java 17: bien dich mot lan, chay bang fileId  time=64ms memory=20MB
PASS  F2  /file: upload, list, tai, dung trong /run, xoa  
PASS  E1  loi bien dich C++  
PASS  E2  loi runtime  
PASS  L1  qua thoi gian  
PASS  L2  dung 150MB (duoi gioi han 256MB) van chay duoc  
PASS  L3  dung 400MB (qua gioi han 256MB) bi chan  
PASS  L4  qua output  status=Nonzero Exit Status
PASS  L5  fork bomb bi chan, server van song  status=Nonzero Exit Status
PASS  N1  sandbox khong co mang (chi co loopback, khong ra internet)  
PASS  N2  sandbox khong toi duoc postgres va API go-judge  
PASS  S1  code nguoi dung khong chay bang root  uid=1536 gid=1536
PASS  S2  khong ghi duoc vao /usr  
PASS  S3  khong doc duoc /etc/shadow  

16/16 test dat
```
