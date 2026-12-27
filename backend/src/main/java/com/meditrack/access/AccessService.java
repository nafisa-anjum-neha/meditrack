package com.meditrack.access;

import com.meditrack.access.AccessDtos.AccessRequestDto;
import com.meditrack.access.AccessDtos.CreateAccessRequestRequest;
import com.meditrack.access.AccessDtos.DecideAccessRequestRequest;
import com.meditrack.access.AccessDtos.PermissionDto;
import com.meditrack.audit.AuditService;
import com.meditrack.common.ApiException;
import com.meditrack.notification.NotificationService;
import com.meditrack.notification.NotificationType;
import com.meditrack.record.MedicalRecord;
import com.meditrack.record.MedicalRecordRepository;
import com.meditrack.security.CurrentUser;
import com.meditrack.security.SecurityUtils;
import com.meditrack.user.Role;
import com.meditrack.user.User;
import com.meditrack.user.UserRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Central authority for doctor/patient record visibility. Every read of a
 * medical record, patient timeline, note or prescription goes through these
 * checks.
 */
@Service
@RequiredArgsConstructor
public class AccessService {

    private final AccessRequestRepository requestRepository;
    private final RecordPermissionRepository permissionRepository;
    private final MedicalRecordRepository recordRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final AuditService auditService;

    // ---------------------------------------------------------------- checks

    /** True when the doctor holds an active permission for the given record. */
    @Transactional(readOnly = true)
    public boolean canReadRecord(UUID patientId, UUID doctorId, UUID recordId) {
        return permissionRepository.existsActiveForRecord(patientId, doctorId, recordId, Instant.now());
    }

    /** True when the doctor holds any active permission for the patient (ALL scope). */
    @Transactional(readOnly = true)
    public boolean canAccessPatient(UUID patientId, UUID doctorId) {
        return permissionRepository.existsActiveAny(patientId, doctorId, Instant.now());
    }

    /**
     * Central read check for a medical record: owner, admin, or a doctor with
     * an active permission covering this record.
     */
    @Transactional(readOnly = true)
    public void requireRecordRead(MedicalRecord record) {
        CurrentUser caller = SecurityUtils.currentUser();
        if (caller.role() == Role.ADMIN || record.getPatientId().equals(caller.id())) {
            return;
        }
        if (caller.role() == Role.DOCTOR && canReadRecord(record.getPatientId(), caller.id(), record.getId())) {
            return;
        }
        throw ApiException.forbidden("You do not have access to this record");
    }

    /** Read check for patient-level data (profile, timeline, notes). */
    @Transactional(readOnly = true)
    public void requirePatientAccess(UUID patientId) {
        CurrentUser caller = SecurityUtils.currentUser();
        if (caller.role() == Role.ADMIN || patientId.equals(caller.id())) {
            return;
        }
        if (caller.role() == Role.DOCTOR && canAccessPatient(patientId, caller.id())) {
            return;
        }
        throw ApiException.forbidden("You do not have access to this patient's records");
    }

    // ---------------------------------------------------------------- access requests

    @Transactional
    public AccessRequestDto request(CreateAccessRequestRequest request) {
        CurrentUser caller = SecurityUtils.currentUser();
        if (caller.role() != Role.DOCTOR) {
            throw ApiException.forbidden("Only doctors can request record access");
        }
        User patient = userRepository.findById(request.patientId())
                .orElseThrow(() -> ApiException.notFound("Patient not found"));
        if (patient.getRole() != Role.PATIENT) {
            throw ApiException.badRequest("Target user is not a patient");
        }
        if (request.recordId() != null) {
            MedicalRecord record = recordRepository.findById(request.recordId())
                    .orElseThrow(() -> ApiException.notFound("Record not found"));
            if (!record.getPatientId().equals(patient.getId())) {
                throw ApiException.badRequest("Record does not belong to this patient");
            }
        }
        requestRepository.findFirstByPatientIdAndDoctorIdAndStatus(
                        patient.getId(), caller.id(), AccessRequestStatus.PENDING)
                .ifPresent(existing -> {
                    throw ApiException.conflict("A pending access request already exists for this patient");
                });

        AccessRequest accessRequest = AccessRequest.builder()
                .patientId(patient.getId())
                .doctorId(caller.id())
                .recordId(request.recordId())
                .reason(request.reason())
                .build();
        requestRepository.save(accessRequest);

        notificationService.notify(patient.getId(), NotificationType.ACCESS_REQUESTED,
                "Doctor requested access",
                "Dr. " + userRepository.findById(caller.id()).map(User::fullName).orElse("")
                        + " requested access to your medical records"
                        + (request.reason() != null ? ". Reason: " + request.reason() : "."),
                "/app/access-requests");
        auditService.record("ACCESS.REQUESTED", "AccessRequest", accessRequest.getId().toString(),
                "patient=" + patient.getId());

        return toRequestDto(accessRequest);
    }

    @Transactional(readOnly = true)
    public List<AccessRequestDto> listRequests(AccessRequestStatus status) {
        CurrentUser caller = SecurityUtils.currentUser();
        UUID patientId = null;
        UUID doctorId = null;
        switch (caller.role()) {
            case DOCTOR -> doctorId = caller.id();
            case PATIENT -> patientId = caller.id();
            case ADMIN -> { /* unscoped */ }
            default -> throw ApiException.forbidden("This endpoint requires a scoped role");
        }
        return requestRepository.search(status, patientId, doctorId).stream().map(this::toRequestDto).toList();
    }

