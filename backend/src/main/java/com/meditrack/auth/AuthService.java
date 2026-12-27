package com.meditrack.auth;

import com.meditrack.audit.AuditService;
import com.meditrack.auth.AuthDtos.ForgotPasswordRequest;
import com.meditrack.auth.AuthDtos.LoginRequest;
import com.meditrack.auth.AuthDtos.MeResponse;
import com.meditrack.auth.AuthDtos.RefreshRequest;
import com.meditrack.auth.AuthDtos.RegisterRequest;
import com.meditrack.auth.AuthDtos.RegisterResponse;
import com.meditrack.auth.AuthDtos.ResendVerificationRequest;
import com.meditrack.auth.AuthDtos.ResetPasswordRequest;
import com.meditrack.auth.AuthDtos.TokenResponse;
import com.meditrack.auth.AuthDtos.UserSummary;
import com.meditrack.auth.AuthDtos.VerifyEmailRequest;
import com.meditrack.common.ApiException;
import com.meditrack.config.AppProperties;
import com.meditrack.diagnostic.CenterDto;
import com.meditrack.diagnostic.DiagnosticCenter;
import com.meditrack.diagnostic.DiagnosticCenterRepository;
import com.meditrack.doctor.DoctorDto;
import com.meditrack.doctor.DoctorProfile;
import com.meditrack.doctor.DoctorProfileRepository;
import com.meditrack.notification.NotificationService;
import com.meditrack.notification.NotificationType;
import com.meditrack.patient.PatientDto;
import com.meditrack.patient.PatientProfile;
import com.meditrack.patient.PatientProfileRepository;
import com.meditrack.security.JwtService;
import com.meditrack.security.SecurityUtils;
import com.meditrack.user.AccountStatus;
import com.meditrack.user.Role;
import com.meditrack.user.User;
import com.meditrack.user.UserRepository;
import com.meditrack.user.VerificationStatus;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final UserTokenRepository tokenRepository;
    private final PatientProfileRepository patientProfileRepository;
    private final DoctorProfileRepository doctorProfileRepository;
    private final DiagnosticCenterRepository centerRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AppProperties properties;
    private final EmailService emailService;
    private final AuditService auditService;
    private final NotificationService notificationService;

    // ---------------------------------------------------------------- registration

    @Transactional
    public RegisterResponse register(RegisterRequest request) {
        if (request.role() == Role.ADMIN) {
            throw ApiException.badRequest("Cannot self-register as administrator");
        }
        validateProfileForRole(request);

        String email = normalizeEmail(request.email());
        if (userRepository.existsByEmail(email)) {
            throw ApiException.conflict("An account with this email already exists");
        }

        User user = User.builder()
                .email(email)
                .passwordHash(passwordEncoder.encode(request.password()))
                .firstName(request.firstName().trim())
                .lastName(request.lastName().trim())
                .phone(request.phone())
                .role(request.role())
                .status(AccountStatus.ACTIVE)
                .emailVerified(false)
                .verificationStatus(request.role() == Role.PATIENT ? null : VerificationStatus.PENDING)
                .build();
        user = userRepository.save(user);

        switch (request.role()) {
            case PATIENT -> {
                var p = request.patient();
                patientProfileRepository.save(PatientProfile.builder()
                        .userId(user.getId())
                        .dateOfBirth(p != null ? p.dateOfBirth() : null)
                        .gender(p != null ? p.gender() : null)
                        .bloodGroup(p != null ? p.bloodGroup() : null)
                        .address(p != null ? p.address() : null)
                        .allergies(p != null ? p.allergies() : null)
                        .medicalHistory(p != null ? p.medicalHistory() : null)
                        .emergencyContactName(p != null ? p.emergencyContactName() : null)
                        .emergencyContactPhone(p != null ? p.emergencyContactPhone() : null)
                        .build());
            }
            case DOCTOR -> {
                var d = request.doctor();
                doctorProfileRepository.save(DoctorProfile.builder()
                        .userId(user.getId())
                        .specialization(d.specialization().trim())
                        .qualifications(d.qualifications().trim())
                        .experienceYears(d.experienceYears() != null ? d.experienceYears() : 0)
                        .licenseNumber(d.licenseNumber().trim())
                        .clinicName(d.clinicName())
                        .address(d.address())
                        .city(d.city())
                        .consultationFee(d.consultationFee() != null ? d.consultationFee() : java.math.BigDecimal.ZERO)
                        .bio(d.bio())
                        .build());
            }
            case CENTER -> {
                var c = request.center();
                centerRepository.save(DiagnosticCenter.builder()
                        .userId(user.getId())
                        .centerName(c.centerName().trim())
                        .licenseNumber(c.licenseNumber().trim())
                        .address(c.address())
                        .city(c.city())
                        .phone(request.phone())
                        .description(c.description())
                        .build());
            }
            default -> { /* unreachable: ADMIN blocked above */ }
        }

        String rawToken = createToken(user, TokenType.EMAIL_VERIFICATION, 24);
        emailService.sendVerificationEmail(user.getEmail(), user.getFirstName(), rawToken);
        auditService.record("AUTH.REGISTER", "User", user.getId().toString(), "role=" + request.role());

        return new RegisterResponse(
                "Registration successful. Check your email to verify your account.", user.getId());
    }

    // ---------------------------------------------------------------- login / tokens

    @Transactional
    public TokenResponse login(LoginRequest request) {
        String email = normalizeEmail(request.email());
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> {
                    auditService.record("AUTH.LOGIN_FAILED", "User", email, "unknown email");
                    return ApiException.unauthorized("Invalid email or password");
                });
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            auditService.record("AUTH.LOGIN_FAILED", "User", user.getId().toString(), "bad password");
            throw ApiException.unauthorized("Invalid email or password");
        }
        if (user.getStatus() == AccountStatus.SUSPENDED) {
            auditService.record("AUTH.LOGIN_BLOCKED", "User", user.getId().toString(), "suspended");
            throw ApiException.forbidden("This account has been suspended. Contact support.");
        }
        auditService.record("AUTH.LOGIN", "User", user.getId().toString(), null);
        return issueTokens(user);
    }

    // noRollbackFor: on refresh-token reuse the family revocation must commit
    // even though the reuse path throws ApiException (401). All other throw
    // paths in this method happen before any mutation, so committing is safe.
    @Transactional(noRollbackFor = ApiException.class)
    public TokenResponse refresh(RefreshRequest request) {
        String hash = sha256(request.refreshToken());
        UserToken token = tokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> ApiException.unauthorized("Invalid refresh token"));
        if (token.getTokenType() != TokenType.REFRESH) {
            throw ApiException.unauthorized("Invalid refresh token");
        }
        if (token.getRevokedAt() != null || token.getUsedAt() != null) {
            // Reuse of an already-rotated token: revoke the whole family.
            tokenRepository.findByFamilyIdAndRevokedAtIsNull(token.getFamilyId())
                    .forEach(t -> t.setRevokedAt(Instant.now()));
            auditService.record("AUTH.REFRESH_REUSE", "User", token.getUserId().toString(),
                    "refresh token reuse detected — family revoked");
            throw ApiException.unauthorized("Session revoked due to suspected token reuse");
        }
        if (token.getExpiresAt().isBefore(Instant.now())) {
            throw ApiException.unauthorized("Refresh token expired");
        }
        User user = userRepository.findById(token.getUserId())
                .orElseThrow(() -> ApiException.unauthorized("Invalid refresh token"));
        if (user.getStatus() == AccountStatus.SUSPENDED) {
            throw ApiException.forbidden("This account has been suspended. Contact support.");
        }

        String newRaw = randomToken();
        UserToken rotated = UserToken.builder()
                .userId(user.getId())
                .tokenType(TokenType.REFRESH)
                .tokenHash(sha256(newRaw))
                .familyId(token.getFamilyId())
                .expiresAt(Instant.now().plus(properties.jwt().refreshTtlDays(), ChronoUnit.DAYS))
                .build();
        tokenRepository.save(rotated);
        token.setRevokedAt(Instant.now());
        token.setUsedAt(Instant.now());
        token.setReplacedBy(rotated.getId());
        return new TokenResponse(jwtService.generateAccessToken(user), newRaw,
                jwtService.accessTtlSeconds(), summary(user));
    }

    @Transactional
    public void logout(RefreshRequest request) {
        tokenRepository.findByTokenHash(sha256(request.refreshToken())).ifPresent(token -> {
            if (token.getTokenType() == TokenType.REFRESH && token.getRevokedAt() == null) {
                token.setRevokedAt(Instant.now());
                auditService.record("AUTH.LOGOUT", "User", token.getUserId().toString(), null);
            }
        });
    }

    // ---------------------------------------------------------------- email verification

    @Transactional
    public Map<String, String> verifyEmail(VerifyEmailRequest request) {
        UserToken token = tokenRepository.findByTokenHash(sha256(request.token()))
                .orElseThrow(() -> ApiException.badRequest("Invalid or expired verification token"));
        if (token.getTokenType() != TokenType.EMAIL_VERIFICATION || !token.isActive()) {
            throw ApiException.badRequest("Invalid or expired verification token");
        }
        User user = userRepository.findById(token.getUserId())
                .orElseThrow(() -> ApiException.badRequest("Invalid or expired verification token"));
        token.setUsedAt(Instant.now());
        if (!user.isEmailVerified()) {
            user.setEmailVerified(true);
            notificationService.notify(user.getId(), NotificationType.ACCOUNT_VERIFIED,
                    "Email verified", "Your email address has been verified. Welcome to MediTrack!", "/app");
        }
        auditService.record("AUTH.EMAIL_VERIFIED", "User", user.getId().toString(), null);
        return Map.of("message", "Email verified. You can now sign in.");
    }

    @Transactional(readOnly = true)
    public Map<String, String> resendVerification(ResendVerificationRequest request) {
        String message = "If the account exists and is unverified, a verification email has been sent.";
        userRepository.findByEmail(normalizeEmail(request.email())).ifPresent(user -> {
            if (!user.isEmailVerified()) {
                String raw = createToken(user, TokenType.EMAIL_VERIFICATION, 24);
                emailService.sendVerificationEmail(user.getEmail(), user.getFirstName(), raw);
            }
        });
        return Map.of("message", message);
    }

    // ---------------------------------------------------------------- password recovery

    @Transactional(readOnly = true)
    public Map<String, String> forgotPassword(ForgotPasswordRequest request) {
        String message = "If the account exists, a password reset link has been sent.";
        userRepository.findByEmail(normalizeEmail(request.email())).ifPresent(user -> {
            String raw = createToken(user, TokenType.PASSWORD_RESET, 1);
            emailService.sendPasswordResetEmail(user.getEmail(), user.getFirstName(), raw);
        });
        return Map.of("message", message);
    }

    @Transactional
    public Map<String, String> resetPassword(ResetPasswordRequest request) {
        UserToken token = tokenRepository.findByTokenHash(sha256(request.token()))
                .orElseThrow(() -> ApiException.badRequest("Invalid or expired reset token"));
        if (token.getTokenType() != TokenType.PASSWORD_RESET || !token.isActive()) {
            throw ApiException.badRequest("Invalid or expired reset token");
        }
        User user = userRepository.findById(token.getUserId())
                .orElseThrow(() -> ApiException.badRequest("Invalid or expired reset token"));
        token.setUsedAt(Instant.now());
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        // Force re-login everywhere after a password change.
        tokenRepository.findByUserIdAndTokenTypeAndRevokedAtIsNull(user.getId(), TokenType.REFRESH)
                .forEach(t -> t.setRevokedAt(Instant.now()));
        auditService.record("AUTH.PASSWORD_RESET", "User", user.getId().toString(), null);
        return Map.of("message", "Password updated. You can now sign in.");
    }

    // ---------------------------------------------------------------- current user

    @Transactional(readOnly = true)
    public MeResponse me() {
        User user = userRepository.findById(SecurityUtils.currentUserId())
                .orElseThrow(() -> ApiException.unauthorized("Authentication required"));
        Object profile = switch (user.getRole()) {
            case PATIENT -> patientProfileRepository.findByUserId(user.getId())
                    .map(p -> toPatientResponse(user, p)).orElse(null);
            case DOCTOR -> doctorProfileRepository.findByUserId(user.getId())
                    .map(d -> toDoctorResponse(user, d)).orElse(null);
            case CENTER -> centerRepository.findByUserId(user.getId())
                    .map(c -> toCenterResponse(user, c)).orElse(null);
            default -> null; // admin has no profile row
        };
        return new MeResponse(summary(user), profile);
    }

    // ---------------------------------------------------------------- helpers

    private void validateProfileForRole(RegisterRequest request) {
        Map<String, String> errors = new HashMap<>();
        switch (request.role()) {
            case PATIENT -> {
                if (request.patient() == null) {
                    errors.put("patient", "Patient details are required for patient registration");
                }
            }
            case DOCTOR -> {
                if (request.doctor() == null) {
                    errors.put("doctor", "Doctor details are required for doctor registration");
                }
            }
            case CENTER -> {
                if (request.center() == null) {
                    errors.put("center", "Center details are required for center registration");
                }
            }
            default -> errors.put("role", "Unsupported registration role");
        }
        if (!errors.isEmpty()) {
            throw ApiException.badRequest("Registration details are incomplete", errors);
        }
    }

    private TokenResponse issueTokens(User user) {
        String access = jwtService.generateAccessToken(user);
        String refreshRaw = createToken(user, TokenType.REFRESH, properties.jwt().refreshTtlDays() * 24);
        return new TokenResponse(access, refreshRaw, jwtService.accessTtlSeconds(), summary(user));
    }

    /** Stores the SHA-256 hash of a freshly generated opaque token. */
    private String createToken(User user, TokenType type, long ttlHours) {
        String raw = randomToken();
        UserToken token = UserToken.builder()
                .userId(user.getId())
                .tokenType(type)
                .tokenHash(sha256(raw))
                .familyId(type == TokenType.REFRESH ? UUID.randomUUID() : null)
                .expiresAt(Instant.now().plus(ttlHours, ChronoUnit.HOURS))
                .build();
        tokenRepository.save(token);
        return raw;
    }

    private String randomToken() {
        byte[] bytes = new byte[48];
        RANDOM.nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }

    private String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private UserSummary summary(User user) {
        return new UserSummary(user.getId(), user.getEmail(), user.getRole(), user.getFirstName(), user.getLastName(),
                user.isEmailVerified(), user.getStatus(), user.getVerificationStatus());
    }

    private PatientDto.PatientProfileResponse toPatientResponse(User user, PatientProfile p) {
        return new PatientDto.PatientProfileResponse(
                user.getId(), user.getEmail(), user.getFirstName(), user.getLastName(), user.getPhone(),
                p.getDateOfBirth(), p.getGender(), p.getBloodGroup(), p.getAddress(), p.getAllergies(),
                p.getMedicalHistory(), p.getEmergencyContactName(), p.getEmergencyContactPhone(),
                user.isEmailVerified());
    }

    private DoctorDto.DoctorProfileResponse toDoctorResponse(User user, DoctorProfile d) {
        return new DoctorDto.DoctorProfileResponse(
                user.getId(), user.getEmail(), user.getFirstName(), user.getLastName(), user.getPhone(),
                d.getSpecialization(), d.getQualifications(), d.getExperienceYears(), d.getLicenseNumber(),
                d.getClinicName(), d.getAddress(), d.getCity(), d.getConsultationFee(), d.getBio(),
                user.getVerificationStatus(), user.isEmailVerified());
    }

    private CenterDto.CenterProfileResponse toCenterResponse(User user, DiagnosticCenter c) {
        return new CenterDto.CenterProfileResponse(
                user.getId(), user.getEmail(), c.getCenterName(), c.getLicenseNumber(), user.getPhone(),
                c.getAddress(), c.getCity(), c.getDescription(), user.getVerificationStatus(),
                user.isEmailVerified());
    }
}
