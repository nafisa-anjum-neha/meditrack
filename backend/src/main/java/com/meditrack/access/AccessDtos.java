package com.meditrack.access;

import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AccessDtos {

    private AccessDtos() {}

    public record CreateAccessRequestRequest(
            @NotNull UUID patientId,
            UUID recordId,
            @jakarta.validation.constraints.Size(max = 500) String reason) {}

    public record DecideAccessRequestRequest(
            @NotNull Decision decision,
            List<UUID> recordIds,
            Instant expiresAt,
            @jakarta.validation.constraints.Size(max = 500) String note) {}

    public enum Decision {
        APPROVED,
        REJECTED
    }

    public record AccessRequestDto(
            UUID id,
            UUID patientId,
            String patientName,
            UUID doctorId,
            String doctorName,
            UUID recordId,
            String recordTitle,
            String reason,
            AccessRequestStatus status,
            String decisionNote,
            Instant requestedAt,
            Instant decidedAt) {}

    public record PermissionDto(
            UUID id,
            UUID patientId,
            String patientName,
            UUID doctorId,
            String doctorName,
            UUID recordId,
            String scope,
            Instant grantedAt,
            Instant expiresAt,
            Instant revokedAt,
            String status) {}
}
