package com.codearena.modules.submission.problem;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

// Named explicitly: the match module has a class with the same simple name, so the default bean name collides.
@Repository("submissionProblemCatalog")
class JdbcProblemCatalog implements ProblemCatalog {

    private final JdbcTemplate jdbc;

    JdbcProblemCatalog(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public boolean isPublished(long problemId) {
        Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM problems WHERE id = ? AND status = 'PUBLISHED'", Integer.class, problemId);
        return count != null && count > 0;
    }

    @Override
    public Optional<JudgeProblem> findProblem(long problemId) {
        return jdbc.query(
                "SELECT id, time_limit_ms, memory_limit_mb FROM problems WHERE id = ?",
                (rs, row) -> new JudgeProblem(
                        rs.getLong("id"), rs.getInt("time_limit_ms"), rs.getInt("memory_limit_mb")),
                problemId
        ).stream().findFirst();
    }

    @Override
    public List<JudgeTestCase> findTestCases(long problemId) {
        return jdbc.query(
                "SELECT order_index, input_data, expected_output FROM test_cases "
                        + "WHERE problem_id = ? ORDER BY order_index",
                (rs, row) -> new JudgeTestCase(
                        rs.getInt("order_index"), rs.getString("input_data"), rs.getString("expected_output")),
                problemId
        );
    }
}
