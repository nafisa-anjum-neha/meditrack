package com.meditrack.doctor;

import com.meditrack.user.VerificationStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class DoctorDto {

    private DoctorDto() {}

    public record DoctorProfileResponse(
            UUID userId,
            String email,
            String firstName,
            String lastName,
            String phone,
            String specialization,
            String qualifications,
            int experienceYears,
            String licenseNumber,
            String clinicName,
            String address,
            String city,
            BigDecimal consultationFee,
            String bio,
            VerificationStatus verificationStatus,
            boolean emailVerified) {}

    public record UpdateDoctorProfileRequest(
            @NotBlank @Size(max = 100) String specialization,
            @NotBlank @Size(max = 255) String qualifications,
            @Min(0) @Max(70) Integer experienceYears,
            @NotBlank @Size(max = 100) String licenseNumber,
            @Size(max = 150) String clinicName,
            @Size(max = 300) String address,
            @Size(max = 100) String city,
            @DecimalMin(value = "0") BigDecimal consultationFee,
            String bio) {}

    public record DoctorSummary(
            UUID id,
            String firstName,
            String lastName,
            String specialization,
            String qualifications,
            int experienceYears,
            String clinicName,
            String city,
            BigDecimal consultationFee) {}

    public record DoctorDetail(
            DoctorSummary doctor,
            String bio,
            String phone,
            String address,
            VerificationStatus verificationStatus,
            List<Instant> nextAvailableSlots) {}

    public record CreateSlotsRequest(
            @NotNull LocalDate date,
            @NotBlank @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "must be HH:mm")
            String startTime,
            @NotBlank @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "must be HH:mm")
            String endTime,
            @Min(5) @Max(240) Integer slotMinutes) {}

    public record CreateSlotsResponse(int created, List<com.meditrack.slot.SlotDto> slots) {}
}
