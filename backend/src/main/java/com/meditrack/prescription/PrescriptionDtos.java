package com.meditrack.prescription;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class PrescriptionDtos {

    private PrescriptionDtos() {}

    public record CreateItemRequest(
            @NotBlank @Size(max = 200) String medicineName,
            @NotBlank @Size(max = 100) String dosage,
            @NotBlank @Size(max = 100) String frequency,
            @NotBlank @Size(max = 100) String duration,
            @Size(max = 500) String instructions) {}

    public record CreatePrescriptionRequest(
            UUID appointmentId,
            UUID patientId,
            @NotBlank String diagnosis,
            @Size(max = 2000) String notes,
            @NotEmpty List<CreateItemRequest> items) {}

    public record PrescriptionItemDto(
            String medicineName,
            String dosage,
            String frequency,
            String duration,
            String instructions) {}

    public record PrescriptionDto(
            UUID id,
            UUID appointmentId,
            UUID patientId,
            String patientName,
            UUID doctorId,
            String doctorName,
            String doctorSpecialization,
            String diagnosis,
            String notes,
            List<PrescriptionItemDto> items,
            Instant createdAt) {}
}
