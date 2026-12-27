package com.meditrack.appointment;

import com.meditrack.appointment.AppointmentDtos.AppointmentDto;
import com.meditrack.appointment.AppointmentDtos.CreateAppointmentRequest;
import com.meditrack.appointment.AppointmentDtos.RescheduleRequest;
import com.meditrack.appointment.AppointmentDtos.UpdateStatusRequest;
import com.meditrack.common.PageResponse;
import com.meditrack.security.SecurityUtils;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/appointments")
@RequiredArgsConstructor
public class AppointmentController {

    private final AppointmentService appointmentService;

    @PostMapping
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<AppointmentDto> book(@Valid @RequestBody CreateAppointmentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(appointmentService.book(request));
    }

    @GetMapping
    public PageResponse<AppointmentDto> list(
            @RequestParam(required = false) AppointmentStatus status,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return appointmentService.list(status, from, to, page, size);
    }

    @GetMapping("/{id}")
    public AppointmentDto get(@PathVariable UUID id) {
        return appointmentService.get(id);
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('PATIENT','DOCTOR','ADMIN')")
    public AppointmentDto updateStatus(@PathVariable UUID id, @Valid @RequestBody UpdateStatusRequest request) {
        return appointmentService.updateStatus(id, request);
    }

    @PatchMapping("/{id}/reschedule")
    @PreAuthorize("hasAnyRole('PATIENT','DOCTOR','ADMIN')")
    public AppointmentDto reschedule(@PathVariable UUID id, @Valid @RequestBody RescheduleRequest request) {
        return appointmentService.reschedule(id, request);
    }
}
