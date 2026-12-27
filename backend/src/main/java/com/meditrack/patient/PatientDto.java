package com.meditrack.patient;

import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.UUID;

public final class PatientDto {

    private PatientDto() {}

    public record PatientProfileResponse(
            UUID userId,
            String email,
            String firstName,
            String lastName,
            String phone,
            LocalDate dateOfBirth,
            Gender gender,
            String bloodGroup,
            String address,
            String allergies,
            String medicalHistory,
            String emergencyContactName,
            String emergencyContactPhone,
            boolean emailVerified) {}

    public record UpdatePatientProfileRequest(
            LocalDate dateOfBirth,
            Gender gender,
            @Size(max = 10) String bloodGroup,
            @Size(max = 300) String address,
            String allergies,
            String medicalHistory,
            @Size(max = 100) String emergencyContactName,
            @Size(max = 30) String emergencyContactPhone) {}

    public record PatientSummary(
            UUID id,
            String fullName,
            String email,
            String phone,
            LocalDate dateOfBirth,
            Gender gender,
            String bloodGroup) {}

    public record PatientNoteDto(
            UUID id,
            String doctorName,
            String note,
            LocalDate followUpDate,
            java.time.Instant createdAt) {}

    public record CreateNoteRequest(
            @jakarta.validation.constraints.NotBlank String note,
            LocalDate followUpDate) {}

    public record TimelineEvent(
            java.time.Instant at,
            String type,
            String title,
            String description,
            UUID linkId) {}

    public record NextFollowUp(LocalDate date, String doctorName) {}

    public record PatientDashboard(
            java.util.List<com.meditrack.appointment.AppointmentDtos.AppointmentDto> upcomingAppointments,
            java.util.List<com.meditrack.record.RecordDtos.MedicalRecordDto> recentRecords,
            long activePrescriptions,
            long unreadNotifications,
            long pendingAccessRequests,
            NextFollowUp nextFollowUp) {}
}
