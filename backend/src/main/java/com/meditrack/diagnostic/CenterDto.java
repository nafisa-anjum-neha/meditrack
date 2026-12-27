package com.meditrack.diagnostic;

import com.meditrack.user.VerificationStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class CenterDto {

    private CenterDto() {}

    public record CenterProfileResponse(
            UUID userId,
            String email,
            String centerName,
            String licenseNumber,
            String phone,
            String address,
            String city,
            String description,
            VerificationStatus verificationStatus,
            boolean emailVerified) {}

    public record UpdateCenterProfileRequest(
            @NotBlank @Size(max = 150) String centerName,
            @NotBlank @Size(max = 100) String licenseNumber,
            @Size(max = 30) String phone,
            @Size(max = 300) String address,
            @Size(max = 100) String city,
            String description) {}

    public record CenterSummary(
            UUID id,
            String centerName,
            String city,
            String address,
            String phone,
            String description) {}

    public record CategoryDto(UUID id, String name, String description) {}

    public record CreateCategoryRequest(
            @NotBlank @Size(max = 100) String name, @Size(max = 500) String description) {}

    public record TestDto(
            UUID id,
            UUID centerId,
            UUID categoryId,
            String categoryName,
            String name,
            String code,
            BigDecimal price,
            Integer durationMinutes,
            String preparationInstructions,
            boolean active) {}

    public record CreateTestRequest(
            @NotNull UUID categoryId,
            @NotBlank @Size(max = 150) String name,
            @Size(max = 50) String code,
            @NotNull @DecimalMin(value = "0") BigDecimal price,
            Integer durationMinutes,
            String preparationInstructions) {}

    public record UpdateTestRequest(
            UUID categoryId,
            @Size(max = 150) String name,
            @Size(max = 50) String code,
            @DecimalMin(value = "0") BigDecimal price,
            Integer durationMinutes,
            String preparationInstructions,
            Boolean active) {}

    public record CreateSlotsRequest(
            @NotNull LocalDate date,
            @NotBlank @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "must be HH:mm") String startTime,
            @NotBlank @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "must be HH:mm") String endTime,
            @jakarta.validation.constraints.Min(5) @jakarta.validation.constraints.Max(240) Integer slotMinutes) {}

    public record SlotDto(UUID id, Instant startTime, Instant endTime, String status) {}

    public record TestBookingDto(
            UUID id,
            UUID patientId,
            String patientName,
            UUID centerId,
            String centerName,
            UUID testId,
            String testName,
            BigDecimal price,
            UUID slotId,
            Instant scheduledStart,
            Instant scheduledEnd,
            String status,
            String notes,
            boolean reportAvailable,
            Instant createdAt) {}

    public record CreateTestBookingRequest(
            @NotNull UUID testId,
            @NotNull UUID slotId,
            @Size(max = 500) String notes) {}

    public record UpdateBookingStatusRequest(
            @NotNull com.meditrack.diagnostic.TestBookingStatus status,
            @Size(max = 500) String note) {}

    public record CenterAnalytics(
            long totalBookings,
            java.util.Map<String, Long> byStatus,
            BigDecimal revenue,
            List<MonthPoint> monthSeries,
            List<TopTest> topTests) {}

    public record MonthPoint(String month, long bookings, BigDecimal revenue) {}

    public record TopTest(String name, long count) {}
}
