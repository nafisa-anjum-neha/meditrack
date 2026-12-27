package com.meditrack.security;

import com.meditrack.common.ApiException;
import com.meditrack.user.Role;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

public final class SecurityUtils {

    private SecurityUtils() {}

    public static CurrentUser currentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof CurrentUser principal)) {
            throw ApiException.unauthorized("Authentication required");
        }
        return principal;
    }

    public static java.util.UUID currentUserId() {
        return currentUser().id();
    }

    public static Role currentRole() {
        return currentUser().role();
    }

    /** True when the current user holds the given role. */
    public static boolean hasRole(Role role) {
        return currentRole() == role;
    }

    /** Throws 403 unless the current user holds one of the allowed roles. */
    public static void requireRole(Role... allowed) {
        Role current = currentRole();
        for (Role role : allowed) {
            if (current == role) {
                return;
            }
        }
        throw ApiException.forbidden("Insufficient permissions");
    }
}
