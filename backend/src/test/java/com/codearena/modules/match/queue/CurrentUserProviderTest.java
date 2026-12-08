package com.codearena.modules.match.queue;

import com.codearena.modules.match.exception.UnauthenticatedPlayerException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContextHolder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CurrentUserProviderTest {

    private final CurrentUserProvider provider = new CurrentUserProvider();

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void readsNumericUserIdFromPrincipalName() {
        SecurityContextHolder.getContext().setAuthentication(UsernamePasswordAuthenticationToken.authenticated(
                "42", null, AuthorityUtils.createAuthorityList("ROLE_CODER")));

        assertThat(provider.currentUserId()).isEqualTo(42L);
    }

    @Test
    void rejectsMissingAuthentication() {
        assertThatThrownBy(provider::currentUserId).isInstanceOf(UnauthenticatedPlayerException.class);
    }

    @Test
    void rejectsAnonymousAuthentication() {
        SecurityContextHolder.getContext().setAuthentication(new AnonymousAuthenticationToken(
                "key", "anonymousUser", AuthorityUtils.createAuthorityList("ROLE_ANONYMOUS")));

        assertThatThrownBy(provider::currentUserId).isInstanceOf(UnauthenticatedPlayerException.class);
    }

    @Test
    void rejectsUnauthenticatedToken() {
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.unauthenticated("42", "secret"));

        assertThatThrownBy(provider::currentUserId).isInstanceOf(UnauthenticatedPlayerException.class);
    }

    @Test
    void rejectsNonNumericPrincipal() {
        SecurityContextHolder.getContext().setAuthentication(UsernamePasswordAuthenticationToken.authenticated(
                "coder_a", null, AuthorityUtils.createAuthorityList("ROLE_CODER")));

        assertThatThrownBy(provider::currentUserId)
                .isInstanceOf(UnauthenticatedPlayerException.class)
                .hasMessageContaining("not a valid user id");
    }
}
