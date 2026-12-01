-- Seed 17 demo problems (15 PUBLISHED across ELO 800-2000, 1 PENDING_REVIEW, 1 DRAFT).

-- 1. ELO 800 (EASY, PUBLISHED)
INSERT INTO problems (slug, title, description, input_format, output_format, constraints_text, sample_input, sample_output, editorial, difficulty, elo_difficulty, tags, time_limit_ms, memory_limit_mb, status, author_id, approved_by, approved_at)
SELECT 'sum-two-numbers', 'A + B Problem',
       'Cho hai số nguyên `a` và `b`. Hãy tính và in ra tổng `a + b`.',
       'Một dòng duy nhất chứa hai số nguyên `a` và `b` cách nhau bởi khoảng trắng.',
       'In ra một số nguyên duy nhất là `a + b`.',
       '-10^9 <= a, b <= 10^9 (chú ý kiểu 64-bit nếu cần).',
       '3 5', '8',
       'Đọc `a` và `b` theo kiểu `long long` (64-bit) rồi in ra `a + b`.',
       'EASY', 800, 'math,basics', 1000, 256, 'PUBLISHED',
       (SELECT id FROM users WHERE username = 'setter_1'),
       (SELECT id FROM users WHERE username = 'admin_1'),
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM problems WHERE slug = 'sum-two-numbers');

-- 2. ELO 850 (EASY, PUBLISHED)
INSERT INTO problems (slug, title, description, input_format, output_format, constraints_text, sample_input, sample_output, editorial, difficulty, elo_difficulty, tags, time_limit_ms, memory_limit_mb, status, author_id, approved_by, approved_at)
SELECT 'palindrome-string', 'Palindrome Check',
       'Cho một chuỗi `s` chỉ gồm các chữ cái thường ASCII. Kiểm tra xem `s` có phải chuỗi đối xứng (đọc xuôi và ngược giống nhau) hay không.',
       'Một dòng duy nhất chứa chuỗi `s`.',
       'In ra `YES` nếu `s` đối xứng, ngược lại in `NO`.',
       '1 <= |s| <= 10^5',
       'abccba', 'YES',
       'Dùng hai con trỏ `left = 0`, `right = |s| - 1` đối chiếu dần vào giữa trong O(n).',
       'EASY', 850, 'string,two-pointers', 1000, 256, 'PUBLISHED',
       (SELECT id FROM users WHERE username = 'setter_1'),
       (SELECT id FROM users WHERE username = 'admin_1'),
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM problems WHERE slug = 'palindrome-string');

-- 3. ELO 900 (EASY, PUBLISHED)
INSERT INTO problems (slug, title, description, input_format, output_format, constraints_text, sample_input, sample_output, editorial, difficulty, elo_difficulty, tags, time_limit_ms, memory_limit_mb, status, author_id, approved_by, approved_at)
SELECT 'two-sum', 'Two Sum',
       'Cho mảng số nguyên `nums` gồm `n` phần tử và số nguyên `target`. Tìm hai chỉ số `i < j` sao cho `nums[i] + nums[j] = target`. Đảm bảo có đúng một cặp nghiệm.',
       'Dòng 1: hai số nguyên `n` và `target`.' || CHR(10) || 'Dòng 2: `n` số nguyên của mảng `nums`.',
       'In ra hai chỉ số `i` và `j` (0-indexed) cách nhau bởi dấu cách.',
       '2 <= n <= 10^5, -10^9 <= nums[i], target <= 10^9',
       '4 9' || CHR(10) || '2 7 11 15', '0 1',
       'Dùng HashMap lưu giá trị đã đi qua cùng chỉ số để đạt độ phức tạp O(n).',
       'EASY', 900, 'array,hash-table', 1000, 256, 'PUBLISHED',
       (SELECT id FROM users WHERE username = 'setter_1'),
       (SELECT id FROM users WHERE username = 'admin_1'),
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM problems WHERE slug = 'two-sum');

