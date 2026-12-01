-- Seed public (is_sample = true) and hidden (is_sample = false) test cases for all 17 problems.

-- 1. sum-two-numbers
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 1, '3 5', '8', TRUE, 10 FROM problems p
WHERE p.slug = 'sum-two-numbers' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 1);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 2, '-10 25', '15', FALSE, 30 FROM problems p
WHERE p.slug = 'sum-two-numbers' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 2);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 3, '1000000000 1000000000', '2000000000', FALSE, 30 FROM problems p
WHERE p.slug = 'sum-two-numbers' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 3);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 4, '0 0', '0', FALSE, 30 FROM problems p
WHERE p.slug = 'sum-two-numbers' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 4);

-- 2. palindrome-string
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 1, 'abccba', 'YES', TRUE, 10 FROM problems p
WHERE p.slug = 'palindrome-string' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 1);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 2, 'racecar', 'YES', FALSE, 30 FROM problems p
WHERE p.slug = 'palindrome-string' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 2);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 3, 'hello', 'NO', FALSE, 30 FROM problems p
WHERE p.slug = 'palindrome-string' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 3);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 4, 'a', 'YES', FALSE, 30 FROM problems p
WHERE p.slug = 'palindrome-string' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 4);

-- 3. two-sum
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 1, '4 9' || CHR(10) || '2 7 11 15', '0 1', TRUE, 10 FROM problems p
WHERE p.slug = 'two-sum' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 1);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 2, '3 6' || CHR(10) || '3 2 4', '1 2', FALSE, 30 FROM problems p
WHERE p.slug = 'two-sum' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 2);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 3, '2 6' || CHR(10) || '3 3', '0 1', FALSE, 30 FROM problems p
WHERE p.slug = 'two-sum' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 3);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 4, '5 0' || CHR(10) || '-3 4 3 90 1', '0 2', FALSE, 30 FROM problems p
WHERE p.slug = 'two-sum' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 4);

-- 4. binary-search
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 1, '5 7' || CHR(10) || '1 3 5 7 9', '3', TRUE, 10 FROM problems p
WHERE p.slug = 'binary-search' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 1);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 2, '5 4' || CHR(10) || '1 3 5 7 9', '-1', FALSE, 30 FROM problems p
WHERE p.slug = 'binary-search' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 2);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 3, '1 10' || CHR(10) || '10', '0', FALSE, 30 FROM problems p
WHERE p.slug = 'binary-search' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 3);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 4, '4 1' || CHR(10) || '1 2 3 4', '0', FALSE, 30 FROM problems p
WHERE p.slug = 'binary-search' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 4);

-- 5. valid-parentheses
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 1, '({[]})', 'VALID', TRUE, 10 FROM problems p
WHERE p.slug = 'valid-parentheses' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 1);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 2, '()[]{}', 'VALID', FALSE, 30 FROM problems p
WHERE p.slug = 'valid-parentheses' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 2);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 3, '([)]', 'INVALID', FALSE, 30 FROM problems p
WHERE p.slug = 'valid-parentheses' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 3);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 4, '(((', 'INVALID', FALSE, 30 FROM problems p
WHERE p.slug = 'valid-parentheses' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 4);

-- 6. count-distinct-elements
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 1, '6' || CHR(10) || '1 2 2 3 1 4', '4', TRUE, 20 FROM problems p
WHERE p.slug = 'count-distinct-elements' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 1);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 2, '4' || CHR(10) || '5 5 5 5', '1', FALSE, 40 FROM problems p
WHERE p.slug = 'count-distinct-elements' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 2);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 3, '5' || CHR(10) || '-1 0 1 -1 2', '4', FALSE, 40 FROM problems p
WHERE p.slug = 'count-distinct-elements' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 3);

