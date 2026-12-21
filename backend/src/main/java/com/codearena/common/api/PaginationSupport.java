package com.codearena.common.api;

import java.util.Locale;
import java.util.Map;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

/**
 * Validates standard {@code page}, {@code size}, and {@code sort} query parameters against
 * an endpoint-specific field whitelist per {@code docs/api-contract.md} section 1.4.
 */
public final class PaginationSupport {

    public static final int DEFAULT_PAGE = 0;
    public static final int DEFAULT_SIZE = 20;
    public static final int MAX_SIZE = 100;

    private PaginationSupport() {
    }

    public static Pageable toPageable(
            int page,
            int size,
            String sortParam,
            Sort defaultSort,
            Map<String, String> allowedSortProperties
    ) {
        if (page < 0) {
            throw ApiException.badRequest("Page index must not be negative");
        }
        if (size < 1) {
            throw ApiException.badRequest("Page size must be at least 1");
        }
        int clampedSize = Math.min(size, MAX_SIZE);
        Sort sort = parseSort(sortParam, defaultSort, allowedSortProperties);
        return PageRequest.of(page, clampedSize, sort);
    }

    static Sort parseSort(
            String sortParam,
            Sort defaultSort,
            Map<String, String> allowedSortProperties
    ) {
        if (sortParam == null || sortParam.isBlank()) {
            return defaultSort;
        }

        String[] parts = sortParam.split(",", -1);
        if (parts.length > 2) {
            throw ApiException.badRequest("Unsupported sort property: " + sortParam);
        }

        String requestedProperty = parts[0].trim();
        String mappedColumn = allowedSortProperties.get(requestedProperty);
        if (mappedColumn == null) {
            throw ApiException.badRequest("Unsupported sort property: " + requestedProperty);
        }

        Sort.Direction direction = Sort.Direction.ASC;
        if (parts.length == 2) {
            String rawDirection = parts[1].trim().toLowerCase(Locale.ROOT);
            if ("desc".equals(rawDirection)) {
                direction = Sort.Direction.DESC;
            } else if (!"asc".equals(rawDirection)) {
                throw ApiException.badRequest("Unsupported sort property: " + sortParam);
            }
        }

        return Sort.by(direction, mappedColumn);
    }
}
