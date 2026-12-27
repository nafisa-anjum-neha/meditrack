package com.meditrack.appointment;

import com.meditrack.appointment.AppointmentDtos.AppointmentDto;
import com.meditrack.appointment.AppointmentDtos.CreateAppointmentRequest;
import com.meditrack.appointment.AppointmentDtos.RescheduleRequest;
import com.meditrack.appointment.AppointmentDtos.UpdateStatusRequest;
import com.meditrack.audit.AuditService;
import com.meditrack.common.ApiException;
import com.meditrack.common.PageResponse;
import com.meditrack.config.AppProperties;
import com.meditrack.doctor.DoctorProfileRepository;
import com.meditrack.notification.NotificationService;
import com.meditrack.notification.NotificationType;
import com.meditrack.security.CurrentUser;
import com.meditrack.security.SecurityUtils;
import com.meditrack.slot.AvailabilitySlot;
import com.meditrack.slot.AvailabilitySlotRepository;
import com.meditrack.slot.SlotOwnerType;
import com.meditrack.slot.SlotStatus;
import com.meditrack.user.Role;
import com.meditrack.user.User;
import com.meditrack.user.UserRepository;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Appointment booking with concurrency control: slots are locked
 * pessimistically ({@code SELECT ... FOR UPDATE}) during booking, appointments
 * carry optimistic {@code @Version} locking for status transitions, and a
 * partial unique index on active slot usage backstops double-booking.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final AvailabilitySlotRepository slotRepository;
    private final UserRepository userRepository;
    private final DoctorProfileRepository doctorProfileRepository;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final AppProperties properties;

    /** Notification timestamps in the configured zone (default Asia/Dhaka). */
    private DateTimeFormatter timeFmt() {
        return DateTimeFormatter.ofPattern("MMM d, yyyy HH:mm 'Dhaka time'")
                .withZone(ZoneId.of(properties.appointment().timeZone()));
    }

    // ---------------------------------------------------------------- booking

    @Transactional
    public AppointmentDto book(CreateAppointmentRequest request) {
        CurrentUser caller = SecurityUtils.currentUser();
        if (caller.role() != Role.PATIENT) {
            throw ApiException.forbidden("Only patients can book appointments");
        }
        if (request.slotId() == null) {
            throw ApiException.badRequest("slotId is required");
        }

        AvailabilitySlot slot = slotRepository.findByIdForUpdate(request.slotId())
                .orElseThrow(() -> ApiException.notFound("Slot not found"));
        if (slot.getOwnerType() != SlotOwnerType.DOCTOR) {
            throw ApiException.badRequest("This slot is not a doctor consultation slot");
        }
        if (!slot.isAvailable()) {
            throw ApiException.conflict("This slot has already been booked");
        }
        if (slot.getStartTime().isBefore(Instant.now())) {
            throw ApiException.conflict("Cannot book a slot in the past");
        }

        User doctor = userRepository.findById(slot.getOwnerId())
                .orElseThrow(() -> ApiException.notFound("Doctor not found"));
        if (doctor.getVerificationStatus() != com.meditrack.user.VerificationStatus.APPROVED) {
            throw ApiException.unprocessable("This doctor is not verified yet");
        }

        Appointment appointment = Appointment.builder()
                .patientId(caller.id())
                .doctorId(doctor.getId())
                .slot(slot)
                .reason(request.reason())
                .build();
        try {
            appointmentRepository.saveAndFlush(appointment);
        } catch (DataIntegrityViolationException ex) {
            throw ApiException.conflict("This slot was just taken, please pick another one");
        }
        slot.setStatus(SlotStatus.BOOKED);

        String patientName = userRepository.findById(caller.id())
                .map(User::fullName).orElse("A patient");
        String start = timeFmt().format(slot.getStartTime());
        notificationService.notify(doctor.getId(), NotificationType.APPOINTMENT_BOOKED,
                "New appointment booked",
                patientName + " booked an appointment for " + start + ".", "/app/appointments");
        notificationService.notify(caller.id(), NotificationType.APPOINTMENT_BOOKED,
                "Appointment booked",
                "Your appointment with Dr. " + doctor.getLastName() + " is confirmed for " + start + ".",
                "/app/appointments");
        auditService.record("APPOINTMENT.BOOKED", "Appointment", appointment.getId().toString(),
                "slot=" + slot.getId());

        return toDto(appointment, new HashMap<>(), new HashMap<>());
    }

    // ---------------------------------------------------------------- queries

    @Transactional(readOnly = true)
    public PageResponse<AppointmentDto> list(AppointmentStatus status, Instant from, Instant to, int page, int size) {
        UUID patientId = null;
        UUID doctorId = null;
        switch (SecurityUtils.currentRole()) {
            case PATIENT -> patientId = SecurityUtils.currentUserId();
            case DOCTOR -> doctorId = SecurityUtils.currentUserId();
            case ADMIN -> { /* unscoped */ }
            default -> throw ApiException.forbidden("Appointments are not available for this role");
        }
        // Default unbounded range instead of passing null Instants: PostgreSQL
        // cannot infer the type of a null timestamp parameter ("could not
        // determine data type of parameter") in the optional-filter JPQL.
        if (from == null) {
            from = Instant.EPOCH;
        }
        if (to == null) {
            to = Instant.parse("9999-12-31T23:59:59Z");
        }
        var result = appointmentRepository.search(patientId, doctorId, status, from, to,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
        Map<UUID, String> names = new HashMap<>();
        Map<UUID, String> specs = new HashMap<>();
        return PageResponse.from(result, a -> toDto(a, names, specs));
    }

    @Transactional(readOnly = true)
    public AppointmentDto get(UUID id) {
        Appointment appointment = appointmentRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Appointment not found"));
        requireParticipant(appointment);
        return toDto(appointment, new HashMap<>(), new HashMap<>());
    }

    // ---------------------------------------------------------------- transitions

    @Transactional
    public AppointmentDto updateStatus(UUID id, UpdateStatusRequest request) {
        Appointment appointment = appointmentRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Appointment not found"));
        CurrentUser caller = requireParticipant(appointment);
        AppointmentStatus target = request.status();
        if (target == null || target == AppointmentStatus.SCHEDULED) {
            throw ApiException.badRequest("Invalid target status");
        }
        if (appointment.getStatus() != AppointmentStatus.SCHEDULED) {
            throw ApiException.conflict("Appointment is already " + appointment.getStatus().name().toLowerCase());
        }
        if (caller.role() == Role.PATIENT && target != AppointmentStatus.CANCELLED) {
            throw ApiException.forbidden("Patients can only cancel appointments");
        }

        appointment.setStatus(target);
        if (target == AppointmentStatus.CANCELLED) {
            appointment.setCancelNote(request.note());
            appointment.getSlot().setStatus(SlotStatus.AVAILABLE);
        }

        String start = timeFmt().format(appointment.getSlot().getStartTime());
        String patientMsg = switch (target) {
            case COMPLETED -> "Your appointment on " + start + " was marked completed.";
            case NO_SHOW -> "Your appointment on " + start + " was marked as a no-show.";
            case CANCELLED -> "Your appointment on " + start + " was cancelled"
                    + (request.note() != null ? ": " + request.note() : "") + ".";
            default -> "Appointment status updated.";
        };
        String doctorMsg = switch (target) {
            case COMPLETED -> "Appointment on " + start + " marked completed.";
            case NO_SHOW -> "Patient did not attend the appointment on " + start + ".";
            case CANCELLED -> "Appointment on " + start + " was cancelled by the patient.";
            default -> "Appointment status updated.";
        };
        NotificationType type = target == AppointmentStatus.CANCELLED
                ? NotificationType.APPOINTMENT_CANCELLED
                : NotificationType.SYSTEM;
        notificationService.notify(appointment.getPatientId(), type, "Appointment update", patientMsg,
                "/app/appointments");
        notificationService.notify(appointment.getDoctorId(), type, "Appointment update", doctorMsg,
                "/app/appointments");
        auditService.record("APPOINTMENT.STATUS", "Appointment", id.toString(), target.name());

        return toDto(appointment, new HashMap<>(), new HashMap<>());
    }

    @Transactional
    public AppointmentDto reschedule(UUID id, RescheduleRequest request) {
        Appointment appointment = appointmentRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Appointment not found"));
        requireParticipant(appointment);
        if (appointment.getStatus() != AppointmentStatus.SCHEDULED) {
            throw ApiException.conflict("Only scheduled appointments can be rescheduled");
        }
        if (request.slotId() == null) {
            throw ApiException.badRequest("slotId is required");
        }

        AvailabilitySlot newSlot = slotRepository.findByIdForUpdate(request.slotId())
                .orElseThrow(() -> ApiException.notFound("Target slot not found"));
        if (newSlot.getOwnerType() != SlotOwnerType.DOCTOR) {
            throw ApiException.badRequest("Target slot is not a doctor consultation slot");
        }
        if (!newSlot.getOwnerId().equals(appointment.getDoctorId())) {
            throw ApiException.badRequest("Appointments can only be rescheduled within the same doctor's slots");
        }
        if (!newSlot.isAvailable()) {
            throw ApiException.conflict("Target slot is already booked");
        }
        if (newSlot.getStartTime().isBefore(Instant.now())) {
            throw ApiException.conflict("Cannot reschedule into the past");
        }

        AvailabilitySlot oldSlot = appointment.getSlot();
        oldSlot.setStatus(SlotStatus.AVAILABLE);
        newSlot.setStatus(SlotStatus.BOOKED);
        appointment.setSlot(newSlot);

        String start = timeFmt().format(newSlot.getStartTime());
        notificationService.notify(appointment.getPatientId(), NotificationType.SYSTEM,
                "Appointment rescheduled", "Your appointment was moved to " + start + ".", "/app/appointments");
        notificationService.notify(appointment.getDoctorId(), NotificationType.SYSTEM,
                "Appointment rescheduled", "Appointment moved to " + start + ".", "/app/appointments");
        auditService.record("APPOINTMENT.RESCHEDULED", "Appointment", id.toString(), "slot=" + newSlot.getId());

        return toDto(appointment, new HashMap<>(), new HashMap<>());
    }

    /** Public mapper used by dashboards in other modules. */
    public AppointmentDto toDto(Appointment appointment) {
        return toDto(appointment, new HashMap<>(), new HashMap<>());
    }

    // ---------------------------------------------------------------- helpers

    private CurrentUser requireParticipant(Appointment appointment) {
        CurrentUser caller = SecurityUtils.currentUser();
        boolean participant = appointment.getPatientId().equals(caller.id())
                || appointment.getDoctorId().equals(caller.id());
        if (caller.role() == Role.ADMIN) {
            return caller;
        }
        if (!participant) {
            throw ApiException.forbidden("You are not part of this appointment");
        }
        return caller;
    }

    private AppointmentDto toDto(Appointment a, Map<UUID, String> nameCache, Map<UUID, String> specCache) {
        String patientName = nameCache.computeIfAbsent(a.getPatientId(),
                id -> userRepository.findById(id).map(User::fullName).orElse("Unknown patient"));
        String doctorName = nameCache.computeIfAbsent(a.getDoctorId(),
                id -> userRepository.findById(id).map(User::fullName).orElse("Unknown doctor"));
        String specialization = specCache.computeIfAbsent(a.getDoctorId(),
                id -> doctorProfileRepository.findByUserId(id)
                        .map(com.meditrack.doctor.DoctorProfile::getSpecialization).orElse(null));
        return new AppointmentDto(
                a.getId(),
                a.getPatientId(),
                patientName,
                a.getDoctorId(),
                doctorName,
                specialization,
                a.getSlot().getId(),
                a.getSlot().getStartTime(),
                a.getSlot().getEndTime(),
                a.getStatus(),
                a.getReason(),
                a.getNotes(),
                a.getCancelNote(),
                a.getCreatedAt());
    }
}
