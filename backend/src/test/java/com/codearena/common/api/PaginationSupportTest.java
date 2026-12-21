package com.codearena.common.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;

class PaginationSupportTest {

    private static final Map<String, String> ALLOWED = Map.of(
            "id", "id",
            "eloDifficulty", "eloDifficulty",
            "createdAt", "createdAt"
    );

    @Test
    void clampsOversizedPageSizeAndAppliesDefaultOrWhitelistedSort() {
        Pageable defaultPageable = PaginationSupport.toPageable(
                0, 250, null, Sort.by(Sort.Direction.ASC, "id"), ALLOWED);
        assertThat(defaultPageable.getPageNumber()).isZero();
        assertThat(defaultPageable.getPageSize()).isEqualTo(100);
        assertThat(defaultPageable.getSort()).isEqualTo(Sort.by(Sort.Direction.ASC, "id"));

        Pageable customPageable = PaginationSupport.toPageable(
                2, 15, "eloDifficulty,desc", Sort.by(Sort.Direction.ASC, "id"), ALLOWED);
        assertThat(customPageable.getPageNumber()).isEqualTo(2);
        assertThat(customPageable.getPageSize()).isEqualTo(15);
        assertThat(customPageable.getSort()).isEqualTo(Sort.by(Sort.Direction.DESC, "eloDifficulty"));
    }

    @Test
    void rejectsNegativePageInvalidSizeOrNonWhitelistedSortWith400() {
        assertBadRequest(() -> PaginationSupport.toPageable(
                -1, 20, null, Sort.by("id"), ALLOWED));
        assertBadRequest(() -> PaginationSupport.toPageable(
                0, 0, null, Sort.by("id"), ALLOWED));
        assertBadRequest(() -> PaginationSupport.toPageable(
                0, 20, "secretField,asc", Sort.by("id"), ALLOWED));
        assertBadRequest(() -> PaginationSupport.toPageable(
                0, 20, "id,sideways", Sort.by("id"), ALLOWED));
    }

    private static void assertBadRequest(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call)
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }
}