-- 4. ELO 950 (EASY, PUBLISHED)
INSERT INTO problems (slug, title, description, input_format, output_format, constraints_text, sample_input, sample_output, editorial, difficulty, elo_difficulty, tags, time_limit_ms, memory_limit_mb, status, author_id, approved_by, approved_at)
SELECT 'binary-search', 'Binary Search',
       'Cho mảng số nguyên `a` gồm `n` phần tử đã sắp xếp tăng dần nghiêm ngặt và giá trị `x`. Hãy tìm vị trí (0-indexed) của `x` trong mảng, hoặc in `-1` nếu không tồn tại.',
       'Dòng 1: `n` và `x`.' || CHR(10) || 'Dòng 2: `n` số nguyên tăng dần.',
       'Chỉ số của `x` hoặc `-1`.',
       '1 <= n <= 10^5, -10^9 <= a[i], x <= 10^9',
       '5 7' || CHR(10) || '1 3 5 7 9', '3',
       'Áp dụng tìm kiếm nhị phân chuẩn với O(log n).',
       'EASY', 950, 'binary-search,array', 1000, 256, 'PUBLISHED',
       (SELECT id FROM users WHERE username = 'setter_1'),
       (SELECT id FROM users WHERE username = 'admin_1'),
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM problems WHERE slug = 'binary-search');

-- 5. ELO 1050 (EASY, PUBLISHED)
INSERT INTO problems (slug, title, description, input_format, output_format, constraints_text, sample_input, sample_output, editorial, difficulty, elo_difficulty, tags, time_limit_ms, memory_limit_mb, status, author_id, approved_by, approved_at)
SELECT 'valid-parentheses', 'Valid Parentheses',
       'Cho chuỗi ngoặc `s` chỉ gồm các ký tự `(`, `)`, `{`, `}`, `[`, `]`. Hãy kiểm tra chuỗi ngoặc có hợp lệ hay không.',
       'Một dòng duy nhất chứa chuỗi `s`.',
       'In ra `VALID` nếu hợp lệ, ngược lại in `INVALID`.',
       '1 <= |s| <= 10^5',
       '({[]})', 'VALID',
       'Sử dụng ngăn xếp (Stack): đẩy ngoặc mở vào stack, gặp ngoặc đóng thì khớp với đỉnh stack.',
       'EASY', 1050, 'stack,string', 1000, 256, 'PUBLISHED',
       (SELECT id FROM users WHERE username = 'setter_1'),
       (SELECT id FROM users WHERE username = 'admin_1'),
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM problems WHERE slug = 'valid-parentheses');

-- 6. ELO 1100 (EASY, DRAFT - for Setter submit-review workflow)
INSERT INTO problems (slug, title, description, input_format, output_format, constraints_text, sample_input, sample_output, editorial, difficulty, elo_difficulty, tags, time_limit_ms, memory_limit_mb, status, author_id, approved_by, approved_at)
SELECT 'count-distinct-elements', 'Count Distinct Elements',
       'Cho mảng gồm `n` số nguyên. Đếm số lượng giá trị phân biệt có trong mảng.',
       'Dòng 1: `n`.' || CHR(10) || 'Dòng 2: `n` số nguyên.',
       'Một số nguyên duy nhất là số lượng giá trị khác nhau.',
       '1 <= n <= 10^5, -10^9 <= a[i] <= 10^9',
       '6' || CHR(10) || '1 2 2 3 1 4', '4',
       'Đưa toàn bộ phần tử vào `HashSet` hoặc sắp xếp rồi đếm.',
       'EASY', 1100, 'array,hash-table', 1000, 256, 'DRAFT',
       (SELECT id FROM users WHERE username = 'setter_1'),
       NULL,
       NULL
WHERE NOT EXISTS (SELECT 1 FROM problems WHERE slug = 'count-distinct-elements');

