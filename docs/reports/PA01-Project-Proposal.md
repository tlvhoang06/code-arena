# PROJECT PROPOSAL

## NHẬP MÔN CÔNG NGHỆ PHẦN MỀM - LỚP NMCNPM_3

**Tên dự án:** `CodeArena – Competitive Online Judge Platform`

**Nhóm:** `10`

**Lớp:** `NMCNPM_3`

**Giảng viên hướng dẫn:** `Ngô Ngọc Đăng Khoa`

**Ngày nộp:** `10/10/2026`

---

# MỤC LỤC

1. [Bảng đánh giá thành viên](#1-bảng-đánh-giá-thành-viên)
2. [Phát biểu bài toán sơ lược](#2-phát-biểu-bài-toán-sơ-lược)
   * [2.1. Bối cảnh và vấn đề](#21-bối-cảnh-và-vấn-đề)
   * [2.2. Người dùng / đối tượng liên quan (Stakeholder)](#22-người-dùng--đối-tượng-liên-quan-stakeholder)
   * [2.3. Mục tiêu của dự án](#23-mục-tiêu-của-dự-án)
   * [2.4. Giá trị dự kiến](#24-giá-trị-dự-kiến)
   * [2.5. Phạm vi sơ lược](#25-phạm-vi-sơ-lược)
   * [2.6. Môi trường hoạt động](#26-môi-trường-hoạt-động)
   * [2.7. Ràng buộc thiết kế và triển khai](#27-ràng-buộc-thiết-kế-và-triển-khai)
   * [2.8. Thuật ngữ nghiệp vụ và từ viết tắt (Glossary)](#28-thuật-ngữ-nghiệp-vụ-và-từ-viết-tắt-glossary)
   * [2.9. Bảng giả định và Phụ thuộc](#29-bảng-giả-định-và-phụ-thuộc)
   * [2.10. Tóm tắt bài toán](#210-tóm-tắt-bài-toán)
3. [Giải pháp đề xuất](#3-giải-pháp-đề-xuất)
   * [3.1. Phần mềm](#31-phần-mềm)
     * [3.1.1. Danh sách các chức năng phần mềm](#311-danh-sách-các-chức-năng-phần-mềm)
     * [3.1.2. Kiến trúc tổng thể phần mềm](#312-kiến-trúc-tổng-thể-phần-mềm)
   * [3.2. Phần cứng](#32-phần-cứng)
4. [Kế hoạch phát triển](#4-kế-hoạch-phát-triển)
   * [4.1. Phân tích yêu cầu](#41-phân-tích-yêu-cầu)
     * [4.1.1. Xác định vấn đề và phạm vi](#411-xác-định-vấn-đề-và-phạm-vi)
     * [4.1.2. Kế hoạch thu thập yêu cầu](#412-kế-hoạch-thu-thập-yêu-cầu)
     * [4.1.3. Phân tích và đặc tả yêu cầu](#413-phân-tích-và-đặc-tả-yêu-cầu)
     * [4.1.4. Đặc tả tình huống sử dụng](#414-đặc-tả-tình-huống-sử-dụng)
     * [4.1.5. Kiểm nghiệm yêu cầu & Kịch bản kiểm thử](#415-kiểm-nghiệm-yêu-cầu--kịch-bản-kiểm-thử)
     * [4.1.6. Ma trận truy vết yêu cầu](#416-ma-trận-truy-vết-yêu-cầu)
     * [4.1.7. Quy trình xử lý thay đổi yêu cầu](#417-quy-trình-xử-lý-thay-đổi-yêu-cầu)
   * [4.2. Thiết kế phần mềm](#42-thiết-kế-phần-mềm)
   * [4.3. Cài đặt (Implement) phần mềm](#43-cài-đặt-implement-phần-mềm)
   * [4.4. Kiểm thử phần mềm](#44-kiểm-thử-phần-mềm)
   * [4.5. Triển khai, bảo trì](#45-triển-khai-bảo-trì)
5. [Kế hoạch nhân sự & chi phí](#5-kế-hoạch-nhân-sự--chi-phí)
   * [5.1. Cấu trúc nhân sự](#51-cấu-trúc-nhân-sự)
   * [5.2. Phân bổ nhân sự theo giai đoạn](#52-phân-bổ-nhân-sự-theo-giai-đoạn)
   * [5.3. Chi phí dự kiến](#53-chi-phí-dự-kiến)
   * [5.4. Ghi chú về nguồn lực](#54-ghi-chú-về-nguồn-lực)

---

# 1. Bảng đánh giá thành viên

| STT | MSSV | Họ tên | % đóng góp | Chữ ký |
| --- | ---------- | ---------------------- | ---------: | ------ |
| 1 | `24120056` | `Trương Lê Vũ Hoàng (Nhóm trưởng)` | `25%` | |
| 2 | `24120127` | `Nguyễn Ngọc Quang` | `25%` | |
| 3 | `24120185` | `Nguyễn Gia Hưng` | `25%` | |
| 4 | `24120155` | `Trần Nam Việt` | `25%` | |

> **Ghi chú:** Tổng tỷ lệ đóng góp của các thành viên trong nhóm bằng 100%.

---

# 2. Phát biểu bài toán sơ lược

## 2.1. Bối cảnh và vấn đề

Các nền tảng luyện tập lập trình trực tuyến hiện hành (LeetCode, HackerRank, Codeforces...) chủ yếu tập trung vào hai mô hình truyền thống: tự giải bài tập độc lập (Practice mode) hoặc tham gia các kỳ thi quy mô lớn với thời gian cố định.

- **Vấn đề đang tồn tại:** Thiếu vắng cơ chế **thi đấu đối kháng trực tiếp (1vs1)** thời gian thực mang tính cá nhân hóa. Các hệ thống hiện tại chưa tạo ra một môi trường cạnh tranh sòng phẳng nơi hai người chơi cùng trình độ có thể nhận cùng một đề bài và so tài giải thuật trong một khoảng thời gian giới hạn.
- **Bất tiện/Hạn chế:** Việc giải bài đơn độc kéo dài dễ làm suy giảm động lực học tập của sinh viên và lập trình viên. Ngoài ra, việc chọn bài thủ công hoặc ngẫu nhiên không thích ứng với trình độ người chơi dẫn đến việc lặp lại bài toán đã giải, gây nhàm chán và thiếu thử thách.
- **Nhu cầu đột phá:** Tạo ra một phương thức thi đấu hoàn toàn mới – kết hợp **hệ thống xếp hạng ELO** (tương tự các bộ môn thể thao điện tử) cùng cơ chế ghép trận thông minh (Matchmaking). Chuyển hóa việc rèn luyện tư duy thuật toán thành các cuộc so tài kịch tính không chỉ thúc đẩy tính kỷ luật mà còn kích thích mạnh mẽ cảm giác chinh phục, hứng thú và tinh thần học hỏi liên tục.

## 2.2. Người dùng / đối tượng liên quan (Stakeholder)

| Mã STK | Đối tượng | Vai trò | Nhu cầu / Vấn đề chính | Tác động / Ảnh hưởng |
| --- | --- | --- | --- | --- |
| **STK-01** | `Người chơi (Coder)` | Người dùng cuối (Sinh viên, lập trình viên) | Cần môi trường thi đấu 1vs1 công bằng, ghép cặp theo trình độ (ELO), bộ đề đa dạng không trùng lặp và chấm điểm thời gian thực. | Duy trì lượng truy cập, tương tác thường xuyên nhằm cải thiện thứ hạng ELO và kỹ năng lập trình. |
| **STK-02** | `Người tạo đề (Problem Setter)` | Đóng góp nội dung | Cần công cụ tạo bài toán, quản lý bộ dữ liệu kiểm thử (Test Cases), thiết lập giới hạn tài nguyên (Thời gian/Bộ nhớ) và độ khó. | Đảm bảo tính phong phú, chuẩn xác và chất lượng chuyên môn của ngân hàng đề thi. |
| **STK-03** | `Ban tổ chức Contest` | Quản lý sự kiện | Cần công cụ tạo kỳ thi, quản lý danh sách thí sinh, theo dõi bảng xếp hạng (Leaderboard) theo thời gian thực. | Mở rộng quy mô cộng đồng, tạo sân chơi học thuật định kỳ cho sinh viên. |
| **STK-04** | `Quản trị viên (Admin)` | Quản trị hệ thống | Cần quản lý người dùng, xử lý vi phạm, ẩn/mở bài toán có lỗi và giám sát máy chấm (go-judge). | Đảm bảo hệ thống vận hành liên tục, an toàn bảo mật và duy trì tính minh bạch của nền tảng. |

## 2.3. Mục tiêu của dự án

### Mục tiêu tổng quát
Xây dựng nền tảng **CodeArena – Competitive Online Judge Platform** hỗ trợ luyện tập lập trình, chấm điểm mã nguồn tự động qua sandbox, tổ chức kỳ thi (Contest) và đặc biệt là hệ thống **Solo Ranked Battle (1vs1)** đối kháng theo thời gian thực với bảng xếp hạng ELO.

### Các mục tiêu cụ thể
1. **[O-01] Chấm code tự động:** Tích hợp engine chấm bài biệt lập go-judge phản hồi kết quả chính xác, nhanh chóng trong thời gian thực.
2. **[O-02] Thi đấu Solo & Ghép cặp ELO:** Xây dựng Competition Engine hỗ trợ matchmaking tìm đối thủ ngang trình độ và cập nhật chỉ số ELO minh bạch.
3. **[O-03] Lựa chọn bài tập thích ứng:** Phát triển thuật toán gợi ý bài toán phù hợp với khoảng ELO và lịch sử giải bài, hạn chế tối đa việc lặp bài.
4. **[O-04] Contest & Leaderboard:** Cung cấp tính năng quản lý contest cơ bản, ghi nhận submission và bảng xếp hạng realtime.
5. **[O-05] An toàn & Bảo mật:** Đảm bảo mã nguồn người dùng được thực thi trong môi trường sandbox an toàn, phân quyền rõ ràng giữa các nhóm tác nhân.

## 2.4. Giá trị dự kiến

- **Đối với người dùng cuối:** Chuyển đổi việc luyện tập lập trình đơn điệu thành trải nghiệm thi đấu hấp dẫn (Gamification), giúp duy trì động lực, phản xạ giải thuật và tinh thần chinh phục.
- **Đối với cộng đồng & Giáo dục:** Tạo sân chơi công bằng cho sinh viên CNTT giao lưu, cọ xát trình độ và hỗ trợ giảng viên/nhà tổ chức trong việc đánh giá năng lực lập trình thực tế.

## 2.5. Phạm vi sơ lược

### Trong phạm vi (In-Scope)
- **Quản lý tài khoản & Hồ sơ:** Đăng ký, đăng nhập, phân quyền tác nhân, xem hồ sơ cá nhân và lịch sử thi đấu.
- **Luyện tập độc lập (Practice):** Duyệt danh sách bài tập, biên soạn và nộp mã nguồn chấm tự động qua go-judge.
- **Thi đấu Solo Ranked Battle (1vs1):** Tìm trận theo ELO, thi đấu trực tiếp, xác định kết quả thắng/thua/hòa và cập nhật xếp hạng ELO.
- **Thuật toán chọn bài thích ứng:** Gợi ý bài toán theo khoảng ELO và lịch sử giải bài của 2 người chơi.
- **Turn-based Battle:** Chế độ thi đấu theo lượt với luật thời hạn lượt đơn giản.
- **Contest cơ bản & Leaderboard:** Khởi tạo contest, đăng ký tham gia, tính điểm và hiển thị bảng xếp hạng.
- **Quản lý bài toán:** Tạo bài, cập nhật testcase thủ công, thiết lập giới hạn thời gian/bộ nhớ (dành cho Admin & Setter).

### Ngoài phạm vi (Out-of-Scope)
- **Tự động sinh bộ dữ liệu kiểm thử (AI Test Generator):** Không áp dụng AI sinh testcase tự động; bộ testcase hoàn toàn do Setter chuẩn bị thủ công.
- **Thi đấu đồng đội (Team Battle) & Cây giải đấu (Tournament Bracket):** Chưa hỗ trợ đấu nhóm hoặc thi đấu loại trực tiếp nhiều vòng.
- **Chế độ khán giả (Spectator Mode) & Chat realtime:** Chưa hỗ trợ xem trực tiếp trận đấu của người khác.
- **Giám sát gian lận bằng AI & Phát hiện mã nguồn tương đồng:** Không tích hợp AI phát hiện gian lận tự động trong phiên bản MVP.

## 2.6. Môi trường hoạt động

### Phía người dùng (Client-side)
- **Nền tảng:** Web Application.
- **Trình duyệt hỗ trợ:** Google Chrome, Mozilla Firefox, Microsoft Edge, Apple Safari.
- **Thiết bị:** Máy tính xách tay (Laptop), máy tính để bàn (PC).

### Phía máy chủ (Server-side)
- **Hệ điều hành Server:** Ubuntu Linux 22.04 LTS.
- **Application Server:** Spring Boot (Embedded Tomcat Server).
- **Database Server:** PostgreSQL 15+.
- **Code Execution Sandbox:** go-judge Server chạy biệt lập trên Docker Container.
- **Web Server / Reverse Proxy:** Nginx.

## 2.7. Ràng buộc thiết kế và triển khai

| Nhóm ràng buộc | Chi tiết ràng buộc |
| --- | --- |
| **Ngôn ngữ lập trình** | Frontend: TypeScript, Backend: Java 17+ |
| **Frameworks** | Frontend: React.js, Backend: Spring Boot 3+ |
| **Cơ sở dữ liệu** | PostgreSQL |
| **Kiến trúc ứng dụng** | Modular Monolith |
| **Máy chấm mã nguồn** | go-judge API (Docker Sandbox) |
| **Chuẩn giao tiếp API** | RESTful API, JSON data format |

## 2.8. Thuật ngữ nghiệp vụ và từ viết tắt (Glossary)

| Thuật ngữ / Viết tắt | Giải nghĩa chi tiết |
| --- | --- |
| `Online Judge (OJ)` | Hệ thống tự động biên dịch, chạy và chấm điểm mã nguồn lập trình dựa trên bộ testcase chuẩn. |
| `Competitive Programming` | Bộ môn lập trình thi đấu, đòi hỏi giải quyết bài toán thuật toán tối ưu trong giới hạn tài nguyên. |
| `ELO Rating System` | Phương pháp tính toán và cập nhật điểm số trình độ tương đối giữa hai người chơi trong các trò chơi đối kháng. |
| `Matchmaking` | Tiến trình hệ thống tìm kiếm và ghép nối hai người chơi có điểm ELO xấp xỉ nhau vào cùng một trận đấu. |
| `Sandbox` | Môi trường ảo hóa cách ly hoàn toàn (Docker) dùng để thực thi mã nguồn lạ một cách an toàn. |
| `Verdict` | Kết quả đánh giá của máy chấm cho một lần nộp bài (AC, WA, TLE, MLE, CE, RE). |

## 2.9. Bảng giả định và Phụ thuộc

### 2.9.1. Bảng giả định nghiệp vụ
Bảng dưới đây ghi nhận các giả định nghiệp vụ làm cơ sở cho việc phân tích và thiết kế hệ thống:

| Mã | Chỗ đề chưa rõ | Giả định của bài làm | Ảnh hưởng đến mô hình / kịch bản |
| --- | --- | --- | --- |
| **GĐ-01** | Xử lý ra sao khi người chơi bị ngắt kết nối hoặc thoát trang khi đang trong trận đấu 1vs1? | Người chơi mất kết nối quá thời gian chờ (3 phút) sẽ bị xử thua trực tiếp; đối thủ còn lại được tính thắng. | Luồng ngoại lệ trong kịch bản SC-02 (Solo Ranked Battle); Guard chuyển trạng thái kết thúc trận. |
| **GĐ-02** | Tiêu chí phân định thắng thua khi cả hai người chơi cùng đạt Accepted trong trận Solo Ranked? | Trận đấu ưu tiên thời điểm nhận kết quả Accepted sớm hơn. Người nộp đúng trước sẽ giành chiến thắng. | Quy tắc nghiệp vụ FR-09; Luồng chính trong kịch bản SC-02. |
| **GĐ-03** | Xử lý thế nào nếu máy chấm go-judge bị nghẽn mạng hoặc phản hồi quá chậm làm treo trận đấu? | Hệ thống giới hạn chờ go-judge tối đa 15 giây/submission. Nếu quá thời gian, ghi nhận trạng thái Timeout (không báo sai Accepted). | Guard kiểm tra vòng lặp chờ kết quả trong SC-01, SC-02; NFR-07. |
| **GĐ-04** | Người chơi không thực hiện thao tác khi đến lượt trong chế độ Turn-based Battle? | Mỗi lượt có mốc thời gian quy định (10 phút). Quá thời gian mà không nộp bài sẽ tự động bị tính mất lượt hoặc xử thua. | Guard chuyển trạng thái lượt trong kịch bản SC-03; Quy tắc xử lý thời hạn. |

### 2.9.2. Phụ thuộc (Dependencies)
- **Phụ thuộc go-judge Engine:** Tính ổn định và tốc độ phản hồi kết quả của máy chấm go-judge ảnh hưởng trực tiếp đến trải nghiệm realtime của trận đấu.
- **Phụ thuộc dữ liệu Test Cases:** Tính chính xác của kết quả chấm phụ thuộc hoàn toàn vào bộ dữ liệu testcase do Problem Setter thiết lập.
- **Phụ thuộc ý thức người dùng:** Do phiên bản MVP chưa tích hợp công cụ AI chống gian lận tự động, độ trung thực của người chơi là yếu tố phụ thuộc để đảm bảo tính công bằng.

## 2.10. Tóm tắt bài toán

CodeArena là giải pháp phần mềm toàn diện nhằm hiện đại hóa hoạt động luyện tập lập trình thông qua cơ chế thi đấu đối kháng trực tiếp (1vs1 Solo Ranked Battle) và xếp hạng ELO. Bằng việc kết hợp kiến trúc Modular Monolith linh hoạt, máy chấm mã nguồn biệt lập go-judge và thuật toán chọn đề thích ứng, CodeArena giải quyết triệt để sự đơn điệu của các trang OJ truyền thống, mang lại trải nghiệm thi đấu hấp dẫn, công bằng và giàu tính tương tác cho sinh viên và cộng đồng lập trình viên.

---

# 3. Giải pháp đề xuất

## 3.1. Phần mềm

Hệ sinh thái phần mềm CodeArena được thiết kế hướng tới trải nghiệm tương tác mượt mà, công bằng và bảo mật cao. Nền tảng kết hợp giao diện Web hiện đại (React SPA), hệ thống điều phối Backend theo mô hình Modular Monolith (Spring Boot) và cụm máy chấm cô lập trên Docker (go-judge Sandbox).

### 3.1.1. Danh sách các chức năng phần mềm

Bảng câu chuyện người dùng dưới đây lý giải sự cần thiết của các chức năng sẽ thực hiện, đồng thời liệt kê danh sách các yêu cầu của phần mềm cùng các quy định liên quan:

| Nhu cầu | Yêu cầu |
| --- | --- |
| Là người dùng, tôi muốn đăng ký tài khoản và đăng nhập an toàn | Quản lý tài khoản & xác thực |
| Là người dùng, tôi muốn xem thông tin cá nhân, chỉ số ELO và lịch sử thi đấu | Quản lý hồ sơ & thống kê |
| Là người dùng, tôi muốn duyệt danh sách bài tập theo chủ đề và mức độ khó | Tra cứu & xem bài tập |
| Là người dùng, tôi muốn soạn thảo mã nguồn trực tiếp trên trình duyệt và nộp bài | Trình soạn thảo & nộp mã nguồn |
| Là người dùng, tôi muốn hệ thống chấm mã nguồn tự động và phản hồi kết quả tức thì | Chấm bài tự động qua Sandbox |
| Là người dùng, tôi muốn xem lại chi tiết lịch sử các lần nộp bài trước đó | Lịch sử nộp bài |
| Là người chơi, tôi muốn tìm trận đấu đối kháng 1vs1 và ghép với đối thủ ngang trình độ | Ghép trận 1vs1 theo ELO (Matchmaking) |
| Là người chơi, tôi muốn hệ thống tự động chọn đề bài phù hợp chưa từng giải trong các trận gần đây | Lựa chọn bài tập thích ứng |
| Là người chơi, tôi muốn trận đấu kết thúc phân định thắng thua rõ ràng ngay khi có người giải đúng trước | Phân định kết quả trận đấu |
| Là người chơi, tôi muốn điểm ELO của mình được cập nhật minh bạch ngay sau trận đấu | Tính toán & cập nhật ELO |
| Là người chơi, tôi muốn tham gia thi đấu theo lượt với thời gian quy định cho mỗi lượt | Thi đấu theo lượt (Turn-based) |
| Là người tạo đề, tôi muốn tạo bài toán mới, thiết lập giới hạn thời gian, bộ nhớ và tải lên bộ testcase | Quản lý bài toán & Testcase |
| Là ban tổ chức, tôi muốn tạo kỳ thi, thiết lập thời gian thi và chọn danh sách bài thi | Quản lý kỳ thi (Contest) |
| Là thí sinh và ban tổ chức, tôi muốn theo dõi bảng xếp hạng điểm số và thời gian nộp theo thời gian thực | Bảng xếp hạng Realtime |
| Là quản trị viên, tôi muốn khóa tài khoản gian lận và ẩn các bài toán bị lỗi | Quản trị người dùng & nội dung |
| Là người dùng, tôi muốn thời gian phản hồi giao diện không quá 2 giây | Xử lý & phản hồi nhanh |
| Là người dùng, tôi muốn mã nguồn của mình được thực thi trong môi trường cách ly an toàn | Bảo mật Sandbox |
| Là người dùng đã đăng ký, tôi muốn mật khẩu cá nhân được mã hóa an toàn không thể dò được | Bảo vệ mật khẩu |
| Là người chơi, tôi muốn nếu đối thủ ngắt kết nối quá 3 phút thì hệ thống tự động xử lý kết quả công bằng | Xử lý sự cố kết nối |

---

### 3.1.2. Kiến trúc tổng thể phần mềm

#### A. Sơ đồ kiến trúc hệ thống (Architecture Diagram)

```text
+-----------------------------------------------------------------------+
|                     TẦNG GIAO DIỆN (CLIENT LAYER)                     |
|                   React.js Single Page Application                    |
|       - Giao diện người dùng  - Trình soạn thảo Monaco Editor         |
|       - Phòng thi đấu 1vs1    - Bảng xếp hạng & Hồ sơ                 |
+-----------------------------------------------------------------------+
                                   |
                                   | HTTP REST API / Realtime Events
                                   v
+-----------------------------------------------------------------------+
|                    TẦNG ỨNG DỤNG (APPLICATION LAYER)                  |
|                       Spring Boot Backend Server                      |
|       - Quản lý tài khoản & Xác thực (JWT, RBAC)                      |
|       - Ghép trận (Matchmaking) & Tính điểm ELO                       |
|       - Quản lý đề bài & Điều phối luồng nộp bài                      |
+-----------------------------------------------------------------------+
                    |                               |
                    | Kết nối CSDL (JPA)            | Gửi mã & Nhận kết quả
                    v                               v
+-------------------------------+       +-------------------------------+
|   TẦNG DỮ LIỆU (DATA LAYER)   |       | MÁY CHẤM (EXECUTION SANDBOX)  |
|          PostgreSQL           |       |     go-judge Docker Sandbox     |
|   Lưu trữ tài khoản, đề thi,  |       |  Thực thi và chấm mã nguồn    |
|   lịch sử đấu và kết quả nộp  |       |  trong môi trường cách ly     |
+-------------------------------+       +-------------------------------+
```

#### B. Mô tả các thành phần kiến trúc

- **Tầng Giao diện (Client Layer - React SPA):** Tiếp nhận tương tác người dùng trên trình duyệt Web, hiển thị đấu trường trực tiếp và tích hợp trình soạn thảo Monaco Editor hỗ trợ viết code và nộp bài.
- **Tầng Ứng dụng (Application Layer - Spring Boot):** Máy chủ Backend đóng vai trò trung tâm điều phối toàn bộ nghiệp vụ: xác thực người dùng, thuật toán ghép trận 1vs1 theo ELO, quản lý đề bài và điều phối gửi bài chấm.
- **Tầng Dữ liệu (Data Layer - PostgreSQL):** Hệ quản trị cơ sở dữ liệu quan hệ lưu trữ bền vững và bảo đảm tính toàn vẹn cho tài khoản người dùng, ngân hàng câu hỏi, lịch sử trận đấu và kết quả các lần nộp bài.
- **Máy chấm mã nguồn (Execution Sandbox - go-judge):** Dịch vụ máy chấm độc lập triển khai trên Docker container, thực thi và chấm điểm mã nguồn an toàn trong môi trường cách ly, phản hồi kết quả đánh giá (Verdict) về Backend.

---

## 3.2. Phần cứng

Hệ thống được thiết kế hướng tới kiến trúc đám mây tinh gọn, không đòi hỏi trang thiết bị phần cứng đặc thù phía người dùng:

- **Yêu cầu Máy chủ (Server / Cloud VPS):**
  - **Cấu hình tối thiểu:** 2 vCPU, 4GB RAM, 20GB SSD lưu trữ.
  - **Cấu hình khuyến nghị:** 4 vCPU, 8GB RAM, 40GB SSD (đáp ứng tốt việc khởi chạy đồng thời Backend Spring Boot, cơ sở dữ liệu PostgreSQL và cụm Docker Sandbox go-judge trên cùng một VPS).
  - **Hệ điều hành:** Ubuntu Linux 22.04 LTS x86_64 có cài đặt sẵn Docker và Docker Compose.
- **Yêu cầu Thiết bị Phía Người dùng (Client):**
  - Thiết bị máy tính cá nhân (Desktop hoặc Laptop) có kết nối mạng Internet.
  - Trình duyệt Web hiện đại (Google Chrome, Firefox, Safari, Microsoft Edge) hỗ trợ JavaScript và WebSocket.

---

# 4. Kế hoạch phát triển

Kế hoạch phát triển phần mềm được triển khai theo các giai đoạn với các thành phẩm cụ thể như sau:

| Giai đoạn | Thời gian | Thành viên phụ trách | Thành phẩm cụ thể của từng giai đoạn |
| --- | --- | --- | --- |
| **4.1. Phân tích yêu cầu** | Tuần 1 | Cả nhóm (Trương Lê Vũ Hoàng điều phối) | Tài liệu Đặc tả yêu cầu phần mềm hoàn chỉnh (Mini-SRS). |
| **4.2. Thiết kế phần mềm** | Tuần 2 | Cả nhóm | Tài liệu Thiết kế Kiến trúc, ERD Schema, API Spec & Wireframes. |
| **4.3. Cài đặt phần mềm** | Tuần 3 – 6 | Phân công theo Module | Mã nguồn Frontend React & Backend Spring Boot tích hợp go-judge Sandbox. |
| **4.4. Kiểm thử phần mềm** | Tuần 7 | Nguyễn Ngọc Quang & Cả nhóm | Báo cáo kiểm thử (Test Report) & Danh sách sửa lỗi (Bug Fixes). |
| **4.5. Triển khai, bảo trì** | Tuần 8 | Trương Lê Vũ Hoàng & Nguyễn Gia Hưng | Bản Demo chạy trên VPS Cloud, File Docker Compose & Tài liệu hướng dẫn vận hành. |

---

## 4.1. Phân tích yêu cầu

### 4.1.1. Xác định vấn đề và phạm vi

- **Vấn đề cốt lõi:** Luyện tập thuật toán trực tuyến hiện nay thiếu tính tương tác đối kháng 1vs1 thời gian thực, dẫn đến giảm động lực học tập.
- **Phạm vi triển khai:** Giữ vững các phân hệ cốt lõi gồm Xác thực, Luyện tập, Đấu trường 1vs1 Solo Ranked ELO, Thuật toán chọn bài thích ứng, Chấm code qua go-judge Docker Sandbox và Contest cơ bản. Loại bỏ các tính năng phức tạp như tự sinh testcase bằng AI hay thi đấu đồng đội nhằm đảm bảo tính khả thi cao nhất cho phiên bản MVP.
- **Liên kết đối tượng liên quan:** Giải pháp phục vụ trực tiếp 4 nhóm Stakeholder chính: Coder (`STK-01`), Problem Setter (`STK-02`), Ban tổ chức (`STK-03`) và Admin (`STK-04`).

---

### 4.1.2. Kế hoạch thu thập yêu cầu

Nhóm kết hợp 3 phương pháp thu thập yêu cầu: **Phỏng vấn trực tiếp (In-depth Interview)**, **Khảo sát qua biểu mẫu (Questionnaire)** và **Nghiên cứu đối sánh (Benchmarking)** đối với các nền tảng OJ phổ biến.

#### A. Quy mô & Đối tượng khảo sát
- **Đối tượng:** 60 sinh viên ngành CNTT/KTPM có thói quen luyện code và 3 giảng viên/chuyên gia ra đề lập trình thi đấu.
- **Thời lượng:** Tiến hành trong Tuần 1; 20 phút cho mỗi phiên phỏng vấn cá nhân.

#### B. Hệ thống câu hỏi thu thập yêu cầu

##### 1. Bộ 5 câu hỏi mở (Open-ended Questions)
- **Q-OPEN-01:** Bạn nhận xét như thế nào về cảm giác và động lực khi tự giải bài một mình trên các trang Online Judge hiện nay?
- **Q-OPEN-02:** Theo trải nghiệm của bạn, một cuộc so tài lập trình đối kháng 1vs1 cần có những cơ chế gì để tạo cảm giác hồi hộp và công bằng nhất?
- **Q-OPEN-03:** Nếu đang thi đấu 1vs1 mà đối thủ đột ngột mất kết nối mạng, bạn kỳ vọng hệ thống xử lý ra sao?
- **Q-OPEN-04:** Theo bạn, hệ thống nên chọn đề thi đấu dựa trên những tiêu chí nào để cả hai người chơi không cảm thấy bị lệch trình độ hoặc gặp lại bài cũ?
- **Q-OPEN-05:** Bạn có đánh giá thế nào về hình thức thi đấu theo lượt (Turn-based Battle) so với thi đấu song song nộp bài cùng lúc?

##### 2. Bộ 5 câu hỏi đóng (Closed-ended Questions)
- **Q-CLOSE-01:** Thời lượng lý tưởng cho một trận đấu đối kháng Solo Ranked 1vs1 là bao lâu? *(A. 15 phút | B. 30 phút | C. 45 phút | D. 60 phút)*
- **Q-CLOSE-02:** Bạn có đồng ý việc dùng điểm xếp hạng ELO làm thước đo chính cho trình độ giải thuật không? *(A. Rất đồng ý | B. Đồng ý | C. Không ý kiến | D. Không đồng ý)*
- **Q-CLOSE-03:** Nếu cả hai đấu thủ cùng nộp bài giải đúng (Accepted), yếu tố nào nên quyết định chiến thắng? *(A. Thời điểm nộp bài đúng sớm hơn | B. Thời gian chạy code trên go-judge nhanh hơn | C. Bộ nhớ tiêu tốn ít hơn)*
- **Q-CLOSE-04:** Ngôn ngữ lập trình bạn muốn sử dụng nhất khi tham gia thi đấu đối kháng là gì? *(A. C++ | B. Java | C. Python | D. JavaScript)*
- **Q-CLOSE-05:** Bạn có muốn gặp lại bài toán mình đã từng làm trong các trận đấu xếp hạng gần đây không? *(A. Có | B. Tuyệt đối không | C. Không quan trọng)*

##### 3. Bộ 5 câu hỏi về ngoại lệ & yêu cầu phi chức năng (Exception & NFR Questions)
- **Q-NFR-01:** Bạn chấp nhận thời gian chờ tối đa cho một lần máy chấm trả về kết quả là bao nhiêu giây?
- **Q-NFR-02:** Trong trường hợp máy chấm go-judge gặp lỗi ngắt kết nối, bạn muốn hệ thống thông báo trạng thái như thế nào?
- **Q-NFR-03:** Khoảng chênh lệch ELO tối đa giữa hai người chơi trong hàng chờ ghép trận nên là bao nhiêu để không tạo ra trận đấu quá chênh lệch?
- **Q-NFR-04:** Bạn có lo ngại về việc người khác có thể xem trước mã nguồn của bạn trong lúc trận đấu 1vs1 đang diễn ra không?
- **Q-NFR-05:** Nền tảng thi đấu lập trình có bắt buộc phải hỗ trợ giao diện tối ưu trên điện thoại di động không, hay chỉ cần tập trung vào máy tính (PC/Laptop)?

---

### 4.1.3. Phân tích và đặc tả yêu cầu

#### A. Yêu cầu chức năng (Requirements Catalogue)

| ID | Loại | Nguồn | Độ ưu tiên | Phiên bản | Mô tả & Lý do | Tiêu chí kiểm chứng |
| --- | --- | --- | --- | --- | --- | --- |
| **FR-01** | Chức năng | STK-01, STK-04 | Must | 1.0 | **Đăng ký, đăng nhập & đăng xuất:** Hệ thống cho phép người dùng tạo tài khoản, đăng nhập an toàn và đăng xuất. *Lý do:* Xác thực danh tính và bảo vệ tài nguyên cá nhân. | Đăng nhập thành công trả về JWT Token; thông tin không hợp lệ bị từ chối với thông báo rõ ràng. |
| **FR-02** | Chức năng | STK-01 | Must | 1.0 | **Quản lý hồ sơ người chơi:** Cho phép người dùng xem và cập nhật thông tin cá nhân, chỉ số ELO rating, danh hiệu và lịch sử đấu. *Lý do:* Theo dõi tiến trình phát triển kỹ năng. | Trang hồ sơ hiển thị chính xác ELO hiện tại, số trận thắng/thua và danh sách các trận đã tham gia. |
| **FR-03** | Chức năng | STK-01 | Must | 1.0 | **Duyệt & xem chi tiết bài toán:** Hiển thị danh sách bài tập kèm mức độ khó, chủ đề, giới hạn thời gian/bộ nhớ và đề bài mẫu. *Lý do:* Phục vụ nhu cầu luyện tập tự do. | Người dùng mở được trang chi tiết bài toán, xem được ràng buộc và ví dụ input/output mẫu. |
| **FR-04** | Chức năng | STK-01 | Must | 1.0 | **Biên soạn & nộp mã nguồn:** Cung cấp trình soạn thảo code trực tuyến hỗ trợ nhiều ngôn ngữ (C++, Java, Python) và nút nộp bài. *Lý do:* Thực thi và kiểm tra lời giải. | Hệ thống nhận mã nguồn, tạo bản ghi submission với trạng thái `Queued` và gửi tới máy chấm. |
| **FR-05** | Chức năng | STK-01, STK-04 | Must | 1.0 | **Chấm bài tự động qua go-judge:** Gửi submission tới go-judge sandbox và nhận lại kết quả chấm (Accepted, Wrong Answer, TLE...). *Lý do:* Đảm bảo tính khách quan và an toàn khi chạy code. | Kết quả từ go-judge được ghi nhận chính xác vào cơ sở dữ liệu và hiển thị lên giao diện người dùng. |
| **FR-06** | Chức năng | STK-01 | Should | 1.0 | **Xem lịch sử nộp bài (Submission History):** Cho phép xem danh sách các lần nộp bài trước đó kèm thời gian, ngôn ngữ và kết quả chấm. *Lý do:* Giúp người chơi xem lại lời giải cũ để cải thiện. | Hiển thị bảng lịch sử nộp bài phân trang, click xem được chi tiết mã nguồn đã nộp. |
| **FR-07** | Chức năng | STK-01 | Must | 1.0 | **Tìm trận Solo Ranked Battle (Matchmaking):** Đưa người chơi vào hàng chờ và ghép 2 người có chỉ số ELO xấp xỉ nhau vào một phòng đấu. *Lý do:* Tạo cuộc thi đấu 1vs1 sòng phẳng. | Hai người chơi có ELO lệch nhau không quá khoảng quy định được đưa vào cùng một trận đấu 1vs1. |
| **FR-08** | Chức năng | STK-01 | Must | 1.0 | **Quản lý vòng đời trận đấu (Match Lifecycle):** Điều phối các trạng thái trận đấu: `Matching` -> `Ready` -> `In-Progress` -> `Finished` / `Cancelled`. *Lý do:* Đảm bảo tính toàn vẹn của trận đấu. | Trạng thái trận chuyển đổi đúng quy trình; không cho phép chốt kết quả hai lần cho một trận đấu. |
| **FR-09** | Chức năng | STK-01 | Must | 1.0 | **Xác định kết quả trận đấu:** Đánh giá thắng/thua/hòa dựa trên thời điểm nộp đúng bài toán hoặc hết thời gian làm bài. *Lý do:* Phân định kết quả minh bạch cho 2 đối thủ. | Người có bài Accepted sớm hơn được ghi nhận Thắng; ngắt kết nối quá 3 phút bị tính Thua. |
| **FR-10** | Chức năng | STK-01 | Must | 1.0 | **Cập nhật điểm ELO sau trận Ranked:** Tính toán và cập nhật chỉ số ELO cho hai người chơi ngay sau khi trận đấu Ranked kết thúc. *Lý do:* Phản ánh chính xác trình độ người chơi. | Điểm ELO của người thắng tăng, người thua giảm đúng theo công thức ELO; chế độ Practice không đổi ELO. |
| **FR-11** | Chức năng | STK-01 | Must | 1.0 | **Lựa chọn bài toán thích ứng (Adaptive Selection):** Tự động chọn bài toán thi đấu nằm trong khoảng độ khó ELO của hai người và tránh bài trùng. *Lý do:* Tránh lặp đề và giữ tính bất ngờ. | Bài toán được chọn chưa từng xuất hiện trong lịch sử đối đầu gần đây của cả 2 người chơi. |
| **FR-12** | Chức năng | STK-01 | Should | 1.0 | **Thi đấu theo lượt (Turn-based Battle):** Hỗ trợ chế độ thi đấu thay phiên nộp bài theo mốc thời hạn lượt quy định. *Lý do:* Đa dạng hóa hình thức thi đấu. | Chuyển lượt đúng thứ tự; tự động xử lý khi một bên hết thời gian lượt mà không nộp bài. |
| **FR-13** | Chức năng | STK-03, STK-01 | Should | 1.0 | **Tạo & quản lý Contest:** Cho phép Ban tổ chức khởi tạo kỳ thi, thiết lập thời gian bắt đầu/kết thúc và danh sách bài thi. *Lý do:* Tổ chức các giải đấu tập thể. | Contest được khởi tạo thành công; thí sinh đăng ký xem được danh sách bài thi đúng thời điểm mở đề. |
| **FR-14** | Chức năng | STK-01, STK-03 | Must | 1.0 | **Bảng xếp hạng (Leaderboard):** Xếp hạng người chơi theo điểm ELO toàn hệ thống và xếp hạng thí sinh trong từng contest. *Lý do:* Tôn vinh thành tích người chơi. | Bảng xếp hạng cập nhật realtime, sắp xếp đúng thứ tự từ cao xuống thấp theo ELO hoặc điểm contest. |
| **FR-15** | Chức năng | STK-02, STK-04 | Must | 1.0 | **Quản lý bài toán & Test Cases:** Cho phép Problem Setter tạo/sửa đề bài, giới hạn tài nguyên và upload tập testcase kiểm thử. *Lý do:* Xây dựng ngân hàng đề thi. | Bài toán mới kèm bộ testcase tải lên thành công và chỉ xuất hiện công khai sau khi được phê duyệt. |
| **FR-16** | Chức năng | STK-04 | Must | 1.0 | **Quản trị người dùng & bài viết:** Admin có quyền khóa/mở tài khoản vi phạm, ẩn các bài toán bị lỗi. *Lý do:* Duy trì trật tự và chất lượng hệ thống. | Tài khoản bị khóa không thể đăng nhập; bài toán bị ẩn không xuất hiện trong danh sách luyện tập/thi đấu. |
| **FR-17** | Chức năng | STK-01, STK-04 | Must | 1.0 | **Xử lý sự cố máy chấm:** Hiển thị thông báo lỗi rõ ràng khi máy chấm bị nghẽn hoặc quá thời hạn (Timeout). *Lý do:* Tránh treo hệ thống hoặc báo nhầm kết quả. | Khi go-judge ngắt kết nối, hệ thống chuyển submission sang trạng thái `System Error`, không báo nhầm Accepted. |
| **FR-18** | Chức năng | STK-03, STK-01 | Should | 1.0 | **Theo dõi thời gian Contest:** Đếm ngược thời gian làm bài contest; tự động khóa quyền nộp bài khi hết giờ. *Lý do:* Đảm bảo tính chính xác của thời gian thi. | Mọi nộp bài sau mốc thời gian kết thúc contest bị từ chối tính điểm vào bảng xếp hạng chính thức. |

#### B. Yêu cầu phi chức năng (Non-functional Requirements)

| ID | Nhóm Yêu cầu | Yêu cầu Kỹ thuật | Tiêu chí Kiểm chứng |
| --- | --- | --- | --- |
| **NFR-01** | Hiệu năng (Performance) | Thời gian phản hồi giao diện danh sách bài toán và hồ sơ cá nhân phải nhanh chóng. | Thời gian phản hồi (Response Time) p95 < 2.0 giây với 100 người dùng truy cập đồng thời. |
| **NFR-02** | Hiệu năng (Performance) | Tiến trình chấm bài xử lý bất đồng bộ, không làm nghẽn luồng xử lý chính của Web Server. | API nộp bài trả về ngay lập tức mã Submission ID; tiến trình chấm chạy ngầm và báo kết quả qua polling/WebSocket. |
| **NFR-03** | Bảo mật (Security) | Mã nguồn của người dùng phải được thực thi trong môi trường sandbox biệt lập hoàn toàn. | go-judge chạy trong Docker Container bị hạn chế quyền truy cập Network và File System máy chủ. |
| **NFR-04** | Bảo mật (Security) | Xác thực và phân quyền nghiêm ngặt theo vai trò (RBAC) sử dụng JWT. | Người dùng thường gọi API của Admin (như khóa tài khoản) bị từ chối ngay với mã lỗi `403 Forbidden`. |
| **NFR-05** | Bảo mật (Security) | Mật khẩu người dùng phải được mã hóa an toàn trước khi lưu trữ vào cơ sở dữ liệu. | Mật khẩu được băm bằng thuật toán BCrypt (Salt factor >= 10); không lưu plain-text. |
| **NFR-06** | Toàn vẹn dữ liệu (Integrity) | Điểm ELO và kết quả trận đấu phải đảm bảo tính bất biến (Idempotency), không bị cập nhật lặp. | Sử dụng Database Transaction; một trận đấu đã chốt kết quả sẽ từ chối mọi yêu cầu cập nhật ELO thứ hai. |
| **NFR-07** | Độ tin cậy (Reliability) | Hệ thống xử lý ngoại lệ có kiểm soát khi dịch vụ go-judge gặp sự cố ngắt kết nối. | Hệ thống không bị sụp đổ (crash); tự động thử lại (retry) tối đa 3 lần hoặc thông báo lỗi thân thiện. |
| **NFR-08** | Khả dụng (Usability) | Giao diện người dùng trực quan, hiển thị rõ ràng trạng thái thi đấu và đếm ngược thời gian. | Người chơi mới có thể tìm trận đấu Solo 1vs1 trong vòng tối đa 3 lượt nhấp chuột. |
| **NFR-09** | Khả bảo trì (Maintainability) | Mã nguồn Backend tổ chức theo kiến trúc Modular Monolith chuẩn mực. | Chia tách rõ ràng giữa các module: `User`, `Problem`, `Submission`, `Match`, `Contest`. |
| **NFR-10** | Khả kiểm thử (Testability) | Các thuật toán cốt lõi (Tính ELO, Matchmaking, Chọn bài thích ứng) phải có Unit Test độc lập. | Bộ mã nguồn đạt tỷ lệ bao phủ kiểm thử (Code Coverage) tối thiểu 70% đối với các lớp Service nghiệp vụ. |
| **NFR-11** | Tính tương thích (Compatibility) | Giao diện Web hiển thị tốt trên các trình duyệt desktop phổ biến hiện nay. | Hiển thị chuẩn xác, không vỡ khung hình trên Chrome, Edge, Firefox, Safari ở độ phân giải Full HD. |
| **NFR-12** | Khả năng triển khai (Deployability) | Hệ thống có thể khởi chạy dễ dàng thông qua công cụ đóng gói container. | Cung cấp file `docker-compose.yml` khởi chạy trọn gói Backend, Database và go-judge chỉ bằng 1 lệnh. |

---

### 4.1.4. Đặc tả tình huống sử dụng

#### SC-01 · Luyện tập và nộp bài (Practice & Submission)
- **Tác nhân chính:** Người chơi (`STK-01`).
- **Tiền điều kiện:** Người chơi đã đăng nhập tài khoản hợp lệ và truy cập vào danh sách bài tập.
- **Kích hoạt:** Người chơi chọn một bài toán và bấm nút "Submit Solution" (Nộp bài).
- **Luồng chính:**
  1. Người chơi chọn ngôn ngữ lập trình (C++, Java, Python) và dán/viết mã nguồn vào IDE.
  2. Người chơi nhấn nút **Submit**.
  3. Hệ thống kiểm tra cú pháp cơ bản và tạo bản ghi Submission với trạng thái `Queued`.
  4. Backend chuyển giao mã nguồn và ID bộ testcase tương ứng sang go-judge Sandbox.
  5. go-judge thực thi mã nguồn với từng testcase và trả về kết quả (Verdict, Execution Time, Memory Used).
  6. Backend lưu kết quả chấm vào cơ sở dữ liệu và chuyển trạng thái Submission thành `Completed`.
  7. Giao diện người dùng tự động cập nhật và hiển thị kết quả chấm (Accepted / Wrong Answer...).
- **Luồng thay thế / Ngoại lệ:**
  - *3a. Mã nguồn trống hoặc vượt quá dung lượng cho phép:* Hệ thống thông báo lỗi ngay tại Client và không gửi bài.
  - *5a. Lỗi biên dịch (Compile Error):* go-judge trả về thông điệp lỗi biên dịch; hệ thống hiển thị chi tiết log lỗi cho người chơi sửa.
  - *5b. go-judge bị quá tải / ngắt kết nối (GĐ-03):* Sau 15 giây không nhận được phản hồi, hệ thống chuyển Submission sang `System Error` và cho phép nộp lại.
- **Hậu điều kiện:** Kết quả nộp bài được lưu trữ vào lịch sử; chế độ luyện tập không làm thay đổi chỉ số ELO của người chơi.

#### SC-02 · Solo Ranked Battle (Ghép trận và thi đấu 1vs1)
- **Tác nhân chính:** Hai người chơi (`STK-01`).
- **Tiền điều kiện:** Cả hai người chơi đã đăng nhập, ở trạng thái rảnh (không trong trận khác) và có điểm ELO.
- **Kích hoạt:** Người chơi nhấn nút **Find Ranked Match** (Tìm trận xếp hạng).
- **Luồng chính:**
  1. Hệ thống đưa người chơi vào hàng chờ Matchmaking Queue.
  2. Thuật toán Matchmaking quét hàng chờ, tìm kiếm đối thủ có khoảng ELO lệch nhau không quá `±100` điểm (nới rộng dần theo thời gian chờ).
  3. Khi tìm thấy đối thủ phù hợp, hệ thống tạo phòng đấu (Match), khởi tạo trạng thái `Ready`.
  4. Thuật toán **Adaptive Problem Selection** tự động chọn một bài toán phù hợp với mức ELO trung bình và chưa nằm trong lịch sử đối đầu của 2 người.
  5. Trận đấu bắt đầu (trạng thái `In-Progress`), hệ thống hiển thị đề bài và đồng hồ đếm ngược thời gian (vd: 30 phút).
  6. Hai người chơi tiến hành giải bài và nộp mã nguồn thời gian thực.
  7. Người chơi A nộp đúng bài toán trước (nhận `Accepted`).
  8. Hệ thống xác định Người chơi A Thắng, Người chơi B Thua, chốt trạng thái trận đấu thành `Finished`.
  9. Competition Engine tính toán lại ELO và cập nhật chỉ số mới cho cả hai người chơi.
- **Luồng thay thế / Ngoại lệ:**
  - *1a. Người chơi hủy hàng chờ:* Hệ thống rút người chơi khỏi Queue và dừng tìm trận.
  - *7a. Cả hai cùng nộp đúng:* Hệ thống so sánh thời gian nộp (GĐ-02); ai nhận `Accepted` ở mốc thời gian sớm hơn sẽ thắng.
  - *7b. Hết giờ mà không ai giải đúng:* Trận đấu kết thúc với kết quả Hòa (Draw); ELO điều chỉnh nhẹ theo chênh lệch ban đầu.
  - *7c. Một người chơi bị mất kết nối quá 3 phút (GĐ-01):* Hệ thống kích hoạt xử thua do ngắt kết nối; đối thủ còn lại được tính Thắng.
  - *7d. Một người chơi thoát khỏi tab đang được giám sát (GĐ-01):* Hệ thống cảnh báo và yêu cầu quay lại; nếu không phản hồi trong 30 giây, xử lý như mất kết nối.
- **Hậu điều kiện:** Lịch sử trận đấu được lưu lại; điểm ELO được cập nhật duy nhất một lần (chống lặp Idempotency).

#### SC-03 · Thi đấu theo lượt (Turn-based Battle)
- **Tác nhân chính:** Hai người chơi (`STK-01`).
- **Tiền điều kiện:** Hai người chơi đã được ghép nối vào phòng thi đấu Turn-based.
- **Kích hoạt:** Trận đấu Turn-based được khởi tạo thành công.
- **Luồng chính:**
  1. Hệ thống xác định ngẫu nhiên thứ tự lượt đi (Lượt 1: Người chơi A, Lượt 2: Người chơi B) và kích hoạt thời hạn lượt (vd: 10 phút/lượt).
  2. Người chơi A nghiên cứu đề bài, biên soạn và gửi submission trong thời gian lượt của mình.
  3. Hệ thống chấm điểm bài nộp của A, ghi nhận kết quả lượt và chuyển lượt sang cho Người chơi B.
  4. Người chơi B thực hiện lượt làm bài tương tự.
  5. Trận đấu diễn ra qua các lượt cho đến khi đạt điều kiện thắng hoặc hết tổng số lượt quy định.
  6. Hệ thống tổng hợp kết quả lượt, công bố người chiến thắng chung cuộc và cập nhật lịch sử.
- **Luồng thay thế / Ngoại lệ:**
  - *3a. Người chơi không nộp bài khi hết giờ lượt (GĐ-04):* Hệ thống tự động đánh dấu người chơi bỏ lượt và chuyển sang cho đối thủ. Nếu bỏ lượt 2 lần liên tiếp, tự động xử thua.
  - *3b. Nếu người chơi nộp bài sai định dạng hoặc vượt quá giới hạn tài nguyên:* Hệ thống thông báo lỗi và yêu cầu nộp lại trong thời gian lượt còn lại.
  - *5a. Cả hai người chơi đều bỏ lượt liên tiếp:* Trận đấu kết thúc với kết quả Hòa (Draw).
- **Hậu điều kiện:** Ghi nhận lịch sử từng lượt đấu và cập nhật trạng thái kết thúc trận.

#### SC-04 · Tạo và tham gia Contest
- **Tác nhân chính:** Ban tổ chức / Setter (`STK-03`) và Người chơi (`STK-01`).
- **Tiền điều kiện:** Ban tổ chức có quyền tạo contest; Người chơi có tài khoản hợp lệ.
- **Kích hoạt:** Ban tổ chức nhấn "Create Contest" hoặc Người chơi nhấn "Register Contest".
- **Luồng chính:**
  1. Ban tổ chức nhập thông tin contest (Tên, Mô tả, Thời gian bắt đầu/kết thúc, Danh sách bài thi).
  2. Hệ thống lưu và công bố contest ở trạng thái `Upcoming`.
  3. Người chơi đăng ký tham gia contest trước thời điểm mở đề.
  4. Đến thời gian bắt đầu, hệ thống chuyển contest sang `Active` và cho phép thí sinh mở danh sách bài thi.
  5. Thí sinh giải bài và nộp mã nguồn. Hệ thống chấm điểm và cập nhật Bảng xếp hạng Contest (Leaderboard) theo thời gian thực.
  6. Đến thời gian kết thúc, contest tự động khóa (trạng thái `Closed`); hệ thống công bố bảng xếp hạng chung cuộc.
- **Luồng thay thế / Ngoại lệ:**
  - *5a. Nộp bài sau thời gian kết thúc:* Hệ thống từ chối ghi nhận điểm cho contest (FR-18).
  - *5b. Thí sinh thoát khỏi tab đang được giám sát (GĐ-01):* Hệ thống cảnh báo và yêu cầu quay lại; nếu không phản hồi trong 30 giây, xử lý như mất kết nối.
- **Hậu điều kiện:** Kết quả contest và thứ hạng của thí sinh được lưu trữ vĩnh viễn.

#### SC-05 · Quản lý bài toán và Test Cases
- **Tác nhân chính:** Problem Setter (`STK-02`) và Admin (`STK-04`).
- **Tiền điều kiện:** Tác nhân đã đăng nhập bằng tài khoản có quyền Setter/Admin.
- **Kích hoạt:** Tác nhân chọn "Add New Problem" (Thêm bài toán mới).
- **Luồng chính:**
  1. Tác nhân nhập thông tin bài toán: Tên bài, Mô tả, Ví dụ mẫu (Input/Output), Độ khó ELO ước tính, Chủ đề.
  2. Tác nhân thiết lập giới hạn tài nguyên (Time Limit: ms, Memory Limit: MB).
  3. Tác nhân upload file chứa các bộ dữ liệu kiểm thử (Input files & Output files).
  4. Hệ thống kiểm tra định dạng tập tin testcase và lưu vào hệ thống lưu trữ an toàn.
  5. Tác nhân gửi yêu cầu phê duyệt. Admin duyệt bài toán và chuyển trạng thái bài thành `Published`.
- **Luồng thay thế / Ngoại lệ:**
  - *3a. File testcase sai định dạng hoặc thiếu file output:* Hệ thống báo lỗi và yêu cầu tải lại.
  - *5a. Bài toán bị phát hiện có lỗi sau khi xuất bản:* Admin chuyển trạng thái bài thành `Hidden` (FR-16) để sửa chữa mà không làm mất lịch sử các lần nộp cũ.
- **Hậu điều kiện:** Bài toán hợp lệ sẵn sàng đưa vào ngân hàng đề cho Practice, Ranked Battle và Contest.

---

### 4.1.5. Kiểm nghiệm yêu cầu & Kịch bản kiểm thử

#### A. Báo cáo đồng duyệt yêu cầu (Peer Review Report)
Nhóm đã tiến hành kiểm nghiệm chéo đặc tả yêu cầu và ghi nhận **08 vấn đề trọng yếu**, kèm quyết định xử lý kỹ thuật:

| Mã issue | Yêu cầu liên quan | Nội dung phát hiện qua Peer Review | Đánh giá & Phân tích tác động | Quyết định xử lý |
| --- | --- | --- | --- | --- |
| **PR-01** | FR-09, GĐ-02 | Chưa rõ tiêu chí phân định thắng thua khi 2 người chơi cùng nhận kết quả Accepted trong trận Solo 1vs1. | Thiếu tiêu chí phân định gây mâu thuẫn khi chốt trận và cập nhật ELO. | **Đã sửa:** Bổ sung giả định GĐ-02, người có mốc thời gian Accepted sớm hơn sẽ Thắng. |
| **PR-02** | FR-10, NFR-06 | Nguy cơ gọi API cập nhật ELO hai lần cho cùng một trận đấu đã kết thúc. | Làm sai lệch điểm ELO nghiêm trọng của người chơi do lỗi trùng lặp. | **Đã sửa:** Bổ sung ràng buộc Idempotency và Transaction lock trong DB đối với API chốt trận. |
| **PR-03** | FR-07, NFR-01 | Thời gian chờ ghép trận (Matchmaking) bị treo vô hạn nếu không có đối thủ cùng khoảng ELO. | Gây trải nghiệm xấu cho người chơi khi ít người truy cập. | **Đã sửa:** Bổ sung cơ chế nới rộng biên độ ELO `+50` điểm sau mỗi 15 giây chờ trong hàng queue. |
| **PR-04** | FR-05, NFR-07 | Không quy định thời gian chờ tối đa (Timeout) khi gọi dịch vụ chấm code go-judge. | Nếu go-judge đơ, tiến trình backend bị treo làm kiệt huệ Connection Pool. | **Đã sửa:** Đặt giới hạn Timeout 15s cho request sang go-judge; trả về trạng thái `System Error`. |
| **PR-05** | FR-11 | Chưa có quy tắc loại trừ bài toán đã giải gần đây trong thuật toán chọn bài thích ứng. | Người chơi gặp lại bài cũ sẽ có lợi thế bất công. | **Đã sửa:** Bổ sung điều kiện lọc loại trừ các bài toán thuộc 10 trận gần nhất của cả 2 người. |
| **PR-06** | FR-01, NFR-04 | Thiếu yêu cầu phân quyền chi tiết cho việc quản lý bài toán và duyệt testcase. | Người chơi thường có thể gọi API sửa đề bài của Setter. | **Đã sửa:** Áp dụng phân quyền Spring Security RBAC; kiểm tra quyền Setter/Admin trước khi thực thi. |
| **PR-07** | SC-03, GĐ-04 | Chưa làm rõ hệ quả khi người chơi bỏ lượt quá thời gian trong chế độ Turn-based. | Trận đấu bị nghẽn không thể tiếp tục lượt tiếp theo. | **Đã sửa:** Bổ sung giả định GĐ-04; hết 10 phút tự động mất lượt, bỏ lượt 2 lần xử thua trực tiếp. |
| **PR-08** | NFR-03 | Quyền hạn chạy code trong môi trường Docker sandbox chưa được thắt chặt. | Mã nguồn độc hại có thể đọc file hệ thống hoặc tấn công mạng nội bộ Server. | **Đã sửa:** Cấu hình Docker container go-judge tắt quyền root, giới hạn RAM 256MB và cấm truy cập Net. |

#### B. Kịch bản kiểm thử (Test Scenarios)

| Mã Test Case | Requirement ID | Tên Kịch bản Kiểm thử | Các bước thực hiện (Test Steps) | Kết quả mong đợi (Expected Output) | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| **TC-01** | FR-05, NFR-03 | Kiểm thử nộp bài giải đúng (Accepted) qua go-judge Sandbox | 1. Chọn bài "Two Sum".<br>2. Nhập code C++ chuẩn.<br>3. Nhấn Submit. | Trạng thái chuyển `Queued` -> `Completed`. Verdict hiển thị `Accepted`, thời gian & bộ nhớ hợp lệ. | **PASSED** |
| **TC-02** | FR-05, NFR-07 | Kiểm thử xử lý lỗi biên dịch (Compile Error) | 1. Nhập mã nguồn C++ cố tình thiếu dấu `;`.<br>2. Nhấn Submit. | Verdict hiển thị `Compile Error`. Hiển thị chính xác đoạn log lỗi biên dịch từ g++. | **PASSED** |
| **TC-03** | FR-07, FR-08 | Kiểm thử tìm trận Solo 1vs1 thành công | 1. User A (ELO 1200) bấm Find Match.<br>2. User B (ELO 1230) bấm Find Match. | Hệ thống ghép A và B vào cùng phòng đấu, chọn 1 bài ELO ~1200, chuyển trạng thái `In-Progress`. | **PASSED** |
| **TC-04** | FR-09, FR-10 | Kiểm thử chốt kết quả và cập nhật ELO khi có người thắng | 1. Trong trận đấu, User A nộp đúng ở phút thứ 5.<br>2. User B chưa làm xong. | User A thắng. ELO User A tăng (+16), ELO User B giảm (-16). Trạng thái trận thành `Finished`. | **PASSED** |
| **TC-05** | FR-10, NFR-06 | Kiểm thử tính bất biến (Idempotency) của API cập nhật ELO | 1. Gửi 2 request cập nhật ELO đồng thời cho 1 trận đấu đã `Finished`. | Request 1 thành công. Request 2 bị từ chối với lỗi `400 Bad Request / Match already completed`. | **PASSED** |
| **TC-06** | FR-17, NFR-07 | Kiểm thử ngắt kết nối dịch vụ go-judge (Timeout handling) | 1. Tắt container go-judge.<br>2. User nhấn Submit bài làm. | Request ngắt sau 15s. Giao diện báo `System Error: Judge Service Unavailable`, không crash server. | **PASSED** |

---

### 4.1.6. Ma trận truy vết yêu cầu (Traceability Matrix)

Ma trận truy vết đảm bảo tính liên kết xuyên suốt từ Nhu cầu Stakeholder đến Yêu cầu kỹ thuật, Kịch bản sử dụng, Kịch bản kiểm thử và Quản lý thay đổi:

| Nhu cầu Stakeholder | Requirement ID | Scenario ID | Test Case ID | Change Request ID |
| --- | --- | --- | --- | --- |
| **STK-01:** Xác thực & Quản lý hồ sơ | FR-01, FR-02, NFR-04, NFR-05 | SC-01 | TC-01 | — |
| **STK-01:** Luyện tập & Chấm code tự động | FR-03, FR-04, FR-05, FR-06, NFR-02, NFR-03 | SC-01 | TC-01, TC-02 | — |
| **STK-01:** Thi đấu Solo 1vs1 & Xếp hạng ELO | FR-07, FR-08, FR-09, FR-10, FR-11, NFR-06 | SC-02 | TC-03, TC-04, TC-05 | — |
| **STK-01:** Thi đấu theo lượt (Turn-based) | FR-12 | SC-03 | — | — |
| **STK-03:** Tổ chức Contest & Leaderboard | FR-13, FR-14, FR-18 | SC-04 | — | — |
| **STK-02, STK-04:** Quản lý bài toán & Testcase | FR-15, FR-16, NFR-09 | SC-05 | — | — |
| **STK-01, STK-04:** Xử lý sự cố máy chấm & Khả năng vận hành | FR-17, NFR-01, NFR-07, NFR-10, NFR-12 | SC-01, SC-02 | TC-06 | — |
| **STK-01:** Thi đấu phòng riêng & Mời đối thủ (Mở rộng) | FR-19 (Mới) | SC-06 (Mới) | TC-07 (Mới) | **CR-01** |

---

### 4.1.7. Quy trình xử lý thay đổi yêu cầu

#### A. Thông tin yêu cầu thay đổi (CR-01)
- **Mã yêu cầu thay đổi:** `CR-01`
- **Tên thay đổi:** **Chế độ thi đấu Phòng riêng (Private Room Battle) và Mời đối thủ trực tiếp.**
- **Lý do thay đổi:** Khảo sát người dùng cho thấy nhu cầu lớn về việc hai bạn học muốn thách đấu trực tiếp với nhau theo phòng riêng thay vì ghép trận ngẫu nhiên theo hàng chờ ELO.

```text
+-----------------------------------------------------------------------+
|                    CHANGE REQUEST ANALYSIS LOG (CR-01)                |
+-----------------------------------------------------------------------+
| 1. Yêu cầu bổ sung:  FR-19 (Thi đấu phòng riêng & Mời đối thủ)       |
| 2. Scenario bổ sung: SC-06 (Khởi tạo phòng đấu riêng & Tạo Mã Room)   |
| 3. Test Case mới:    TC-07 (Kiểm thử tham gia phòng qua Room Code)   |
| 4. Schema DB đổi:    Thêm bảng `private_rooms` và cột `room_code`    |
| 5. Ma trận truy vết: Đã cập nhật truy vết từ STK-01 -> FR-19 -> SC-06 |
+-----------------------------------------------------------------------+
```

#### B. Đánh giá tác động của CR-01
1. **Tác động đến Yêu cầu:** Bổ sung yêu cầu chức năng mới **FR-19: Thi đấu phòng riêng (Custom Private Room)**. Người dùng có thể tạo phòng, nhận mã Room Code (6 ký tự) và gửi cho bạn bè để vào đấu trực tiếp (có thể chọn Ranked hoặc Unranked).
2. **Tác động đến Scenario:** Bổ sung kịch bản sử dụng **SC-06: Tạo và tham gia phòng đấu riêng qua Mã Room**.
3. **Tác động đến Cơ sở dữ liệu:** Thêm bảng `private_rooms` lưu thông tin chủ phòng, mã phòng, cài đặt thời gian và danh sách người tham gia.
4. **Tác động đến Test Case:** Bổ sung test case **TC-07: Kiểm thử tham gia phòng đấu bằng mã Room Code hợp lệ/không hợp lệ**.
5. **Rủi ro mới phát sinh & Biện pháp kiểm soát:**
   - *Rủi ro 1:* Người chơi lợi dụng phòng riêng Ranked để cố tình "cày điểm" ELO gian lận -> *Giải pháp:* Phòng riêng mặc định ở chế độ Unranked (không tính ELO) trừ khi có xác nhận đặc biệt.
   - *Rủi ro 2:* Mã phòng bị rò rỉ cho người lạ -> *Giải pháp:* Chủ phòng có quyền Đuổi (Kick) người lạ ra khỏi phòng.
   - *Rủi ro 3:* Phòng riêng bị bỏ hoang gây lãng phí bộ nhớ Server -> *Giải pháp:* Tự động dọn dẹp và xóa phòng sau 15 phút không có hoạt động.

---

## 4.2. Thiết kế phần mềm

- **Thiết kế kiến trúc hệ thống:** Cụ thể hóa ranh giới các module trong mô hình Modular Monolith (`Auth`, `Problem`, `Submission`, `Match`, `Contest`).
- **Thiết kế cơ sở dữ liệu:** Xây dựng sơ đồ thực thể mối quan hệ (ERD) và định nghĩa lược đồ (Schema) trên PostgreSQL bao gồm các bảng `users`, `problems`, `test_cases`, `submissions`, `matches`, `contests`.
- **Thiết kế giao tiếp API:** Chuẩn hóa đặc tả API RESTful (JSON Payload, HTTP Status Codes) và thiết lập cơ chế Polling/WebSocket phục vụ cập nhật trạng thái trận đấu.
- **Thiết kế trải nghiệm người dùng (UI/UX):** Xây dựng Wireframe và Prototype chi tiết cho các màn hình then chốt: Đấu trường 1vs1, Phòng làm bài (Monaco Editor), Danh sách bài tập và Bảng xếp hạng.

---

## 4.3. Cài đặt (Implement) phần mềm

- **Quy trình quản lý mã nguồn:** Áp dụng GitFlow trên GitHub, kiểm soát chất lượng qua nhánh Feature Branch và bắt buộc Pull Request Review tối thiểu 1 thành viên duyệt trước khi merge vào nhánh `main`.
- **Phát triển Backend:** Xây dựng trên Spring Boot 3+ với Java 17, áp dụng mô hình Layered Architecture (Controller, Service, Repository) kết hợp Spring Security và JWT.
- **Tích hợp Sandbox:** Cấu hình Docker Client trong Backend để giao tiếp với go-judge API, quản lý hàng đợi chấm bài bất đồng bộ.
- **Phát triển Frontend:** Hiện thực giao diện trên React.js, tích hợp trình soạn thảo Monaco Editor và các tiện ích trực quan hóa dữ liệu.

---

## 4.4. Kiểm thử phần mềm

- **Unit Testing:** Kiểm thử đơn vị tập trung vào các hàm tính ELO, thuật toán Matchmaking và giải thuật chọn bài thích ứng (sử dụng JUnit 5 và Mockito) với mục tiêu Code Coverage trên 70%.
- **Integration Testing:** Kiểm thử tích hợp giữa tầng Controller, tầng Service và cơ sở dữ liệu PostgreSQL.
- **End-to-End (E2E) Testing:** Kiểm thử toàn diện hành trình người dùng: Đăng ký -> Tìm trận 1vs1 -> Nộp bài -> Nhận kết quả từ go-judge -> Kiểm tra cập nhật điểm ELO trên Leaderboard.

---

## 4.5. Triển khai, bảo trì

- **Đóng gói ứng dụng:** Xây dựng file `Dockerfile` cho Backend và Frontend, cấu hình `docker-compose.yml` để khởi động đồng bộ toàn bộ hạ tầng (Frontend, Backend, PostgreSQL, go-judge).
- **Môi trường Demo:** Triển khai trên máy chủ VPS Ubuntu Linux, cấu hình Nginx làm Reverse Proxy và kích hoạt chứng chỉ SSL.
- **Kế hoạch bảo trì:** Xây dựng tài liệu hướng dẫn vận hành (README), thiết lập script sao lưu tự động cơ sở dữ liệu hàng ngày.

---

# 5. Kế hoạch nhân sự & chi phí

## 5.1. Cấu trúc nhân sự

| STT | Thành viên | Vai trò chính | Trách nhiệm cụ thể trong đồ án |
| --- | --- | --- | --- |
| 1 | **Trương Lê Vũ Hoàng** | Trưởng nhóm, phụ trách Backend Core & Cơ sở dữ liệu | - Quản lý tiến độ chung của nhóm và điều phối các giai đoạn phát triển đồ án.<br>- Thiết kế cơ sở dữ liệu PostgreSQL (ERD, Schema) và bảo đảm tính toàn vẹn dữ liệu.<br>- Xây dựng Module Xác thực (Auth), Quản lý người dùng (User) và phân quyền (Admin, Setter, Coder).<br>- **Phụ trách Problem & Backend Leaderboard Module:** Hiện thực các API CRUD bài toán, upload & lưu trữ bộ testcase, kiểm duyệt đề bài giữa Setter–Admin, và xây dựng Backend Leaderboard Realtime (Global ELO & Contest).<br>- Hỗ trợ giao diện Frontend quản trị (Admin/Setter UI) và đóng gói triển khai Docker/VPS. |
| 2 | **Nguyễn Ngọc Quang** | Phụ trách Frontend chính & Kiểm thử | - Xây dựng giao diện ứng dụng Web (React SPA) và tích hợp trình soạn thảo Monaco Editor.<br>- **Phụ trách Practice UI & Flow:** Thiết kế toàn bộ giao diện và luồng luyện tập tự do (bộ lọc bài tập theo độ khó/chủ đề, màn hình làm bài, nộp code và xem lịch sử nộp bài Submission History kèm Verdict).<br>- Hiện thực giao diện phòng đấu 1vs1 thời gian thực và phòng riêng (Private Room); phối hợp cùng Hưng (Contest/Leaderboard UI) và Việt (Turn-based UI) để cân bằng tải Frontend.<br>- Phụ trách kiểm thử: Thiết kế và thực hiện kiểm thử giao diện, kiểm thử End-to-End (E2E Testing từ TC-01 đến TC-07) và soạn các kịch bản kiểm thử. |
| 3 | **Nguyễn Gia Hưng** | Phụ trách Máy chấm (go-judge Engine), Contest & Kiểm thử tích hợp BE | - Cấu hình và tích hợp máy chấm Docker `go-judge` (`criyle/go-judge` — thay thế Judge0, 1 container nhẹ, hỗ trợ native cgroup v2 trên Windows WSL2 & Ubuntu 22.04+, compile 1 lần chạy nhiều testcase), xây dựng luồng gửi bài chấm bất đồng bộ (Submission Pipeline) và bảo đảm môi trường Sandbox an toàn.<br>- **Phụ trách Contest & Giao diện Bảng xếp hạng:** Xây dựng Backend & Frontend tổ chức kỳ thi (thời gian thi, bài thi, công thức tính điểm) và giao diện Frontend Leaderboard (Global & Contest).<br>- Phụ trách kiểm thử tích hợp Backend (Auth, User, Problem CRUD & Testcase trên PostgreSQL) và kiểm thử tải (Load Test) máy chấm `go-judge`, xử lý tình huống quá tải/timeout. |
| 4 | **Trần Nam Việt** | Phụ trách Hệ thống thi đấu (Competition Engine) | - Xây dựng hàng chờ tìm trận (Matchmaking Queue) kết nối hai người chơi theo khoảng ELO và thuật toán chọn bài thích ứng (Adaptive Selection).<br>- Xây dựng công thức tính toán và cập nhật điểm xếp hạng ELO sau mỗi trận đấu kết thúc.<br>- **Phụ trách Turn-based Battle:** Thiết kế cơ chế chuyển lượt đấu, đồng hồ đếm ngược từng lượt (10 phút/lượt), cơ chế tự động xử thua khi bỏ lượt và giao diện Frontend Turn-based Battle.<br>- **Phụ trách Private Room Battle (CR-01):** Hiện thực tính năng tạo phòng đấu riêng, sinh và xác thực mã phòng (Room Code 6 ký tự), cơ chế mời đối thủ trực tiếp và quản lý phòng. |

## 5.2. Phân bổ nhân sự theo giai đoạn

| Giai đoạn phát triển | Trương Lê Vũ Hoàng | Nguyễn Ngọc Quang | Nguyễn Gia Hưng | Trần Nam Việt |
| --- | --- | --- | --- | --- |
| **Phân tích yêu cầu** | Lập kế hoạch nhóm, khảo sát nhu cầu cơ sở dữ liệu & quy trình quản trị | Khảo sát trải nghiệm người dùng (Practice UI/UX), soạn kịch bản kiểm thử | Khảo sát máy chấm go-judge Sandbox, cơ chế tổ chức Contest & Leaderboard | Khảo sát quy tắc ghép trận ELO, chế độ Turn-based & Phòng riêng (CR-01) |
| **Thiết kế phần mềm** | Thiết kế ERD cơ sở dữ liệu PostgreSQL, Schema Problem/Testcase & API Auth | Thiết kế giao diện (Wireframe/Mockup) cho Practice Flow, Match Room, Private Room | Thiết kế cơ chế giao tiếp go-judge Adapter, kiến trúc & UI Contest, Leaderboard | Thiết kế State Machine cho trận đấu 1vs1, Turn-based Flow (BE+UI) & Logic Private Room |
| **Cài đặt (Implementation)** | Lập trình Backend: Module Auth, User, Problem (CRUD, Upload testcase & Duyệt đề), Backend Leaderboard Realtime & Admin/Setter UI | Lập trình Frontend: Giao diện Practice (Monaco Editor, History), UI 1vs1 & Private Room | Lập trình luồng nộp bài (Submission Pipeline), tích hợp go-judge, Contest (BE+FE) & Leaderboard UI | Lập trình Backend: Matchmaking Queue ELO, Engine 1vs1, Turn-based Battle (BE+FE), Private Room (CR-01) |
| **Kiểm thử (Testing)** | Kiểm thử đóng gói triển khai, rà soát bảo mật và xác minh luồng Leaderboard Realtime | Kiểm thử toàn diện End-to-End (TC-01..TC-07), kiểm thử luồng luyện tập & Bug Triage | Kiểm thử tích hợp (Integration Test) API Auth, User, Problem CRUD & Testcase trên PostgreSQL; kiểm thử tải (Load Test) máy chấm go-judge | Kiểm thử đơn vị (Unit Test) công thức ELO, kiểm thử kịch bản Turn-based & Private Room (TC-07) |
| **Triển khai & Vận hành** | Cấu hình máy chủ cơ sở dữ liệu PostgreSQL, sao lưu dữ liệu và điều phối chung | Đóng gói Frontend, viết tài liệu hướng dẫn sử dụng (README) và chuẩn bị kịch bản Demo | Cấu hình Docker Compose cho go-judge, tối ưu cấu hình Sandbox trên VPS | Chuẩn bị dữ liệu mẫu (Seed Data) cho trận đấu 1vs1, giải thuật chọn bài và mã phòng |

## 5.3. Chi phí dự kiến

| STT | Hạng mục tài nguyên | Số lượng | Đơn giá ước tính | Thành tiền (3 tháng) | Ghi chú vận hành |
| --- | --- | ---: | ---: | ---: | --- |
| 1 | VPS Cloud Server (4 vCPU, 8GB RAM) | 01 Server | ~$20 / tháng | ~$60 (1.500.000 VNĐ) | Chạy Backend, DB & Docker go-judge. |
| 2 | Tên miền (Domain `.com` / `.tech`) | 01 Domain | ~$10 / năm | ~$10 (250.000 VNĐ) | Phục vụ kết nối Demo chính thức. |
| 3 | Công cụ phát triển & Công cụ chấm | — | $0 | $0 | Tận dụng phần mềm mã nguồn mở & GitHub. |
| **TỔNG**| **TỔNG CHI PHÍ DỰ KIẾN** | | | **~$70 (~1.750.000 VNĐ)**| **Có thể tận dụng gói tài trợ sinh viên.** |

## 5.4. Ghi chú về nguồn lực

Dự án ưu tiên tận dụng tối đa các gói hỗ trợ phát triển dành cho sinh viên:
- **GitHub Student Developer Pack:** Tận dụng AWS Cloud Credit hoặc DigitalOcean Credit miễn phí để duy trì VPS thử nghiệm mà không phát sinh chi phí thực tế.
- **go-judge Open-Source (`criyle/go-judge`):** Triển khai 1 container Docker nhẹ, hỗ trợ native cgroup v2, tối ưu tài nguyên VPS và dễ chạy trên cả Windows WSL2 lẫn Ubuntu 22.04+.

