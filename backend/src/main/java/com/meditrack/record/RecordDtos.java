package com.meditrack.record;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public final class RecordDtos {

    private RecordDtos() {}

    public record MedicalRecordDto(
            UUID id,
            UUID patientId,
            String patientName,
            String title,
            RecordCategory category,
            String description,
            String fileName,
            String contentType,
            long size,
            int version,
            LocalDate dateOccurred,
            String uploadedByName,
            Instant createdAt) {}

    public record DownloadResponse(String url, Instant expiresAt) {}

    public record RecordVersionDto(
            int version,
            String fileName,
            String contentType,
            long size,
            Instant createdAt,
            String uploadedByName) {}
}
