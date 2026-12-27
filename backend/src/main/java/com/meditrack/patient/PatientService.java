package com.meditrack.patient;

import com.meditrack.access.AccessRequestRepository;
import com.meditrack.access.AccessRequestStatus;
import com.meditrack.access.AccessService;
import com.meditrack.access.RecordPermissionRepository;
import com.meditrack.appointment.AppointmentDtos.AppointmentDto;
import com.meditrack.appointment.AppointmentRepository;
import com.meditrack.appointment.AppointmentService;
import com.meditrack.audit.AuditService;
import com.meditrack.common.ApiException;
import com.meditrack.common.PageResponse;
import com.meditrack.notification.NotificationService;
import com.meditrack.notification.NotificationType;
import com.meditrack.patient.PatientDto.CreateNoteRequest;
import com.meditrack.patient.PatientDto.NextFollowUp;
import com.meditrack.patient.PatientDto.PatientDashboard;
import com.meditrack.patient.PatientDto.PatientNoteDto;
import com.meditrack.patient.PatientDto.PatientProfileResponse;
import com.meditrack.patient.PatientDto.PatientSummary;
import com.meditrack.patient.PatientDto.TimelineEvent;
import com.meditrack.patient.PatientDto.UpdatePatientProfileRequest;
import com.meditrack.prescription.PrescriptionRepository;
import com.meditrack.record.MedicalRecordRepository;
import com.meditrack.record.RecordDtos.MedicalRecordDto;
import com.meditrack.record.RecordService;
import com.meditrack.security.CurrentUser;
import com.meditrack.security.SecurityUtils;
import com.meditrack.user.Role;
import com.meditrack.user.User;
import com.meditrack.user.UserRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class PatientService {

    private final PatientProfileRepository profileRepository;
    private final PatientNoteRepository noteRepository;
    private final UserRepository userRepository;
    private final AppointmentRepository appointmentRepository;
    private final AppointmentService appointmentService;
    private final MedicalRecordRepository recordRepository;
    private final RecordService recordService;
    private final PrescriptionRepository prescriptionRepository;
    private final AccessRequestRepository accessRequestRepository;
    private final RecordPermissionRepository permissionRepository;
    private final AccessService accessService;
    private final NotificationService notificationService;
    private final AuditService auditService;

    // ---------------------------------------------------------------- profile

    @Transactional
    public PatientProfileResponse me() {
        User user = requireUser(SecurityUtils.currentUserId());
        PatientProfile profile = getOrCreate(user.getId());
        return toProfile(user, profile);
    }

    @Transactional
    public PatientProfileResponse updateMe(UpdatePatientProfileRequest request) {
        User user = requireUser(SecurityUtils.currentUserId());
        PatientProfile profile = getOrCreate(user.getId());
        if (request.dateOfBirth() != null) {
            profile.setDateOfBirth(request.dateOfBirth());
        }
        if (request.gender() != null) {
            profile.setGender(request.gender());
        }
        if (request.bloodGroup() != null) {
            profile.setBloodGroup(request.bloodGroup());
        }
        if (request.address() != null) {
            profile.setAddress(request.address());
        }
        if (request.allergies() != null) {
            profile.setAllergies(request.allergies());
        }
        if (request.medicalHistory() != null) {
            profile.setMedicalHistory(request.medicalHistory());
        }
        if (request.emergencyContactName() != null) {
            profile.setEmergencyContactName(request.emergencyContactName());
        }
        if (request.emergencyContactPhone() != null) {
            profile.setEmergencyContactPhone(request.emergencyContactPhone());
        }
        auditService.record("PATIENT.PROFILE_UPDATED", "PatientProfile", user.getId().toString(), null);
        return toProfile(user, profile);
    }

    @Transactional(readOnly = true)
    public PatientProfileResponse getPatient(UUID id) {
        accessService.requirePatientAccess(id);
        User user = requireUser(id);
        if (user.getRole() != Role.PATIENT) {
            throw ApiException.notFound("Patient not found");
        }
        return toProfile(user, getOrCreate(id));
    }

    /** Doctor's patient list: anyone they hold an appointment or permission with. */
    @Transactional(readOnly = true)
    public List<PatientSummary> listForDoctor() {
        CurrentUser caller = SecurityUtils.currentUser();
        if (caller.role() != Role.DOCTOR) {
            throw ApiException.forbidden("Only doctors can list patients");
        }
        Set<UUID> ids = new HashSet<>(appointmentRepository.findDistinctPatientIdsByDoctorId(caller.id()));
        permissionRepository.findActiveByDoctor(caller.id(), Instant.now())
                .forEach(p -> ids.add(p.getPatientId()));
        if (ids.isEmpty()) {
            return List.of();
        }
        return userRepository.findAllById(ids).stream()
                .filter(u -> u.getRole() == Role.PATIENT)
                .map(this::toSummary)
                .sorted(Comparator.comparing(PatientSummary::fullName))
                .toList();
    }

    // ---------------------------------------------------------------- dashboard

    @Transactional(readOnly = true)
    public PatientDashboard dashboard() {
        UUID patientId = SecurityUtils.currentUserId();
        Instant now = Instant.now();

        List<AppointmentDto> upcoming = appointmentRepository
                .findUpcomingForPatient(patientId, now, PageRequest.of(0, 5)).stream()
                .map(appointmentService::toDto).toList();

        List<MedicalRecordDto> recentRecords = recordRepository
                .search(patientId, null, null, PageRequest.of(0, 5)).stream()
                .map(recordService::toDto).toList();

        long activePrescriptions = prescriptionRepository.countByPatientId(patientId);
        long unreadNotifications = notificationService.unreadCount(patientId);
        long pendingAccessRequests = accessRequestRepository.countByPatientIdAndStatus(patientId,
                AccessRequestStatus.PENDING);

        NextFollowUp nextFollowUp = noteRepository
                .findByPatientIdOrderByCreatedAtDesc(patientId, PageRequest.of(0, 50)).stream()
                .filter(n -> n.getFollowUpDate() != null && !n.isFollowUpReminded())
                .filter(n -> !n.getFollowUpDate().isBefore(LocalDate.now()))
                .min(Comparator.comparing(PatientNote::getFollowUpDate))
                .map(n -> new NextFollowUp(n.getFollowUpDate(),
                        userRepository.findById(n.getDoctorId()).map(User::fullName).orElse("Unknown doctor")))
                .orElse(null);

        return new PatientDashboard(upcoming, recentRecords, activePrescriptions, unreadNotifications,
                pendingAccessRequests, nextFollowUp);
    }

    // ---------------------------------------------------------------- notes

    @Transactional(readOnly = true)
    public List<PatientNoteDto> listNotes(UUID patientId) {
        accessService.requirePatientAccess(patientId);
        return noteRepository.findByPatientIdOrderByCreatedAtDesc(patientId, PageRequest.of(0, 100)).stream()
                .map(n -> new PatientNoteDto(n.getId(),
                        userRepository.findById(n.getDoctorId()).map(User::fullName).orElse("Unknown doctor"),
                        n.getNote(), n.getFollowUpDate(), n.getCreatedAt()))
                .toList();
    }

    @Transactional
    public PatientNoteDto createNote(UUID patientId, CreateNoteRequest request) {
        CurrentUser caller = SecurityUtils.currentUser();
        if (caller.role() != Role.DOCTOR) {
            throw ApiException.forbidden("Only doctors can add clinical notes");
        }
        User patient = requireUser(patientId);
        if (patient.getRole() != Role.PATIENT) {
            throw ApiException.notFound("Patient not found");
        }

        PatientNote note = PatientNote.builder()
                .patientId(patientId)
                .doctorId(caller.id())
                .note(request.note().trim())
                .followUpDate(request.followUpDate())
                .build();
        noteRepository.save(note);

        notificationService.notify(patientId, NotificationType.SYSTEM,
                "New clinical note from Dr. " + userRepository.findById(caller.id()).map(User::getLastName).orElse(""),
                request.followUpDate() != null
                        ? "A note was added to your record with a follow-up on " + request.followUpDate() + "."
                        : "A note was added to your medical record.",
                "/app/records");
        auditService.record("PATIENT.NOTE_CREATED", "PatientNote", note.getId().toString(),
                "patient=" + patientId);

        return new PatientNoteDto(note.getId(),
                userRepository.findById(caller.id()).map(User::fullName).orElse("Unknown"), note.getNote(),
                note.getFollowUpDate(), note.getCreatedAt());
    }

    // ---------------------------------------------------------------- timeline

    @Transactional(readOnly = true)
    public PageResponse<TimelineEvent> timeline(UUID patientId, int page, int size) {
        accessService.requirePatientAccess(patientId);
        int safeSize = Math.min(Math.max(size, 1), 100);
        int safePage = Math.max(page, 0);

        List<TimelineEvent> events = new ArrayList<>();

        appointmentRepository.search(patientId, null, null, null, null, PageRequest.of(0, 50))
                .forEach(a -> events.add(new TimelineEvent(
                        a.getSlot().getStartTime(),
                        "APPOINTMENT",
                        "Appointment " + a.getStatus().name().toLowerCase(),
                        "With " + userRepository.findById(a.getDoctorId()).map(User::fullName).orElse("doctor")
                                + " — " + a.getReason(),
                        a.getId())));

        recordRepository.search(patientId, null, null, PageRequest.of(0, 50)).forEach(r -> events.add(
                new TimelineEvent(r.getCreatedAt(), "RECORD", r.getTitle(),
                        r.getCategory() + " record uploaded", r.getId())));

        prescriptionRepository.findByPatientIdOrderByCreatedAtDesc(patientId, PageRequest.of(0, 50))
                .forEach(p -> events.add(new TimelineEvent(p.getCreatedAt(), "PRESCRIPTION",
                        "Prescription issued", p.getDiagnosis(), p.getId())));

        noteRepository.findByPatientIdOrderByCreatedAtDesc(patientId, PageRequest.of(0, 50))
                .forEach(n -> events.add(new TimelineEvent(n.getCreatedAt(), "NOTE",
                        "Clinical note" + (n.getFollowUpDate() != null
                                ? " — follow-up " + n.getFollowUpDate()
                                : ""),
                        truncate(n.getNote(), 140), n.getId())));

        events.sort(Comparator.comparing(TimelineEvent::at).reversed());
        long total = events.size();
        List<TimelineEvent> slice = events.stream().skip((long) safePage * safeSize).limit(safeSize).toList();
        int totalPages = (int) Math.ceil(total / (double) safeSize);
        return new PageResponse<>(slice, safePage, safeSize, total, totalPages,
                safePage * safeSize + slice.size() >= total);
    }

    // ---------------------------------------------------------------- helpers

    private User requireUser(UUID id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("User not found"));
        return user;
    }

    private PatientProfile getOrCreate(UUID userId) {
        return profileRepository.findByUserId(userId).orElseGet(() ->
                profileRepository.save(PatientProfile.builder().userId(userId).build()));
    }

    private PatientProfileResponse toProfile(User user, PatientProfile p) {
        return new PatientProfileResponse(
                user.getId(), user.getEmail(), user.getFirstName(), user.getLastName(), user.getPhone(),
                p.getDateOfBirth(), p.getGender(), p.getBloodGroup(), p.getAddress(), p.getAllergies(),
                p.getMedicalHistory(), p.getEmergencyContactName(), p.getEmergencyContactPhone(),
                user.isEmailVerified());
    }

    private PatientSummary toSummary(User user) {
        PatientProfile p = profileRepository.findByUserId(user.getId()).orElse(null);
        return new PatientSummary(user.getId(), user.fullName(), user.getEmail(), user.getPhone(),
                p != null ? p.getDateOfBirth() : null, p != null ? p.getGender() : null,
                p != null ? p.getBloodGroup() : null);
    }

    private String truncate(String value, int max) {
        if (value == null) {
            return null;
        }
        return value.length() <= max ? value : value.substring(0, max) + "…";
    }
}
