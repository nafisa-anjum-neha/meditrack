package com.meditrack.appointment;

import java.time.Instant;
import java.util.UUID;

public final class AppointmentDtos {

    private AppointmentDtos() {}

    public record AppointmentDto(
            UUID id,
            UUID patientId,
            String patientName,
            UUID doctorId,
            String doctorName,
            String specialization,
            UUID slotId,
            Instant startTime,
            Instant endTime,
            AppointmentStatus status,
            String reason,
            String notes,
            String cancelNote,
            Instant createdAt) {}

    public record CreateAppointmentRequest(UUID slotId, String reason) {}

    public record UpdateStatusRequest(AppointmentStatus status, String note) {}

    public record RescheduleRequest(UUID slotId) {}
}
