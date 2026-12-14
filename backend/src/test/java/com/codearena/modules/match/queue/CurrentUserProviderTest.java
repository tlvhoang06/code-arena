package com.codearena.modules.match.queue;

import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.match.exception.UnauthenticatedPlayerException;
import com.codearena.modules.user.UserRole;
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
    void readsUserIdFromTheJwtPrincipalWhoseNameIsTheUsername() {
        UserPrincipal principal = new UserPrincipal(7L, "coder_a", UserRole.CODER);
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities()));

        assertThat(provider.currentUserId()).isEqualTo(7L);
        assertThat(provider.isAdmin()).isFalse();
    }

    @Test
    void recognisesTheAdminRole() {
        UserPrincipal principal = new UserPrincipal(6L, "admin_1", UserRole.ADMIN);
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities()));

        assertThat(provider.isAdmin()).isTrue();
    }

    @Test
    void isAdminRequiresAuthentication() {
        assertThatThrownBy(provider::isAdmin).isInstanceOf(UnauthenticatedPlayerException.class);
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
