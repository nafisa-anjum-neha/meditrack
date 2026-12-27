package com.meditrack.admin;

import com.meditrack.appointment.AppointmentStatus;
import com.meditrack.audit.AuditLog;
import com.meditrack.audit.AuditLogRepository;
import com.meditrack.common.ApiException;
import com.meditrack.common.PageResponse;
import com.meditrack.diagnostic.TestBookingStatus;
import com.meditrack.notification.NotificationService;
import com.meditrack.notification.NotificationType;
import com.meditrack.user.AccountStatus;
import com.meditrack.user.Role;
import com.meditrack.user.User;
import com.meditrack.user.UserRepository;
import com.meditrack.user.VerificationStatus;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserRepository userRepository;
    private final AuditLogRepository auditLogRepository;
    private final SystemSettingRepository settingRepository;
    private final com.meditrack.patient.PatientProfileRepository patientProfileRepository;
    private final com.meditrack.doctor.DoctorProfileRepository doctorProfileRepository;
    private final com.meditrack.diagnostic.DiagnosticCenterRepository centerRepository;
    private final com.meditrack.appointment.AppointmentRepository appointmentRepository;
    private final com.meditrack.prescription.PrescriptionRepository prescriptionRepository;
    private final com.meditrack.diagnostic.TestBookingRepository testBookingRepository;
    private final com.meditrack.record.MedicalRecordRepository recordRepository;
    private final com.meditrack.notification.NotificationRepository notificationRepository;
    private final com.meditrack.access.RecordPermissionRepository recordPermissionRepository;
    private final com.meditrack.auth.UserTokenRepository tokenRepository;
    private final NotificationService notificationService;

    // ---------- users ----------

    public PageResponse<UserResponse> listUsers(String search, AccountStatus status,
                                                String role, Pageable pageable) {
        Page<User> page = userRepository.adminSearch(term(search), status, parseRole(role), pageable);
        return PageResponse.from(page, this::toUser);
    }

    public UserResponse getUser(UUID id) {
        return toUser(requireUser(id));
    }

    @Transactional
    public UserResponse setStatus(UUID id, AccountStatus status) {
        User u = requireUser(id);
        if (status == AccountStatus.SUSPENDED && id.equals(com.meditrack.security.SecurityUtils.currentUserId())) {
            throw ApiException.badRequest("Cannot suspend your own account");
        }
        u.setStatus(status);
        if (status == AccountStatus.SUSPENDED) {
            tokenRepository.deleteByUserIdAndTokenType(id, com.meditrack.auth.TokenType.REFRESH);
            log.info("Suspended {} and revoked refresh tokens", u.getEmail());
        }
        return toUser(u);
    }

    // ---------- verifications ----------

    public List<UserResponse> verifications(Role role, VerificationStatus status) {
        VerificationStatus st = status == null ? VerificationStatus.PENDING : status;
        return userRepository.searchVerifications(role, st).stream()
                .map(this::toUser).collect(Collectors.toList());
    }

    @Transactional
    public UserResponse decideVerification(UUID userId, VerificationStatus status, String reason) {
        if (status != VerificationStatus.APPROVED && status != VerificationStatus.REJECTED) {
            throw ApiException.badRequest("status must be APPROVED or REJECTED");
        }
        User u = requireUser(userId);
        u.setVerificationStatus(status);
        if (status == VerificationStatus.APPROVED) {
            u.setEmailVerified(true);
        }
        String title = status == VerificationStatus.APPROVED ? "Account verified" : "Verification rejected";
        String message = status == VerificationStatus.APPROVED
                ? "Your account has been verified. You can now use all platform features."
                : "Your account verification was rejected." + (reason == null || reason.isBlank()
                ? "" : " Reason: " + reason);
        notificationService.notify(u.getId(), NotificationType.ACCOUNT_VERIFIED, title, message);
        log.info("Verification {} for {}", status, u.getEmail());
        return toUser(u);
    }

    // ---------- audit ----------

    public PageResponse<AuditLog> auditLogs(String action, String entityType, UUID actorId, Pageable pageable) {
        Page<AuditLog> page = auditLogRepository.adminSearch(term(action), term(entityType), actorId, pageable);
        return PageResponse.from(page);
    }

    // ---------- analytics ----------

    @Transactional(readOnly = true)
    public Overview overview() {
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Dhaka"));
        Instant dayStart = today.atStartOfDay(ZoneId.of("Asia/Dhaka")).toInstant();
        Instant dayEnd = today.plusDays(1).atStartOfDay(ZoneId.of("Asia/Dhaka")).toInstant();
        Instant monthStart = today.withDayOfMonth(1).atStartOfDay(ZoneId.of("Asia/Dhaka")).toInstant();
        Instant now = Instant.now();

        Map<String, Long> byRole = new LinkedHashMap<>();
        for (Role r : Role.values()) {
            byRole.put(r.name(), userRepository.countByRole(r));
        }

        List<ActivityItem> recent = auditLogRepository
                .adminSearch(null, null, null, PageRequest.of(0, 10))
                .getContent().stream()
                .map(a -> new ActivityItem(a.getCreatedAt(), a.getAction(), a.getActorEmail(), a.getDetails()))
                .collect(Collectors.toList());

        return new Overview(
                userRepository.count(),
                byRole,
                appointmentRepository.count(),
                appointmentRepository.countFromExcludingCancelled(monthStart),
                testBookingRepository.count(),
                recordRepository.count(),
                prescriptionRepository.count(),
                userRepository.countByVerificationStatus(VerificationStatus.PENDING),
                recent,
                userRepository.countByStatus(AccountStatus.ACTIVE),
                userRepository.countByRoleAndVerificationStatus(Role.DOCTOR, VerificationStatus.APPROVED),
                patientProfileRepository.count(),
                doctorProfileRepository.count(),
                centerRepository.count(),
                appointmentRepository.countBetweenExcludingCancelled(dayStart, dayEnd),
                appointmentRepository.countFromExcludingCancelled(now),
                appointmentRepository.countByStatus(AppointmentStatus.COMPLETED),
                testBookingRepository.countByStatus(TestBookingStatus.BOOKED),
                testBookingRepository.countByStatus(TestBookingStatus.COMPLETED),
                recordPermissionRepository.countByRevokedAtIsNull(),
                notificationRepository.count(),
                notificationRepository.countByReadAtIsNull());
    }

    @Transactional(readOnly = true)
    public List<DayStat> bookingsTimeseries(int days) {
        int n = Math.max(1, Math.min(days, 365));
        LocalDate from = LocalDate.now(ZoneId.of("Asia/Dhaka")).minusDays(n - 1L);

        Map<String, Long> appts = appointmentRepository.countAppointmentsByDay(
                        from.atStartOfDay(ZoneId.of("Asia/Dhaka")).toInstant())
                .stream().collect(Collectors.toMap(r -> (String) r[0], r -> (Long) r[1]));
        Map<String, Long> tests = testBookingRepository.countBookingsByDay(
                        from.atStartOfDay(ZoneId.of("Asia/Dhaka")).toInstant())
                .stream().collect(Collectors.toMap(r -> (String) r[0], r -> (Long) r[1]));

        List<DayStat> out = new ArrayList<>(n);
        for (LocalDate d = from; !d.isAfter(LocalDate.now(ZoneId.of("Asia/Dhaka"))); d = d.plusDays(1)) {
            String key = d.toString();
            out.add(new DayStat(key, appts.getOrDefault(key, 0L), tests.getOrDefault(key, 0L)));
        }
        return out;
    }

    // ---------- settings ----------

    public SettingsResponse settings() {
        return new SettingsResponse(
                Boolean.parseBoolean(value("maintenanceMode", "false")),
                Integer.parseInt(value("slotReminderHours", "24")),
                Boolean.parseBoolean(value("registrationOpen", "true")));
    }

    @Transactional
    public SettingsResponse updateSettings(SettingsRequest req) {
        if (req.maintenanceMode() != null) {
            putSetting("maintenanceMode", String.valueOf(req.maintenanceMode()));
        }
        if (req.slotReminderHours() != null) {
            if (req.slotReminderHours() < 1 || req.slotReminderHours() > 168) {
                throw ApiException.badRequest("slotReminderHours must be between 1 and 168");
            }
            putSetting("slotReminderHours", String.valueOf(req.slotReminderHours()));
        }
        if (req.registrationOpen() != null) {
            putSetting("registrationOpen", String.valueOf(req.registrationOpen()));
        }
        return settings();
    }

    // ---------- helpers ----------

    private String value(String key, String def) {
        return settingRepository.findByKey(key).map(SystemSetting::getValue).filter(v -> v != null && !v.isBlank())
                .orElse(def);
    }

    private void putSetting(String key, String value) {
        SystemSetting setting = settingRepository.findByKey(key).orElseGet(() -> {
            SystemSetting s = new SystemSetting();
            s.setKey(key);
            return s;
        });
        setting.setValue(value);
        settingRepository.save(setting);
    }

    private User requireUser(UUID id) {
        return userRepository.findById(id).orElseThrow(() -> ApiException.notFound("User not found"));
    }

    private static String term(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }

    private static Role parseRole(String role) {
        return (role == null || role.isBlank()) ? null : Role.valueOf(role.toUpperCase());
    }

    private UserResponse toUser(User u) {
        return new UserResponse(u.getId(), u.getEmail(), u.fullName(), u.getRole().name(),
                u.getStatus(), u.getVerificationStatus(), u.isEmailVerified(), u.getCreatedAt());
    }

    // ---------- dto types ----------

    public record UserResponse(UUID id, String email, String fullName, String role,
                               AccountStatus status, VerificationStatus verificationStatus,
                               boolean emailVerified, Instant createdAt) {
    }

    public record Overview(
            long totalUsers,
            Map<String, Long> usersByRole,
            long totalAppointments,
            long appointmentsThisMonth,
            long totalTestBookings,
            long totalRecords,
            long totalPrescriptions,
            long pendingVerifications,
            List<ActivityItem> recentActivity,
            long activeUsers,
            long verifiedDoctors,
            long totalPatients,
            long totalDoctors,
            long totalCenters,
            long appointmentsToday,
            long upcomingAppointments,
            long completedAppointments,
            long pendingTestBookings,
            long completedTestBookings,
            long activeGrants,
            long totalNotifications,
            long unreadNotifications) {
    }

    public record ActivityItem(Instant at, String action, String actor, String detail) {
    }

    public record DayStat(String date, long appointments, long testBookings) {
    }

    public record SettingsResponse(Boolean maintenanceMode, Integer slotReminderHours, Boolean registrationOpen) {
    }

    public record SettingsRequest(Boolean maintenanceMode, Integer slotReminderHours, Boolean registrationOpen) {
    }
}
