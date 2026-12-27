package com.meditrack.prescription;

import com.meditrack.access.AccessService;
import com.meditrack.appointment.Appointment;
import com.meditrack.appointment.AppointmentRepository;
import com.meditrack.audit.AuditService;
import com.meditrack.common.ApiException;
import com.meditrack.common.PageResponse;
import com.meditrack.doctor.DoctorProfileRepository;
import com.meditrack.notification.NotificationService;
import com.meditrack.notification.NotificationType;
import com.meditrack.prescription.PrescriptionDtos.CreatePrescriptionRequest;
import com.meditrack.prescription.PrescriptionDtos.PrescriptionDto;
import com.meditrack.prescription.PrescriptionDtos.PrescriptionItemDto;
import com.meditrack.security.CurrentUser;
import com.meditrack.security.SecurityUtils;
import com.meditrack.user.Role;
import com.meditrack.user.User;
import com.meditrack.user.UserRepository;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class PrescriptionService {

    private final PrescriptionRepository prescriptionRepository;
    private final PrescriptionItemRepository itemRepository;
    private final AppointmentRepository appointmentRepository;
    private final UserRepository userRepository;
    private final DoctorProfileRepository doctorProfileRepository;
    private final AccessService accessService;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final PdfService pdfService;

    // ---------------------------------------------------------------- create

    @Transactional
    public PrescriptionDto create(CreatePrescriptionRequest request) {
        CurrentUser caller = SecurityUtils.currentUser();
        if (caller.role() != Role.DOCTOR) {
            throw ApiException.forbidden("Only doctors can issue prescriptions");
        }

        UUID patientId;
        if (request.appointmentId() != null) {
            Appointment appointment = appointmentRepository.findById(request.appointmentId())
                    .orElseThrow(() -> ApiException.notFound("Appointment not found"));
            if (!appointment.getDoctorId().equals(caller.id())) {
                throw ApiException.forbidden("You can only prescribe for your own appointments");
            }
            patientId = appointment.getPatientId();
        } else if (request.patientId() != null) {
            patientId = request.patientId();
        } else {
            throw ApiException.badRequest("Either appointmentId or patientId is required");
        }

        User patient = userRepository.findById(patientId)
                .orElseThrow(() -> ApiException.notFound("Patient not found"));
        if (patient.getRole() != Role.PATIENT) {
            throw ApiException.badRequest("Target user is not a patient");
        }

        Prescription prescription = Prescription.builder()
                .appointmentId(request.appointmentId())
                .patientId(patientId)
                .doctorId(caller.id())
                .diagnosis(request.diagnosis().trim())
                .notes(request.notes())
                .build();
        prescriptionRepository.save(prescription);

        List<PrescriptionItem> items = new ArrayList<>();
        int order = 0;
        for (PrescriptionDtos.CreateItemRequest item : request.items()) {
            items.add(PrescriptionItem.builder()
                    .prescriptionId(prescription.getId())
                    .medicineName(item.medicineName().trim())
                    .dosage(item.dosage().trim())
                    .frequency(item.frequency().trim())
                    .duration(item.duration().trim())
                    .instructions(item.instructions())
                    .sortOrder(order++)
                    .build());
        }
        itemRepository.saveAll(items);

        String doctorName = userRepository.findById(caller.id()).map(User::fullName).orElse("Your doctor");
        notificationService.notify(patientId, NotificationType.PRESCRIPTION_CREATED,
                "New prescription",
                "Dr. " + doctorName.replaceFirst("^Dr\\.\\s*", "") + " issued a prescription for you: "
                        + request.diagnosis(),
                "/app/prescriptions");
        auditService.record("PRESCRIPTION.CREATED", "Prescription", prescription.getId().toString(),
                "patient=" + patientId);

        return toDto(prescription, items, new HashMap<>());
    }

    // ---------------------------------------------------------------- queries

    @Transactional(readOnly = true)
    public PageResponse<PrescriptionDto> list(UUID patientId, int page, int size) {
        CurrentUser caller = SecurityUtils.currentUser();
        UUID scopePatient = null;
        UUID scopeDoctor = null;
        switch (caller.role()) {
            case PATIENT -> scopePatient = caller.id();
            case DOCTOR -> {
                scopeDoctor = caller.id();
                if (patientId != null) {
                    accessService.requirePatientAccess(patientId);
                    scopePatient = patientId;
                }
            }
            case ADMIN -> scopePatient = patientId;
            default -> throw ApiException.forbidden("Prescriptions are not available for this role");
        }
        var result = prescriptionRepository.search(scopePatient, scopeDoctor,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
        Map<UUID, String> names = new HashMap<>();
        return PageResponse.from(result, p -> toDto(p, itemsOf(p), names));
    }

    @Transactional(readOnly = true)
    public PrescriptionDto get(UUID id) {
        Prescription prescription = requireAccess(id);
        return toDto(prescription, itemsOf(prescription), new HashMap<>());
    }

    @Transactional(readOnly = true)
    public byte[] pdf(UUID id) {
        Prescription prescription = requireAccess(id);
        return pdfService.prescriptionPdf(toDto(prescription, itemsOf(prescription), new HashMap<>()));
    }

    @Transactional(readOnly = true)
    public List<PrescriptionDto> listForPatient(UUID patientId) {
        accessService.requirePatientAccess(patientId);
        Map<UUID, String> names = new HashMap<>();
        return prescriptionRepository
                .search(patientId, null, PageRequest.of(0, 100)).stream()
                .map(p -> toDto(p, itemsOf(p), names))
                .toList();
    }

    // ---------------------------------------------------------------- helpers

    private Prescription requireAccess(UUID id) {
        Prescription prescription = prescriptionRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Prescription not found"));
        CurrentUser caller = SecurityUtils.currentUser();
        if (caller.role() == Role.ADMIN
                || prescription.getPatientId().equals(caller.id())
                || prescription.getDoctorId().equals(caller.id())) {
            return prescription;
        }
        if (caller.role() == Role.DOCTOR
                && accessService.canAccessPatient(prescription.getPatientId(), caller.id())) {
            return prescription;
        }
        throw ApiException.forbidden("You do not have access to this prescription");
    }

    private List<PrescriptionItem> itemsOf(Prescription prescription) {
        return itemRepository.findByPrescriptionIdOrderBySortOrderAsc(prescription.getId());
    }

    private PrescriptionDto toDto(Prescription p, List<PrescriptionItem> items, Map<UUID, String> nameCache) {
        String patientName = nameCache.computeIfAbsent(p.getPatientId(),
                id -> userRepository.findById(id).map(User::fullName).orElse("Unknown patient"));
        String doctorName = nameCache.computeIfAbsent(p.getDoctorId(),
                id -> userRepository.findById(id).map(User::fullName).orElse("Unknown doctor"));
        String specialization = doctorProfileRepository.findByUserId(p.getDoctorId())
                .map(com.meditrack.doctor.DoctorProfile::getSpecialization).orElse(null);
        List<PrescriptionItemDto> itemDtos = items.stream()
                .map(i -> new PrescriptionItemDto(i.getMedicineName(), i.getDosage(), i.getFrequency(),
                        i.getDuration(), i.getInstructions()))
                .toList();
        return new PrescriptionDto(p.getId(), p.getAppointmentId(), p.getPatientId(), patientName,
                p.getDoctorId(), doctorName, specialization, p.getDiagnosis(), p.getNotes(), itemDtos,
                p.getCreatedAt());
    }
}