-- 7. ELO 1150 (MEDIUM, PUBLISHED)
INSERT INTO problems (slug, title, description, input_format, output_format, constraints_text, sample_input, sample_output, editorial, difficulty, elo_difficulty, tags, time_limit_ms, memory_limit_mb, status, author_id, approved_by, approved_at)
SELECT 'maximum-subarray', 'Maximum Subarray Sum',
       'Cho mảng số nguyên `a` gồm `n` phần tử (có thể âm). Tìm tổng lớn nhất của một đoạn con liên tiếp khác rỗng.',
       'Dòng 1: `n`.' || CHR(10) || 'Dòng 2: `n` số nguyên.',
       'Tổng lớn nhất của đoạn con liên tiếp.',
       '1 <= n <= 2*10^5, -10^9 <= a[i] <= 10^9',
       '9' || CHR(10) || '-2 1 -3 4 -1 2 1 -5 4', '6',
       'Thuật toán Kadane: duy trì tổng đoạn kết thúc tại `i` trong O(n).',
       'MEDIUM', 1150, 'array,dp,greedy', 1000, 256, 'PUBLISHED',
       (SELECT id FROM users WHERE username = 'setter_1'),
       (SELECT id FROM users WHERE username = 'admin_1'),
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM problems WHERE slug = 'maximum-subarray');

-- 8. ELO 1250 (MEDIUM, PUBLISHED)
INSERT INTO problems (slug, title, description, input_format, output_format, constraints_text, sample_input, sample_output, editorial, difficulty, elo_difficulty, tags, time_limit_ms, memory_limit_mb, status, author_id, approved_by, approved_at)
SELECT 'merge-intervals', 'Merge Overlapping Intervals',
       'Cho `n` đoạn `[l, r]`. Hãy gộp tất cả các đoạn giao nhau (kể cả chạm đầu mút) và in ra danh sách các đoạn sau khi gộp theo thứ tự tăng dần.',
       'Dòng 1: `n`.' || CHR(10) || 'n dòng tiếp theo: hai số nguyên `l r`.',
       'Mỗi dòng in `l r` của đoạn sau khi gộp.',
       '1 <= n <= 10^5, 0 <= l <= r <= 10^9',
       '4' || CHR(10) || '1 3' || CHR(10) || '2 6' || CHR(10) || '8 10' || CHR(10) || '15 18',
       '1 6' || CHR(10) || '8 10' || CHR(10) || '15 18',
       'Sắp xếp các đoạn theo `l` tăng dần rồi duyệt gộp tuyến tính trong O(n log n).',
       'MEDIUM', 1250, 'array,sorting', 1500, 256, 'PUBLISHED',
       (SELECT id FROM users WHERE username = 'setter_1'),
       (SELECT id FROM users WHERE username = 'admin_1'),
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM problems WHERE slug = 'merge-intervals');

-- 9. ELO 1300 (MEDIUM, PUBLISHED)
INSERT INTO problems (slug, title, description, input_format, output_format, constraints_text, sample_input, sample_output, editorial, difficulty, elo_difficulty, tags, time_limit_ms, memory_limit_mb, status, author_id, approved_by, approved_at)
SELECT 'climbing-stairs-k-steps', 'Climbing Stairs K Steps',
       'Một cầu thang có `n` bậc. Mỗi bước bạn có thể leo từ `1` đến `k` bậc. Đếm số cách leo từ bậc `0` lên bậc `n`, lấy dư theo `10^9 + 7`.',
       'Hai số nguyên `n` và `k`.',
       'Số cách leo mod `10^9 + 7`.',
       '1 <= n <= 10^5, 1 <= k <= 100',
       '4 2', '5',
       'Quy hoạch động `dp[i] = sum(dp[i-1..i-k])`, tối ưu bằng cửa sổ trượt trong O(n).',
       'MEDIUM', 1300, 'dp,math', 1000, 256, 'PUBLISHED',
       (SELECT id FROM users WHERE username = 'setter_1'),
       (SELECT id FROM users WHERE username = 'admin_1'),
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM problems WHERE slug = 'climbing-stairs-k-steps');

