package com.codearena.modules.match.queue;

import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.match.exception.UnauthenticatedPlayerException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/**
 * Reads the current user from the Spring Security context.
 *
 * <p>The JWT filter of Task #7 authenticates with a {@link UserPrincipal}, whose {@code getName()} is the
 * <b>username</b>; the user id is {@link UserPrincipal#userId()} (JWT {@code sub}). Other principals (e.g.
 * {@code @WithMockUser("1")} in tests) fall back to a numeric principal name.
 */
@Component
public class CurrentUserProvider {

    private static final String ADMIN_AUTHORITY = "ROLE_ADMIN";

    public long currentUserId() {
        Authentication authentication = requireAuthentication();
        if (authentication.getPrincipal() instanceof UserPrincipal principal && principal.userId() != null) {
            return principal.userId();
        }
        try {
            return Long.parseLong(authentication.getName());
        } catch (NumberFormatException ex) {
            throw new UnauthenticatedPlayerException("Authenticated principal is not a valid user id");
        }
    }

    public boolean isAdmin() {
        return requireAuthentication().getAuthorities().stream()
                .anyMatch(authority -> ADMIN_AUTHORITY.equals(authority.getAuthority()));
    }

    private static Authentication requireAuthentication() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken) {
            throw new UnauthenticatedPlayerException("Authentication required");
        }
        return authentication;
    }
}
