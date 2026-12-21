package com.codearena.modules.match.elo;

import com.codearena.common.api.PageResponse;
import com.codearena.common.api.PaginationSupport;
import com.codearena.modules.match.elo.dto.EloHistoryItemResponse;
import com.codearena.modules.match.repository.EloHistoryRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

/**
 * Read side of {@code elo_history}: a player's own ELO history (api-contract 7.2.6).
 */
@Service
public class EloHistoryService {

    /** Sort whitelist of api-contract 1.4: JSON field name → entity property. */
    static final Map<String, String> SORTABLE_FIELDS = Map.of(
            "createdAt", "createdAt",
            "eloDelta", "eloDelta"
    );

    static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "createdAt");

    // Rows of equal createdAt/eloDelta keep a fixed order, so a page never repeats or skips one.
    private static final Sort TIE_BREAKER = Sort.by(Sort.Direction.DESC, "id");

    private final EloHistoryRepository eloHistoryRepository;

    public EloHistoryService(EloHistoryRepository eloHistoryRepository) {
        this.eloHistoryRepository = eloHistoryRepository;
    }

    /**
     * @throws com.codearena.common.api.ApiException 400 for {@code page < 0}, {@code size < 1}, or a sort
     *         outside the whitelist ({@code "Unsupported sort property: <name>"}); {@code size > 100} is
     *         capped at 100
     */
    @Transactional(readOnly = true)
    public PageResponse<EloHistoryItemResponse> historyOf(long userId, int page, int size, String sort) {
        Pageable requested = PaginationSupport.toPageable(page, size, sort, DEFAULT_SORT, SORTABLE_FIELDS);
        Pageable pageable = PageRequest.of(requested.getPageNumber(), requested.getPageSize(),
                requested.getSort().and(TIE_BREAKER));
        return PageResponse.from(eloHistoryRepository.findByUserId(userId, pageable)
                .map(EloHistoryItemResponse::from));
    }
}