-- 10. ELO 1400 (MEDIUM, PUBLISHED)
INSERT INTO problems (slug, title, description, input_format, output_format, constraints_text, sample_input, sample_output, editorial, difficulty, elo_difficulty, tags, time_limit_ms, memory_limit_mb, status, author_id, approved_by, approved_at)
SELECT 'coin-change-min', 'Minimum Coin Change',
       'Cho `n` mệnh giá xu khác nhau và số tiền mục tiêu `S`. Tìm số lượng đồng xu ít nhất để tạo thành đúng `S`, hoặc in `-1` nếu không thể.',
       'Dòng 1: `n` và `S`.' || CHR(10) || 'Dòng 2: `n` mệnh giá xu.',
       'Số đồng xu tối thiểu hoặc `-1`.',
       '1 <= n <= 100, 0 <= S <= 10^4, 1 <= coin[i] <= 10^4',
       '3 11' || CHR(10) || '1 2 5', '3',
       'DP 1 chiều `dp[x] = min(dp[x], dp[x - c] + 1)`.',
       'MEDIUM', 1400, 'dp', 1000, 256, 'PUBLISHED',
       (SELECT id FROM users WHERE username = 'setter_1'),
       (SELECT id FROM users WHERE username = 'admin_1'),
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM problems WHERE slug = 'coin-change-min');

-- 11. ELO 1500 (MEDIUM, PUBLISHED)
INSERT INTO problems (slug, title, description, input_format, output_format, constraints_text, sample_input, sample_output, editorial, difficulty, elo_difficulty, tags, time_limit_ms, memory_limit_mb, status, author_id, approved_by, approved_at)
SELECT 'shortest-path-grid', 'Shortest Path in Binary Grid',
       'Cho lưới `R x C` gồm các ký tự `.` (đi được) và `#` (tường). Tìm số bước ngắn nhất đi 4 hướng từ ô `(1, 1)` đến `(R, C)`, hoặc `-1` nếu không đi được.',
       'Dòng 1: `R` và `C`.' || CHR(10) || 'R dòng tiếp theo: mỗi dòng `C` ký tự `.` hoặc `#`.',
       'Số bước ngắn nhất hoặc `-1`.',
       '1 <= R, C <= 500',
       '3 3' || CHR(10) || '...' || CHR(10) || '.#.' || CHR(10) || '...', '4',
       'BFS từ ô `(0, 0)` theo 4 hướng trên lưới không trọng số.',
       'MEDIUM', 1500, 'bfs,graph', 1500, 256, 'PUBLISHED',
       (SELECT id FROM users WHERE username = 'setter_1'),
       (SELECT id FROM users WHERE username = 'admin_1'),
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM problems WHERE slug = 'shortest-path-grid');

-- 12. ELO 1600 (MEDIUM, PUBLISHED)
INSERT INTO problems (slug, title, description, input_format, output_format, constraints_text, sample_input, sample_output, editorial, difficulty, elo_difficulty, tags, time_limit_ms, memory_limit_mb, status, author_id, approved_by, approved_at)
SELECT 'longest-increasing-subsequence', 'Longest Increasing Subsequence',
       'Cho dãy `a` gồm `n` số nguyên. Tìm độ dài dãy con tăng nghiêm ngặt dài nhất (không nhất thiết liên tiếp).',
       'Dòng 1: `n`.' || CHR(10) || 'Dòng 2: `n` số nguyên.',
       'Độ dài LIS.',
       '1 <= n <= 2*10^5, -10^9 <= a[i] <= 10^9',
       '6' || CHR(10) || '10 9 2 5 3 7', '3',
       'Duy trì mảng `tails` kết hợp `lower_bound` (tìm kiếm nhị phân) trong O(n log n).',
       'MEDIUM', 1600, 'dp,binary-search', 1500, 256, 'PUBLISHED',
       (SELECT id FROM users WHERE username = 'setter_1'),
       (SELECT id FROM users WHERE username = 'admin_1'),
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM problems WHERE slug = 'longest-increasing-subsequence');

