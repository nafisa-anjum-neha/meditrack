package com.meditrack.security;

import com.meditrack.user.Role;
import java.util.UUID;

/** Principal placed into the SecurityContext for authenticated requests. */
public record CurrentUser(UUID id, String email, Role role) {}