    @Transactional
    public AccessRequestDto decide(UUID requestId, DecideAccessRequestRequest request) {
        CurrentUser caller = SecurityUtils.currentUser();
        if (caller.role() != Role.PATIENT) {
            throw ApiException.forbidden("Only the patient can decide on access requests");
        }
        AccessRequest accessRequest = requestRepository.findById(requestId)
                .orElseThrow(() -> ApiException.notFound("Access request not found"));
        if (!accessRequest.getPatientId().equals(caller.id())) {
            throw ApiException.forbidden("This request belongs to another patient");
        }
        if (accessRequest.getStatus() != AccessRequestStatus.PENDING) {
            throw ApiException.conflict("Request has already been decided");
        }

        accessRequest.setDecisionNote(request.note());
        accessRequest.setDecidedAt(Instant.now());

        if (request.decision() == AccessDtos.Decision.REJECTED) {
            accessRequest.setStatus(AccessRequestStatus.REJECTED);
        } else {
            accessRequest.setStatus(AccessRequestStatus.APPROVED);
            List<UUID> recordIds = request.recordIds() == null || request.recordIds().isEmpty()
                    ? List.of((UUID) null)
                    : request.recordIds();
            for (UUID recordId : recordIds) {
                if (recordId != null) {
                    MedicalRecord record = recordRepository.findById(recordId)
                            .orElseThrow(() -> ApiException.notFound("Record not found"));
                    if (!record.getPatientId().equals(caller.id())) {
                        throw ApiException.forbidden("Record does not belong to you");
                    }
                }
                permissionRepository.save(RecordPermission.builder()
                        .patientId(caller.id())
                        .doctorId(accessRequest.getDoctorId())
                        .recordId(recordId)
                        .accessRequestId(accessRequest.getId())
                        .expiresAt(request.expiresAt())
                        .build());
            }
        }

        boolean approved = accessRequest.getStatus() == AccessRequestStatus.APPROVED;
        notificationService.notify(accessRequest.getDoctorId(),
                approved ? NotificationType.ACCESS_GRANTED : NotificationType.ACCESS_DENIED,
                approved ? "Record access granted" : "Record access denied",
                approved
                        ? "The patient granted you access to their medical records."
                        : "The patient denied your request to access their medical records.",
                "/app/patients");
        auditService.record("ACCESS.DECIDED", "AccessRequest", accessRequest.getId().toString(),
                accessRequest.getStatus().name());

        return toRequestDto(accessRequest);
    }

    // ---------------------------------------------------------------- permissions

    @Transactional(readOnly = true)
    public List<PermissionDto> listOwnPermissions() {
        CurrentUser caller = SecurityUtils.currentUser();
        if (caller.role() != Role.PATIENT) {
            throw ApiException.forbidden("Only patients have granted permissions");
        }
        return permissionRepository.findActiveByPatient(caller.id()).stream().map(this::toPermissionDto).toList();
    }

    @Transactional(readOnly = true)
    public List<PermissionDto> listDoctorPermissions() {
        CurrentUser caller = SecurityUtils.currentUser();
        if (caller.role() != Role.DOCTOR) {
            throw ApiException.forbidden("Only doctors hold record permissions");
        }
        return permissionRepository.findActiveByDoctor(caller.id(), Instant.now()).stream()
                .map(this::toPermissionDto).toList();
    }

    @Transactional
    public void revoke(UUID permissionId) {
        CurrentUser caller = SecurityUtils.currentUser();
        RecordPermission permission = permissionRepository.findById(permissionId)
                .orElseThrow(() -> ApiException.notFound("Permission not found"));
        if (caller.role() != Role.PATIENT || !permission.getPatientId().equals(caller.id())) {
            throw ApiException.forbidden("You can only revoke your own permissions");
        }
        if (permission.getRevokedAt() != null) {
            throw ApiException.conflict("Permission already revoked");
        }
        permission.setRevokedAt(Instant.now());
        notificationService.notify(permission.getDoctorId(), NotificationType.ACCESS_DENIED,
                "Record access revoked", "A patient revoked your access to their medical records.",
                "/app/patients");
        auditService.record("ACCESS.REVOKED", "RecordPermission", permission.getId().toString(),
                "doctor=" + permission.getDoctorId());
    }

    // ---------------------------------------------------------------- mapping

    private AccessRequestDto toRequestDto(AccessRequest r) {
        String patientName = userRepository.findById(r.getPatientId()).map(User::fullName).orElse("Unknown");
        String doctorName = userRepository.findById(r.getDoctorId()).map(User::fullName).orElse("Unknown");
        String recordTitle = r.getRecordId() == null ? null
                : recordRepository.findById(r.getRecordId()).map(MedicalRecord::getTitle).orElse(null);
        return new AccessRequestDto(r.getId(), r.getPatientId(), patientName, r.getDoctorId(), doctorName,
                r.getRecordId(), recordTitle, r.getReason(), r.getStatus(), r.getDecisionNote(),
                r.getRequestedAt(), r.getDecidedAt());
    }

    private PermissionDto toPermissionDto(RecordPermission p) {
        String patientName = userRepository.findById(p.getPatientId()).map(User::fullName).orElse("Unknown");
        String doctorName = userRepository.findById(p.getDoctorId()).map(User::fullName).orElse("Unknown");
        String status;
        if (p.getRevokedAt() != null) {
            status = "REVOKED";
        } else if (p.getExpiresAt() != null && p.getExpiresAt().isBefore(Instant.now())) {
            status = "EXPIRED";
        } else {
            status = "ACTIVE";
        }
        return new PermissionDto(p.getId(), p.getPatientId(), patientName, p.getDoctorId(), doctorName,
                p.getRecordId(), p.getRecordId() == null ? "ALL" : "SPECIFIC", p.getGrantedAt(), p.getExpiresAt(),
                p.getRevokedAt(), status);
    }
}
