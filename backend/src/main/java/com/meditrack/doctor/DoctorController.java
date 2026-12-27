package com.meditrack.doctor;

import com.meditrack.common.PageResponse;
import com.meditrack.doctor.DoctorDto.CreateSlotsRequest;
import com.meditrack.doctor.DoctorDto.DoctorDetail;
import com.meditrack.doctor.DoctorDto.DoctorProfileResponse;
import com.meditrack.doctor.DoctorDto.DoctorSummary;
import com.meditrack.doctor.DoctorDto.UpdateDoctorProfileRequest;
import com.meditrack.slot.SlotDto;
import com.meditrack.slot.SlotStatus;
import jakarta.validation.Valid;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/doctors")
@RequiredArgsConstructor
public class DoctorController {

    private final DoctorService doctorService;

    // ---------------------------------------------------------------- discovery

    @GetMapping
    public PageResponse<DoctorSummary> search(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String specialization,
            @RequestParam(required = false) String city,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size) {
        return doctorService.search(search, specialization, city, page, size);
    }

    @GetMapping("/specializations")
    public List<String> specializations() {
        return doctorService.specializations();
    }

    @GetMapping("/{id}")
    public DoctorDetail detail(@PathVariable UUID id) {
        return doctorService.detail(id);
    }

    @GetMapping("/{id}/slots")
    public List<SlotDto> slots(
            @PathVariable UUID id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {
        return doctorService.availableSlots(id, from, to);
    }

    // ---------------------------------------------------------------- own profile

    @GetMapping("/me")
    @PreAuthorize("hasRole('DOCTOR')")
    public DoctorProfileResponse me() {
        return doctorService.me();
    }

    @PutMapping("/me")
    @PreAuthorize("hasRole('DOCTOR')")
    public DoctorProfileResponse updateMe(@Valid @RequestBody UpdateDoctorProfileRequest request) {
        return doctorService.updateMe(request);
    }

    @GetMapping("/me/dashboard")
    @PreAuthorize("hasRole('DOCTOR')")
    public DoctorService.DoctorDashboard dashboard() {
        return doctorService.dashboard();
    }

    // ---------------------------------------------------------------- slot management

    @GetMapping("/me/slots")
    @PreAuthorize("hasRole('DOCTOR')")
    public List<SlotDto> mySlots(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) SlotStatus status) {
        return doctorService.mySlots(date, status);
    }

    @PostMapping("/me/slots")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<List<SlotDto>> createSlots(@Valid @RequestBody CreateSlotsRequest request) {
        return ResponseEntity.status(201).body(doctorService.createSlots(request));
    }

    @DeleteMapping("/me/slots/{id}")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<Void> deleteSlot(@PathVariable UUID id) {
        doctorService.deleteSlot(id);
        return ResponseEntity.noContent().build();
    }
}
