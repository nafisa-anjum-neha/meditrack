package com.meditrack.record;

import com.meditrack.common.PageResponse;
import com.meditrack.record.RecordDtos.DownloadResponse;
import com.meditrack.record.RecordDtos.MedicalRecordDto;
import com.meditrack.record.RecordDtos.RecordVersionDto;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.constraints.NotBlank;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/records")
@RequiredArgsConstructor
public class RecordController {

    private final RecordService recordService;

    @PostMapping
    @PreAuthorize("hasRole('PATIENT')")
    @Operation(summary = "Upload a medical record (multipart: file, title, category, description?, dateOccurred?)")
    public ResponseEntity<MedicalRecordDto> upload(
            @RequestParam("file") MultipartFile file,
            @RequestParam("title") @NotBlank String title,
            @RequestParam("category") RecordCategory category,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam(value = "dateOccurred", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateOccurred) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(recordService.upload(file, title, category, description, dateOccurred));
    }

    @GetMapping
    public PageResponse<MedicalRecordDto> list(
            @RequestParam(required = false) RecordCategory category,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return recordService.list(category, search, page, size);
    }

    @GetMapping("/shared-with-me")
    @PreAuthorize("hasRole('DOCTOR')")
    public PageResponse<MedicalRecordDto> sharedWithMe(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return recordService.sharedWithMe(page, size);
    }

    @GetMapping("/{id}")
    public MedicalRecordDto get(@PathVariable UUID id) {
        return recordService.get(id);
    }

    @GetMapping("/{id}/download")
    public DownloadResponse download(@PathVariable UUID id) {
        return recordService.download(id);
    }

    @GetMapping("/{id}/versions")
    public List<RecordVersionDto> versions(@PathVariable UUID id) {
        return recordService.versions(id);
    }

    @PostMapping("/{id}/versions")
    @PreAuthorize("hasRole('PATIENT')")
    public MedicalRecordDto addVersion(@PathVariable UUID id, @RequestParam("file") MultipartFile file) {
        return recordService.addVersion(id, file);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        recordService.softDelete(id);
        return ResponseEntity.noContent().build();
    }
}
