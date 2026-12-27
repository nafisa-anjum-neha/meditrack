package com.meditrack.admin;

import com.meditrack.audit.AuditLog;
import com.meditrack.common.PageResponse;
import com.meditrack.user.AccountStatus;
import com.meditrack.user.Role;
import com.meditrack.user.VerificationStatus;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final AdminService adminService;

    // ---------- users ----------

    @GetMapping("/users")
    public PageResponse<AdminService.UserResponse> users(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) AccountStatus status,
            @RequestParam(required = false) String role,
            @PageableDefault(size = 20, sort = "createdAt") Pageable pageable) {
        return adminService.listUsers(search, status, role, pageable);
    }

    @GetMapping("/users/{id}")
    public AdminService.UserResponse user(@PathVariable UUID id) {
        return adminService.getUser(id);
    }

    public record StatusRequest(AccountStatus status) {
    }

    @PatchMapping("/users/{id}/status")
    public AdminService.UserResponse updateStatus(@PathVariable UUID id, @RequestBody StatusRequest req) {
        if (req.status() == null) {
            throw com.meditrack.common.ApiException.badRequest("status is required");
        }
        return adminService.setStatus(id, req.status());
    }

    // ---------- verifications ----------

    @GetMapping("/verifications")
    public List<AdminService.UserResponse> verifications(
            @RequestParam(required = false) Role role,
            @RequestParam(required = false) VerificationStatus status) {
        return adminService.verifications(role, status);
    }

    public record VerificationRequest(VerificationStatus status, String reason) {
    }

    @PatchMapping("/verifications/{userId}")
    public AdminService.UserResponse decideVerification(@PathVariable UUID userId,
                                                        @RequestBody VerificationRequest req) {
        if (req.status() == null) {
            throw com.meditrack.common.ApiException.badRequest("status is required");
        }
        return adminService.decideVerification(userId, req.status(), req.reason());
    }

    // ---------- audit ----------

    @GetMapping("/audit-logs")
    public PageResponse<AuditLog> auditLogs(
            @RequestParam(required = false) String action,
            @RequestParam(required = false) String entityType,
            @RequestParam(required = false) UUID userId,
            @PageableDefault(size = 25, sort = "createdAt") Pageable pageable) {
        return adminService.auditLogs(action, entityType, userId, pageable);
    }

    // ---------- analytics ----------

    @GetMapping("/analytics/overview")
    public AdminService.Overview overview() {
        return adminService.overview();
    }

    @GetMapping("/analytics/bookings")
    public List<AdminService.DayStat> bookings(@RequestParam(defaultValue = "30") int days) {
        return adminService.bookingsTimeseries(days);
    }

    // ---------- settings ----------

    @GetMapping("/settings")
    public AdminService.SettingsResponse settings() {
        return adminService.settings();
    }

    @PutMapping("/settings")
    public AdminService.SettingsResponse updateSettings(@RequestBody AdminService.SettingsRequest req) {
        return adminService.updateSettings(req);
    }
}