-- 13. ELO 1650 (MEDIUM, PUBLISHED)
INSERT INTO problems (slug, title, description, input_format, output_format, constraints_text, sample_input, sample_output, editorial, difficulty, elo_difficulty, tags, time_limit_ms, memory_limit_mb, status, author_id, approved_by, approved_at)
SELECT 'topological-sort-tasks', 'Course Schedule Feasibility',
       'Có `n` môn học đánh số từ `1..n` và `m` điều kiện tiên quyết `u v` (phải học `u` trước `v`). Kiểm tra có tồn tại lịch học hoàn thành cả `n` môn hay không.',
       'Dòng 1: `n` và `m`.' || CHR(10) || 'm dòng tiếp theo: hai số `u v`.',
       'In `POSSIBLE` nếu hoàn thành được tất cả môn, ngược lại in `IMPOSSIBLE`.',
       '1 <= n <= 10^5, 0 <= m <= 2*10^5',
       '3 2' || CHR(10) || '1 2' || CHR(10) || '2 3', 'POSSIBLE',
       'Dùng thuật toán Kahn (BFS theo bậc vào) để phát hiện chu trình trong đồ thị có hướng.',
       'MEDIUM', 1650, 'graph,topological-sort', 1500, 256, 'PUBLISHED',
       (SELECT id FROM users WHERE username = 'setter_1'),
       (SELECT id FROM users WHERE username = 'admin_1'),
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM problems WHERE slug = 'topological-sort-tasks');

-- 14. ELO 1750 (HARD, PUBLISHED)
INSERT INTO problems (slug, title, description, input_format, output_format, constraints_text, sample_input, sample_output, editorial, difficulty, elo_difficulty, tags, time_limit_ms, memory_limit_mb, status, author_id, approved_by, approved_at)
SELECT 'dijkstra-shortest-path', 'Weighted Shortest Path',
       'Cho đồ thị có hướng gồm `n` đỉnh, `m` cạnh có trọng số không âm `w`. Tìm khoảng cách ngắn nhất từ đỉnh `1` tới mọi đỉnh `1..n` (in `-1` nếu không tới được).',
       'Dòng 1: `n` và `m`.' || CHR(10) || 'm dòng tiếp theo: `u v w`.',
       'Một dòng gồm `n` số nguyên là khoảng cách ngắn nhất từ đỉnh `1`.',
       '1 <= n <= 10^5, 0 <= m <= 2*10^5, 0 <= w <= 10^9',
       '4 4' || CHR(10) || '1 2 1' || CHR(10) || '1 3 4' || CHR(10) || '2 3 2' || CHR(10) || '3 4 1', '0 1 3 4',
       'Dùng thuật toán Dijkstra với PriorityQueue trong O((n + m) log n).',
       'HARD', 1750, 'graph,shortest-path', 2000, 256, 'PUBLISHED',
       (SELECT id FROM users WHERE username = 'setter_1'),
       (SELECT id FROM users WHERE username = 'admin_1'),
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM problems WHERE slug = 'dijkstra-shortest-path');

