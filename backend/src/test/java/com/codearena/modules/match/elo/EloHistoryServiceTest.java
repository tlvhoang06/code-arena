package com.codearena.modules.match.elo;

import com.codearena.common.api.ApiException;
import com.codearena.common.api.PageResponse;
import com.codearena.modules.match.elo.dto.EloHistoryItemResponse;
import com.codearena.modules.match.entity.EloHistory;
import com.codearena.modules.match.repository.EloHistoryRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * Paging rules of {@code GET /api/users/me/elo-history} (api-contract 1.4 and 7.2.6).
 */
@ExtendWith(MockitoExtension.class)
class EloHistoryServiceTest {

    private static final Instant ENDED = Instant.parse("2026-11-30T05:52:00Z");

    @Mock
    private EloHistoryRepository repository;

    private Pageable requestedPage(long userId) {
        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(repository).findByUserId(eq(userId), pageable.capture());
        return pageable.getValue();
    }

    @Test
    void mapsRowsToTheContractItems() {
        EloHistory row = EloHistory.of(1L, 42L, 1350, 1363, ENDED);
        when(repository.findByUserId(eq(1L), any())).thenAnswer(invocation ->
                new PageImpl<>(List.of(row), invocation.getArgument(1), 25));

        PageResponse<EloHistoryItemResponse> page = new EloHistoryService(repository).historyOf(1L, 0, 20, null);

        assertThat(page.content()).containsExactly(new EloHistoryItemResponse(null, 42L, 1350, 1363, 13, ENDED));
        assertThat(page.page()).isZero();
        assertThat(page.size()).isEqualTo(20);
        assertThat(page.totalElements()).isEqualTo(25);
        assertThat(page.totalPages()).isEqualTo(2);
    }

    @Test
    void newestFirstByDefaultWithAStableTieBreaker() {
        when(repository.findByUserId(eq(1L), any())).thenReturn(Page.empty());

        new EloHistoryService(repository).historyOf(1L, 0, 20, null);

        assertThat(requestedPage(1L).getSort())
                .containsExactly(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));
    }

    @Test
    void sortsByEloDeltaOnRequestAndCapsThePageSize() {
        when(repository.findByUserId(eq(1L), any())).thenReturn(Page.empty());

        new EloHistoryService(repository).historyOf(1L, 2, 500, "eloDelta,asc");

        Pageable pageable = requestedPage(1L);
        assertThat(pageable.getPageNumber()).isEqualTo(2);
        assertThat(pageable.getPageSize()).isEqualTo(100);
        assertThat(pageable.getSort()).containsExactly(Sort.Order.asc("eloDelta"), Sort.Order.desc("id"));
    }

    @Test
    void rejectsAFieldOutsideTheWhitelist() {
        EloHistoryService service = new EloHistoryService(repository);

        assertThatThrownBy(() -> service.historyOf(1L, 0, 20, "userId,desc"))
                .isInstanceOf(ApiException.class)
                .hasMessage("Unsupported sort property: userId");
        assertThatThrownBy(() -> service.historyOf(1L, -1, 20, null)).isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> service.historyOf(1L, 0, 0, null)).isInstanceOf(ApiException.class);
        verifyNoInteractions(repository);
    }
}