-- 7. maximum-subarray
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 1, '9' || CHR(10) || '-2 1 -3 4 -1 2 1 -5 4', '6', TRUE, 10 FROM problems p
WHERE p.slug = 'maximum-subarray' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 1);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 2, '1' || CHR(10) || '-5', '-5', FALSE, 30 FROM problems p
WHERE p.slug = 'maximum-subarray' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 2);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 3, '5' || CHR(10) || '5 4 -1 7 8', '23', FALSE, 30 FROM problems p
WHERE p.slug = 'maximum-subarray' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 3);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 4, '4' || CHR(10) || '-3 -1 -2 -4', '-1', FALSE, 30 FROM problems p
WHERE p.slug = 'maximum-subarray' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 4);

-- 8. merge-intervals
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 1, '4' || CHR(10) || '1 3' || CHR(10) || '2 6' || CHR(10) || '8 10' || CHR(10) || '15 18', '1 6' || CHR(10) || '8 10' || CHR(10) || '15 18', TRUE, 20 FROM problems p
WHERE p.slug = 'merge-intervals' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 1);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 2, '2' || CHR(10) || '1 4' || CHR(10) || '4 5', '1 5', FALSE, 40 FROM problems p
WHERE p.slug = 'merge-intervals' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 2);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 3, '3' || CHR(10) || '6 8' || CHR(10) || '1 9' || CHR(10) || '2 4', '1 9', FALSE, 40 FROM problems p
WHERE p.slug = 'merge-intervals' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 3);

-- 9. climbing-stairs-k-steps
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 1, '4 2', '5', TRUE, 10 FROM problems p
WHERE p.slug = 'climbing-stairs-k-steps' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 1);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 2, '3 3', '4', FALSE, 30 FROM problems p
WHERE p.slug = 'climbing-stairs-k-steps' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 2);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 3, '5 1', '1', FALSE, 30 FROM problems p
WHERE p.slug = 'climbing-stairs-k-steps' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 3);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 4, '5 2', '8', FALSE, 30 FROM problems p
WHERE p.slug = 'climbing-stairs-k-steps' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 4);

-- 10. coin-change-min
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 1, '3 11' || CHR(10) || '1 2 5', '3', TRUE, 10 FROM problems p
WHERE p.slug = 'coin-change-min' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 1);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 2, '1 3' || CHR(10) || '2', '-1', FALSE, 30 FROM problems p
WHERE p.slug = 'coin-change-min' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 2);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 3, '2 0' || CHR(10) || '1 5', '0', FALSE, 30 FROM problems p
WHERE p.slug = 'coin-change-min' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 3);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 4, '3 6' || CHR(10) || '1 3 4', '2', FALSE, 30 FROM problems p
WHERE p.slug = 'coin-change-min' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 4);

-- 11. shortest-path-grid
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 1, '3 3' || CHR(10) || '...' || CHR(10) || '.#.' || CHR(10) || '...', '4', TRUE, 10 FROM problems p
WHERE p.slug = 'shortest-path-grid' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 1);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 2, '2 2' || CHR(10) || '.#' || CHR(10) || '#.', '-1', FALSE, 30 FROM problems p
WHERE p.slug = 'shortest-path-grid' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 2);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 3, '1 1' || CHR(10) || '.', '0', FALSE, 30 FROM problems p
WHERE p.slug = 'shortest-path-grid' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 3);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 4, '2 3' || CHR(10) || '...' || CHR(10) || '#..', '3', FALSE, 30 FROM problems p
WHERE p.slug = 'shortest-path-grid' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 4);

-- 12. longest-increasing-subsequence
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 1, '6' || CHR(10) || '10 9 2 5 3 7', '3', TRUE, 10 FROM problems p
WHERE p.slug = 'longest-increasing-subsequence' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 1);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 2, '5' || CHR(10) || '5 4 3 2 1', '1', FALSE, 30 FROM problems p
WHERE p.slug = 'longest-increasing-subsequence' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 2);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 3, '4' || CHR(10) || '1 2 3 4', '4', FALSE, 30 FROM problems p
WHERE p.slug = 'longest-increasing-subsequence' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 3);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 4, '4' || CHR(10) || '2 2 2 2', '1', FALSE, 30 FROM problems p
WHERE p.slug = 'longest-increasing-subsequence' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 4);

