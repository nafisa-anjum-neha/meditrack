package com.meditrack.auth;

import com.meditrack.user.AccountStatus;
import com.meditrack.user.Role;
import com.meditrack.user.VerificationStatus;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

/** Request/response records for /api/auth. See docs/API.md. */
public final class AuthDtos {

    private AuthDtos() {}

    public record RegisterRequest(
            @NotBlank @Email String email,
            @NotBlank @Size(min = 8, max = 72) String password,
            @NotNull Role role,
            @NotBlank @Size(max = 100) String firstName,
            @NotBlank @Size(max = 100) String lastName,
            @Size(max = 30) String phone,
            @jakarta.validation.Valid PatientRegistration patient,
            @jakarta.validation.Valid DoctorRegistration doctor,
            @jakarta.validation.Valid CenterRegistration center) {

        public record PatientRegistration(
                LocalDate dateOfBirth,
                com.meditrack.patient.Gender gender,
                @Size(max = 10) String bloodGroup,
                @Size(max = 300) String address,
                String allergies,
                String medicalHistory,
                @Size(max = 100) String emergencyContactName,
                @Size(max = 30) String emergencyContactPhone) {}

        public record DoctorRegistration(
                @NotBlank @Size(max = 100) String specialization,
                @NotBlank @Size(max = 255) String qualifications,
                @Size(max = 3) Integer experienceYears,
                @NotBlank @Size(max = 100) String licenseNumber,
                @Size(max = 150) String clinicName,
                @Size(max = 300) String address,
                @Size(max = 100) String city,
                BigDecimal consultationFee,
                String bio) {}

        public record CenterRegistration(
                @NotBlank @Size(max = 150) String centerName,
                @NotBlank @Size(max = 100) String licenseNumber,
                @Size(max = 300) String address,
                @Size(max = 100) String city,
                String description) {}
    }

    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {}

    public record RefreshRequest(@NotBlank String refreshToken) {}

    public record VerifyEmailRequest(@NotBlank String token) {}

    public record ResendVerificationRequest(@NotBlank @Email String email) {}

    public record ForgotPasswordRequest(@NotBlank @Email String email) {}

    public record ResetPasswordRequest(@NotBlank String token, @NotBlank @Size(min = 8, max = 72) String newPassword) {}

    public record TokenResponse(
            String accessToken,
            String refreshToken,
            long expiresIn,
            UserSummary user) {}

    public record UserSummary(
            UUID id,
            String email,
            Role role,
            String firstName,
            String lastName,
            boolean emailVerified,
            AccountStatus status,
            VerificationStatus verificationStatus) {}

    public record MeResponse(UserSummary user, Object profile) {}

    public record MessageResponse(String message) {}

    public record RegisterResponse(String message, UUID userId) {}
}
