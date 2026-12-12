# Kết quả test go-judge trên Linux

- Ngày test: 2026-12-11
- Người test: Nguyễn Gia Hưng
- OS / kernel (`uname -r`): Ubuntu 24.04.5 LTS, 6.14.0-27-generic
- Docker (`docker version`): 29.1.3
- Cgroup (`docker info --format '{{.CgroupVersion}}'`): 2

## Output của `python3 infra/go-judge/tests/smoke_test.py`

```text
go-judge v1.14.2 tai http://localhost:5050

PASS  F1a /run Python  
PASS  F1b /run C++17: bien dich mot lan, chay bang fileId  time=1ms memory=0MB
PASS  F1c /run Java 17: bien dich mot lan, chay bang fileId  time=62ms memory=19MB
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

## Kiểm tra tay C1 (cổng 5050 không truy cập được từ máy khác trong LAN)

- Kết quả: cổng chỉ publish trên `127.0.0.1`. Gọi `http://<IP-LAN>:5050/version` ngay trên máy chạy container bị từ chối kết nối (curl exit 7), gọi qua `127.0.0.1` thành công. **Chưa thử từ một máy khác trong LAN.**