-- 13. topological-sort-tasks
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 1, '3 2' || CHR(10) || '1 2' || CHR(10) || '2 3', 'POSSIBLE', TRUE, 10 FROM problems p
WHERE p.slug = 'topological-sort-tasks' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 1);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 2, '2 2' || CHR(10) || '1 2' || CHR(10) || '2 1', 'IMPOSSIBLE', FALSE, 30 FROM problems p
WHERE p.slug = 'topological-sort-tasks' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 2);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 3, '4 0', 'POSSIBLE', FALSE, 30 FROM problems p
WHERE p.slug = 'topological-sort-tasks' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 3);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 4, '4 3' || CHR(10) || '1 2' || CHR(10) || '2 3' || CHR(10) || '3 1', 'IMPOSSIBLE', FALSE, 30 FROM problems p
WHERE p.slug = 'topological-sort-tasks' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 4);

-- 14. dijkstra-shortest-path
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 1, '4 4' || CHR(10) || '1 2 1' || CHR(10) || '1 3 4' || CHR(10) || '2 3 2' || CHR(10) || '3 4 1', '0 1 3 4', TRUE, 20 FROM problems p
WHERE p.slug = 'dijkstra-shortest-path' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 1);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 2, '3 1' || CHR(10) || '1 2 5', '0 5 -1', FALSE, 40 FROM problems p
WHERE p.slug = 'dijkstra-shortest-path' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 2);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 3, '2 2' || CHR(10) || '1 2 10' || CHR(10) || '1 2 3', '0 3', FALSE, 40 FROM problems p
WHERE p.slug = 'dijkstra-shortest-path' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 3);

-- 15. edit-distance
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 1, 'horse' || CHR(10) || 'ros', '3', TRUE, 20 FROM problems p
WHERE p.slug = 'edit-distance' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 1);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 2, 'intention' || CHR(10) || 'execution', '5', FALSE, 40 FROM problems p
WHERE p.slug = 'edit-distance' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 2);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 3, 'abc' || CHR(10) || 'abc', '0', FALSE, 40 FROM problems p
WHERE p.slug = 'edit-distance' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 3);

-- 16. knapsack-01
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 1, '3 4' || CHR(10) || '4 5' || CHR(10) || '1 2' || CHR(10) || '3 4', '6', TRUE, 20 FROM problems p
WHERE p.slug = 'knapsack-01' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 1);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 2, '3 3' || CHR(10) || '4 10' || CHR(10) || '5 20' || CHR(10) || '6 30', '0', FALSE, 40 FROM problems p
WHERE p.slug = 'knapsack-01' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 2);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 3, '4 7' || CHR(10) || '1 1' || CHR(10) || '3 4' || CHR(10) || '4 5' || CHR(10) || '5 7', '9', FALSE, 40 FROM problems p
WHERE p.slug = 'knapsack-01' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 3);

-- 17. segment-tree-range-sum
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 1, '5 3' || CHR(10) || '1 2 3 4 5' || CHR(10) || '2 1 3' || CHR(10) || '1 2 10' || CHR(10) || '2 1 3', '6' || CHR(10) || '14', TRUE, 20 FROM problems p
WHERE p.slug = 'segment-tree-range-sum' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 1);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 2, '3 3' || CHR(10) || '-5 5 -5' || CHR(10) || '2 1 3' || CHR(10) || '1 1 5' || CHR(10) || '2 1 2', '-5' || CHR(10) || '10', FALSE, 40 FROM problems p
WHERE p.slug = 'segment-tree-range-sum' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 2);
INSERT INTO test_cases (problem_id, order_index, input_data, expected_output, is_sample, points)
SELECT p.id, 3, '1 2' || CHR(10) || '7' || CHR(10) || '1 1 -3' || CHR(10) || '2 1 1', '-3', FALSE, 40 FROM problems p
WHERE p.slug = 'segment-tree-range-sum' AND NOT EXISTS (SELECT 1 FROM test_cases tc WHERE tc.problem_id = p.id AND tc.order_index = 3);

