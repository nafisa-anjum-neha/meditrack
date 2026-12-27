package com.meditrack.patient;

import com.meditrack.common.PageResponse;
import com.meditrack.patient.PatientDto.CreateNoteRequest;
import com.meditrack.patient.PatientDto.PatientDashboard;
import com.meditrack.patient.PatientDto.PatientNoteDto;
import com.meditrack.patient.PatientDto.PatientProfileResponse;
import com.meditrack.patient.PatientDto.PatientSummary;
import com.meditrack.patient.PatientDto.TimelineEvent;
import com.meditrack.patient.PatientDto.UpdatePatientProfileRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/patients")
@RequiredArgsConstructor
public class PatientController {

    private final PatientService patientService;

    @GetMapping("/me")
    @PreAuthorize("hasRole('PATIENT')")
    public PatientProfileResponse me() {
        return patientService.me();
    }

    @PutMapping("/me")
    @PreAuthorize("hasRole('PATIENT')")
    public PatientProfileResponse updateMe(@Valid @RequestBody UpdatePatientProfileRequest request) {
        return patientService.updateMe(request);
    }

    @GetMapping("/me/dashboard")
    @PreAuthorize("hasRole('PATIENT')")
    public PatientDashboard dashboard() {
        return patientService.dashboard();
    }

    @GetMapping
    @PreAuthorize("hasRole('DOCTOR')")
    public List<PatientSummary> listForDoctor() {
        return patientService.listForDoctor();
    }

    @GetMapping("/{id}")
    public PatientProfileResponse get(@PathVariable UUID id) {
        return patientService.getPatient(id);
    }

    @GetMapping("/{id}/notes")
    public List<PatientNoteDto> notes(@PathVariable UUID id) {
        return patientService.listNotes(id);
    }

    @PostMapping("/{id}/notes")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<PatientNoteDto> createNote(@PathVariable UUID id,
            @Valid @RequestBody CreateNoteRequest request) {
        return ResponseEntity.status(201).body(patientService.createNote(id, request));
    }

    @GetMapping("/{id}/timeline")
    public PageResponse<TimelineEvent> timeline(
            @PathVariable UUID id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size) {
        return patientService.timeline(id, page, size);
    }
}