-- 15. ELO 1850 (HARD, PUBLISHED)
INSERT INTO problems (slug, title, description, input_format, output_format, constraints_text, sample_input, sample_output, editorial, difficulty, elo_difficulty, tags, time_limit_ms, memory_limit_mb, status, author_id, approved_by, approved_at)
SELECT 'edit-distance', 'Edit Distance',
       'Cho hai chuỗi `a` và `b`. Tìm số phép biến đổi ít nhất (chèn, xóa, hoặc thay thế 1 ký tự) để biến chuỗi `a` thành chuỗi `b`.',
       'Dòng 1: chuỗi `a`.' || CHR(10) || 'Dòng 2: chuỗi `b`.',
       'Số phép biến đổi tối thiểu.',
       '1 <= |a|, |b| <= 1000',
       'horse' || CHR(10) || 'ros', '3',
       'Quy hoạch động 2 chiều `dp[i][j]` với O(|a| * |b|).',
       'HARD', 1850, 'dp,string', 1500, 256, 'PUBLISHED',
       (SELECT id FROM users WHERE username = 'setter_1'),
       (SELECT id FROM users WHERE username = 'admin_1'),
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM problems WHERE slug = 'edit-distance');

-- 16. ELO 1950 (HARD, PENDING_REVIEW - for Admin approval queue workflow)
INSERT INTO problems (slug, title, description, input_format, output_format, constraints_text, sample_input, sample_output, editorial, difficulty, elo_difficulty, tags, time_limit_ms, memory_limit_mb, status, author_id, approved_by, approved_at)
SELECT 'knapsack-01', '0/1 Knapsack',
       'Có `n` món đồ, món thứ `i` có khối lượng `w[i]` và giá trị `v[i]`. Ba lô có sức chứa tối đa `W`. Hãy chọn tập món đồ sao cho tổng khối lượng <= `W` và tổng giá trị là lớn nhất.',
       'Dòng 1: `n` và `W`.' || CHR(10) || 'n dòng tiếp theo: `w[i] v[i]`.',
       'Tổng giá trị lớn nhất đạt được.',
       '1 <= n <= 200, 1 <= W <= 10^4, 1 <= w[i] <= W, 0 <= v[i] <= 10^9',
       '3 4' || CHR(10) || '4 5' || CHR(10) || '1 2' || CHR(10) || '3 4', '6',
       'DP ba lô 1 chiều duyệt ngược trọng lượng từ `W` về `w[i]`.',
       'HARD', 1950, 'dp', 1500, 256, 'PENDING_REVIEW',
       (SELECT id FROM users WHERE username = 'setter_1'),
       NULL,
       NULL
WHERE NOT EXISTS (SELECT 1 FROM problems WHERE slug = 'knapsack-01');

-- 17. ELO 2000 (HARD, PUBLISHED)
INSERT INTO problems (slug, title, description, input_format, output_format, constraints_text, sample_input, sample_output, editorial, difficulty, elo_difficulty, tags, time_limit_ms, memory_limit_mb, status, author_id, approved_by, approved_at)
SELECT 'segment-tree-range-sum', 'Dynamic Range Sum Queries',
       'Cho mảng `a` gồm `n` phần tử và `q` truy vấn thuộc 2 loại: `1 idx val` (gán `a[idx] = val`, 1-indexed) và `2 l r` (in tổng `a[l..r]`).',
       'Dòng 1: `n` và `q`.' || CHR(10) || 'Dòng 2: `n` số nguyên ban đầu.' || CHR(10) || 'q dòng tiếp theo: mỗi dòng một truy vấn.',
       'Với mỗi truy vấn loại `2`, in kết quả trên một dòng.',
       '1 <= n, q <= 10^5, -10^9 <= a[i], val <= 10^9',
       '5 3' || CHR(10) || '1 2 3 4 5' || CHR(10) || '2 1 3' || CHR(10) || '1 2 10' || CHR(10) || '2 1 3',
       '6' || CHR(10) || '14',
       'Sử dụng Segment Tree hoặc Fenwick Tree (BIT) để cập nhật và truy vấn trong O(log n).',
       'HARD', 2000, 'segment-tree,data-structures', 2000, 256, 'PUBLISHED',
       (SELECT id FROM users WHERE username = 'setter_1'),
       (SELECT id FROM users WHERE username = 'admin_1'),
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM problems WHERE slug = 'segment-tree-range-sum');

