package com.codearena.modules.match.queue;

import com.codearena.modules.match.exception.UnauthenticatedPlayerException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/**
 * Reads the current user id from the Spring Security context.
 *
 * <p>Assumption (api-contract 1.2): the JWT filter of Task #7 authenticates with a principal name equal
 * to the JWT {@code sub} claim, i.e. the numeric {@code users.id}. The same name is the STOMP
 * {@code Principal} used by {@code /user/queue/matchmaking}.
 */
@Component
public class CurrentUserProvider {

    public long currentUserId() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken) {
            throw new UnauthenticatedPlayerException("Authentication required");
        }
        try {
            return Long.parseLong(authentication.getName());
        } catch (NumberFormatException ex) {
            throw new UnauthenticatedPlayerException("Authenticated principal is not a valid user id");
        }
    }
}
