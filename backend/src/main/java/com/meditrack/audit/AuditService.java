package com.meditrack.audit;

import com.meditrack.security.CurrentUser;
import com.meditrack.security.SecurityUtils;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * Append-only audit trail for security-relevant actions. Never throws: audit
 * failures must not break the business operation being recorded.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AuditService {

    private final AuditLogRepository repository;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(String action, String entityType, String entityId, String details) {
        try {
            CurrentUser user = null;
            try {
                user = SecurityUtils.currentUser();
            } catch (Exception ignored) {
                // unauthenticated flow (e.g. failed login) — recorded without actor
            }
            repository.save(AuditLog.builder()
                    .userId(user != null ? user.id() : null)
                    .actorEmail(user != null ? user.email() : null)
                    .action(action)
                    .entityType(entityType)
                    .entityId(entityId)
                    .details(details)
                    .ipAddress(clientIp())
                    .build());
        } catch (Exception ex) {
            log.warn("Audit write failed for action={}: {}", action, ex.getMessage());
        }
    }

    private String clientIp() {
        try {
            if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
                HttpServletRequest request = attrs.getRequest();
                String forwarded = request.getHeader("X-Forwarded-For");
                if (forwarded != null && !forwarded.isBlank()) {
                    return forwarded.split(",")[0].trim();
                }
                return request.getRemoteAddr();
            }
        } catch (Exception ignored) {
            // not in a web request (schedulers, tests)
        }
        return null;
    }
}
