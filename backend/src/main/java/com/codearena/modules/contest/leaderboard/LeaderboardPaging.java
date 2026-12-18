package com.codearena.modules.contest.leaderboard;

import com.codearena.common.api.PageResponse;
import com.codearena.common.api.PaginationSupport;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import java.util.List;
import java.util.Map;
import java.util.function.BiFunction;

/**
 * Shared pagination validation and page construction for fixed-order leaderboard endpoints.
 */
final class LeaderboardPaging {

    static final int DEFAULT_PAGE_SIZE = 50;

    private LeaderboardPaging() {
    }

    static Pageable toPageable(int page, int size) {
        return PaginationSupport.toPageable(page, size, null, Sort.unsorted(), Map.of());
    }

    static <T> PageResponse<T> fetchPage(
            int page,
            int size,
            long totalElements,
            BiFunction<Integer, Long, List<T>> pageFetcher
    ) {
        Pageable pageable = toPageable(page, size);
        int clampedSize = pageable.getPageSize();
        long offset = pageable.getOffset();

        List<T> content = (totalElements == 0 || offset >= totalElements)
                ? List.of()
                : pageFetcher.apply(clampedSize, offset);

        int totalPages = totalElements == 0 ? 0 : Math.toIntExact((totalElements + clampedSize - 1) / clampedSize);
        return new PageResponse<>(content, pageable.getPageNumber(), clampedSize, totalElements, totalPages);
    }
}
