package com.meditrack.record;

import com.meditrack.access.AccessService;
import com.meditrack.common.ApiException;
import com.meditrack.common.PageResponse;
import com.meditrack.config.AppProperties;
import com.meditrack.record.RecordDtos.DownloadResponse;
import com.meditrack.record.RecordDtos.MedicalRecordDto;
import com.meditrack.record.RecordDtos.RecordVersionDto;
import com.meditrack.security.CurrentUser;
import com.meditrack.security.SecurityUtils;
import com.meditrack.user.Role;
import com.meditrack.user.User;
import com.meditrack.user.UserRepository;
import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Slf4j
@Service
@RequiredArgsConstructor
public class RecordService {

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of("pdf", "png", "jpg", "jpeg", "webp", "dcm", "dicom");
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "application/pdf", "image/png", "image/jpeg", "image/webp",
            "application/dicom", "image/dicom", "application/octet-stream");

    private final MedicalRecordRepository recordRepository;
    private final MedicalRecordVersionRepository versionRepository;
    private final UserRepository userRepository;
    private final StorageService storageService;
    private final AccessService accessService;
    private final AppProperties properties;

    // ---------------------------------------------------------------- upload

    @Transactional
    public MedicalRecordDto upload(MultipartFile file, String title, RecordCategory category, String description,
            LocalDate dateOccurred) {
        CurrentUser caller = SecurityUtils.currentUser();
        if (caller.role() != Role.PATIENT) {
            throw ApiException.forbidden("Only patients can upload medical records");
        }
        ValidatedFile validated = validate(file);
        String objectKey = "records/" + caller.id() + "/" + UUID.randomUUID() + "." + validated.extension();

        try (InputStream in = file.getInputStream()) {
            storageService.upload(objectKey, in, validated.size(), validated.contentType());
        } catch (IOException ex) {
            throw ApiException.badRequest("Could not read the uploaded file");
        }

        MedicalRecord record = MedicalRecord.builder()
                .patientId(caller.id())
                .title(title != null && !title.isBlank() ? title.trim() : validated.originalName())
                .category(category)
                .description(description)
                .objectKey(objectKey)
                .fileName(validated.originalName())
                .contentType(validated.contentType())
                .sizeBytes(validated.size())
                .currentVersion(1)
                .dateOccurred(dateOccurred)
                .uploadedBy(caller.id())
                .build();
        recordRepository.save(record);

        versionRepository.save(MedicalRecordVersion.builder()
                .recordId(record.getId())
                .version(1)
                .objectKey(objectKey)
                .fileName(validated.originalName())
                .contentType(validated.contentType())
                .sizeBytes(validated.size())
                .uploadedBy(caller.id())
                .build());

        return toDto(record, new HashMap<>());
    }

    // ---------------------------------------------------------------- queries

    @Transactional(readOnly = true)
    public PageResponse<MedicalRecordDto> list(RecordCategory category, String search, int page, int size) {
        CurrentUser caller = SecurityUtils.currentUser();
        UUID patientId = switch (caller.role()) {
            case PATIENT -> caller.id();
            case ADMIN -> null;
            default -> throw ApiException.forbidden("Records are not available for this role");
        };
        String trimmed = search == null || search.isBlank() ? null : search.trim().toLowerCase(Locale.ROOT);
        var result = recordRepository.search(patientId, category, trimmed,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
        Map<UUID, String> names = new HashMap<>();
        return PageResponse.from(result, r -> toDto(r, names));
    }

    @Transactional(readOnly = true)
    public PageResponse<MedicalRecordDto> sharedWithMe(int page, int size) {
        CurrentUser caller = SecurityUtils.currentUser();
        if (caller.role() != Role.DOCTOR) {
            throw ApiException.forbidden("Only doctors can view shared records");
        }
        var result = recordRepository.findSharedWithDoctor(caller.id(), java.time.Instant.now(),
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
        Map<UUID, String> names = new HashMap<>();
        return PageResponse.from(result, r -> toDto(r, names));
    }

    @Transactional(readOnly = true)
    public MedicalRecordDto get(UUID id) {
        MedicalRecord record = requireActive(id);
        accessService.requireRecordRead(record);
        return toDto(record, new HashMap<>());
    }

    // ---------------------------------------------------------------- download / versions

    @Transactional(readOnly = true)
    public DownloadResponse download(UUID id) {
        MedicalRecord record = requireActive(id);
        accessService.requireRecordRead(record);
        StorageService.PresignedUrl presigned = storageService.presignGet(record.getObjectKey());
        return new DownloadResponse(presigned.url(), presigned.expiresAt());
    }

    @Transactional(readOnly = true)
    public java.util.List<RecordVersionDto> versions(UUID id) {
        MedicalRecord record = requireActive(id);
        accessService.requireRecordRead(record);
        Map<UUID, String> names = new HashMap<>();
        return versionRepository.findByRecordIdOrderByVersionDesc(record.getId()).stream()
                .map(v -> new RecordVersionDto(v.getVersion(), v.getFileName(), v.getContentType(), v.getSizeBytes(),
                        v.getCreatedAt(),
                        names.computeIfAbsent(v.getUploadedBy(),
                                uid -> userRepository.findById(uid).map(User::fullName).orElse("Unknown"))))
                .toList();
    }

    @Transactional
    public MedicalRecordDto addVersion(UUID id, MultipartFile file) {
        MedicalRecord record = requireActive(id);
        CurrentUser caller = SecurityUtils.currentUser();
        if (caller.role() != Role.PATIENT || !record.getPatientId().equals(caller.id())) {
            throw ApiException.forbidden("Only the record owner can add versions");
        }
        ValidatedFile validated = validate(file);
        String objectKey = "records/" + record.getPatientId() + "/" + UUID.randomUUID() + "." + validated.extension();

        try (InputStream in = file.getInputStream()) {
            storageService.upload(objectKey, in, validated.size(), validated.contentType());
        } catch (IOException ex) {
            throw ApiException.badRequest("Could not read the uploaded file");
        }

        int nextVersion = record.getCurrentVersion() + 1;
        record.setObjectKey(objectKey);
        record.setFileName(validated.originalName());
        record.setContentType(validated.contentType());
        record.setSizeBytes(validated.size());
        record.setCurrentVersion(nextVersion);

        versionRepository.save(MedicalRecordVersion.builder()
                .recordId(record.getId())
                .version(nextVersion)
                .objectKey(objectKey)
                .fileName(validated.originalName())
                .contentType(validated.contentType())
                .sizeBytes(validated.size())
                .uploadedBy(caller.id())
                .build());

        return toDto(record, new HashMap<>());
    }

    @Transactional
    public void softDelete(UUID id) {
        MedicalRecord record = requireActive(id);
        CurrentUser caller = SecurityUtils.currentUser();
        if (caller.role() != Role.PATIENT || !record.getPatientId().equals(caller.id())) {
            throw ApiException.forbidden("Only the record owner can delete records");
        }
        record.setDeleted(true);
    }

    // ---------------------------------------------------------------- helpers

    private MedicalRecord requireActive(UUID id) {
        MedicalRecord record = recordRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Record not found"));
        if (record.isDeleted()) {
            throw ApiException.notFound("Record not found");
        }
        return record;
    }

    private record ValidatedFile(String originalName, String extension, String contentType, long size) {}

    private ValidatedFile validate(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("A file is required");
        }
        long max = properties.storage().maxFileSizeBytes();
        if (file.getSize() > max) {
            throw ApiException.badRequest("File exceeds the " + (max / (1024 * 1024)) + " MB limit");
        }
        String originalName = file.getOriginalFilename() == null ? "file" : file.getOriginalFilename();
        String extension = originalName.contains(".")
                ? originalName.substring(originalName.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT)
                : "";
        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw ApiException.badRequest("Unsupported file type. Allowed: PDF, PNG, JPEG, WEBP, DICOM");
        }
        String contentType = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT);
        if (!ALLOWED_CONTENT_TYPES.contains(contentType)) {
            throw ApiException.badRequest("Unsupported content type for this file");
        }
        if (contentType.equals("application/octet-stream")) {
            contentType = switch (extension) {
                case "pdf" -> "application/pdf";
                case "png" -> "image/png";
                case "jpg", "jpeg" -> "image/jpeg";
                case "webp" -> "image/webp";
                default -> "application/dicom";
            };
        }
        return new ValidatedFile(originalName, extension, contentType, file.getSize());
    }

    /** Public mapper used by dashboards in other modules. */
    public MedicalRecordDto toDto(MedicalRecord record) {
        return toDto(record, new HashMap<>());
    }

    private MedicalRecordDto toDto(MedicalRecord r, Map<UUID, String> nameCache) {
        String patientName = nameCache.computeIfAbsent(r.getPatientId(),
                id -> userRepository.findById(id).map(User::fullName).orElse("Unknown patient"));
        String uploadedByName = nameCache.computeIfAbsent(r.getUploadedBy(),
                id -> userRepository.findById(id).map(User::fullName).orElse("Unknown"));
        return new MedicalRecordDto(
                r.getId(), r.getPatientId(), patientName, r.getTitle(), r.getCategory(), r.getDescription(),
                r.getFileName(), r.getContentType(), r.getSizeBytes(), r.getCurrentVersion(), r.getDateOccurred(),
                uploadedByName, r.getCreatedAt());
    }
}
