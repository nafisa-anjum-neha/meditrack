package com.meditrack.doctor;

import com.meditrack.access.AccessRequestRepository;
import com.meditrack.access.AccessRequestStatus;
import com.meditrack.appointment.AppointmentDtos.AppointmentDto;
import com.meditrack.appointment.AppointmentRepository;
import com.meditrack.appointment.AppointmentService;
import com.meditrack.audit.AuditService;
import com.meditrack.common.ApiException;
import com.meditrack.common.PageResponse;
import com.meditrack.doctor.DoctorDto.DoctorDetail;
import com.meditrack.doctor.DoctorDto.DoctorProfileResponse;
import com.meditrack.doctor.DoctorDto.DoctorSummary;
import com.meditrack.doctor.DoctorDto.UpdateDoctorProfileRequest;
import com.meditrack.patient.PatientDto.PatientNoteDto;
import com.meditrack.patient.PatientNote;
import com.meditrack.patient.PatientNoteRepository;
import com.meditrack.security.SecurityUtils;
import com.meditrack.slot.AvailabilitySlotRepository;
import com.meditrack.slot.SlotDto;
import com.meditrack.slot.SlotOwnerType;
import com.meditrack.slot.SlotService;
import com.meditrack.slot.SlotStatus;
import com.meditrack.user.User;
import com.meditrack.user.UserRepository;
import com.meditrack.user.VerificationStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class DoctorService {

    private final DoctorProfileRepository doctorProfileRepository;
    private final UserRepository userRepository;
    private final AvailabilitySlotRepository slotRepository;
    private final AppointmentRepository appointmentRepository;
    private final AppointmentService appointmentService;
    private final AccessRequestRepository accessRequestRepository;
    private final PatientNoteRepository noteRepository;
    private final SlotService slotService;
    private final AuditService auditService;

    // ---------------------------------------------------------------- public discovery

    @Transactional(readOnly = true)
    public PageResponse<DoctorSummary> search(String search, String specialization, String city, int page, int size) {
        String s = blankToNull(search);
        String spec = blankToNull(specialization);
        String c = blankToNull(city);
        var result = doctorProfileRepository.search(s, spec, c,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
        return PageResponse.from(result, row -> new DoctorSummary(
                row.profile().getId(),
                row.firstName(),
                row.lastName(),
                row.profile().getSpecialization(),
                row.profile().getQualifications(),
                row.profile().getExperienceYears(),
                row.profile().getClinicName(),
                row.profile().getCity(),
                row.profile().getConsultationFee()));
    }

    @Transactional(readOnly = true)
    public List<String> specializations() {
        return doctorProfileRepository.findApprovedSpecializations();
    }

    @Transactional(readOnly = true)
    public DoctorDetail detail(UUID id) {
        DoctorProfile profile = requireApprovedDoctor(id);
        List<Instant> nextSlots = slotRepository
                .findByOwnerIdAndStartTimeAfterOrderByStartTimeAsc(id, Instant.now())
                .stream()
                .filter(s -> s.getStatus() == SlotStatus.AVAILABLE)
                .limit(5)
                .map(com.meditrack.slot.AvailabilitySlot::getStartTime)
                .toList();
        User user = userRepository.findById(id).orElseThrow();
        DoctorSummary summary = new DoctorSummary(id, user.getFirstName(), user.getLastName(),
                profile.getSpecialization(), profile.getQualifications(), profile.getExperienceYears(),
                profile.getClinicName(), profile.getCity(), profile.getConsultationFee());
        return new DoctorDetail(summary, profile.getBio(), user.getPhone(), profile.getAddress(),
                user.getVerificationStatus(), nextSlots);
    }

    @Transactional(readOnly = true)
    public List<SlotDto> availableSlots(UUID doctorId, Instant from, Instant to) {
        requireApprovedDoctor(doctorId);
        return slotService.listSlots(doctorId, SlotOwnerType.DOCTOR, from, to, SlotStatus.AVAILABLE);
    }

    // ---------------------------------------------------------------- own profile

    @Transactional(readOnly = true)
    public DoctorProfileResponse me() {
        return toProfileResponse(requireOwnProfile());
    }

    @Transactional
    public DoctorProfileResponse updateMe(UpdateDoctorProfileRequest request) {
        DoctorProfile profile = requireOwnProfile();
        profile.setSpecialization(request.specialization().trim());
        profile.setQualifications(request.qualifications().trim());
        if (request.experienceYears() != null) {
            profile.setExperienceYears(request.experienceYears());
        }
        profile.setLicenseNumber(request.licenseNumber().trim());
        if (request.clinicName() != null) {
            profile.setClinicName(request.clinicName());
        }
        if (request.address() != null) {
            profile.setAddress(request.address());
        }
        if (request.city() != null) {
            profile.setCity(request.city());
        }
        if (request.consultationFee() != null) {
            profile.setConsultationFee(request.consultationFee());
        }
        if (request.bio() != null) {
            profile.setBio(request.bio());
        }
        auditService.record("DOCTOR.PROFILE_UPDATED", "DoctorProfile", profile.getId().toString(), null);
        return toProfileResponse(profile);
    }

    // ---------------------------------------------------------------- slots

    @Transactional(readOnly = true)
    public List<SlotDto> mySlots(LocalDate date, SlotStatus status) {
        UUID doctorId = SecurityUtils.currentUserId();
        Instant from;
        Instant to;
        if (date != null) {
            ZoneId zone = ZoneId.of("Asia/Dhaka");
            from = date.atStartOfDay(zone).toInstant();
            to = date.plusDays(1).atStartOfDay(zone).toInstant();
        } else {
            from = Instant.now();
            to = from.plus(30, java.time.temporal.ChronoUnit.DAYS);
        }
        return slotService.listSlots(doctorId, SlotOwnerType.DOCTOR, from, to, status);
    }

    @Transactional
    public List<SlotDto> createSlots(com.meditrack.doctor.DoctorDto.CreateSlotsRequest request) {
        UUID doctorId = SecurityUtils.currentUserId();
        return slotService.createSlots(doctorId, SlotOwnerType.DOCTOR, request.date(), request.startTime(),
                request.endTime(), request.slotMinutes());
    }

    @Transactional
    public void deleteSlot(UUID slotId) {
        slotService.deleteSlot(SecurityUtils.currentUserId(), SlotOwnerType.DOCTOR, slotId);
    }

    // ---------------------------------------------------------------- dashboard

    @Transactional(readOnly = true)
    public DoctorDashboard dashboard() {
        UUID doctorId = SecurityUtils.currentUserId();
        ZoneId zone = ZoneId.of("Asia/Dhaka");
        LocalDate today = LocalDate.now(zone);
        Instant dayStart = today.atStartOfDay(zone).toInstant();
        Instant dayEnd = today.plusDays(1).atStartOfDay(zone).toInstant();
        Instant monthStart = today.withDayOfMonth(1).atStartOfDay(zone).toInstant();
        Instant monthEnd = today.withDayOfMonth(1).plusMonths(1).atStartOfDay(zone).toInstant();

        long todayAppointments = appointmentRepository.countScheduledBetween(doctorId, dayStart, dayEnd);
        long pendingAccessRequests = accessRequestRepository.countByDoctorIdAndStatus(doctorId,
                AccessRequestStatus.PENDING);
        long totalPatients = appointmentRepository.findDistinctPatientIdsByDoctorId(doctorId).size();
        long monthAppointments = appointmentRepository.countScheduledBetween(doctorId, monthStart, monthEnd);

        List<AppointmentDto> upcoming = appointmentRepository
                .findUpcomingForDoctor(doctorId, Instant.now(), PageRequest.of(0, 5)).stream()
                .map(appointmentService::toDto).toList();

        List<PatientNoteDto> recentNotes = noteRepository
                .findByDoctorIdOrderByCreatedAtDesc(doctorId, PageRequest.of(0, 5)).stream()
                .map(n -> new PatientNoteDto(n.getId(),
                        userRepository.findById(n.getDoctorId()).map(User::fullName).orElse("Unknown"),
                        n.getNote(), n.getFollowUpDate(), n.getCreatedAt()))
                .toList();

        return new DoctorDashboard(todayAppointments, pendingAccessRequests, totalPatients, monthAppointments,
                upcoming, recentNotes);
    }

    // ---------------------------------------------------------------- helpers

    private DoctorProfile requireOwnProfile() {
        return doctorProfileRepository.findByUserId(SecurityUtils.currentUserId())
                .orElseThrow(() -> ApiException.notFound("Doctor profile not found"));
    }

    private DoctorProfile requireApprovedDoctor(UUID id) {
        DoctorProfile profile = doctorProfileRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Doctor not found"));
        User user = userRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Doctor not found"));
        if (user.getRole() != com.meditrack.user.Role.DOCTOR
                || user.getStatus() != com.meditrack.user.AccountStatus.ACTIVE
                || user.getVerificationStatus() != VerificationStatus.APPROVED) {
            throw ApiException.notFound("Doctor not found");
        }
        return profile;
    }

    private DoctorProfileResponse toProfileResponse(DoctorProfile profile) {
        User user = userRepository.findById(profile.getUserId()).orElseThrow();
        return new DoctorProfileResponse(
                user.getId(), user.getEmail(), user.getFirstName(), user.getLastName(), user.getPhone(),
                profile.getSpecialization(), profile.getQualifications(), profile.getExperienceYears(),
                profile.getLicenseNumber(), profile.getClinicName(), profile.getAddress(), profile.getCity(),
                profile.getConsultationFee(), profile.getBio(), user.getVerificationStatus(),
                user.isEmailVerified());
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    public record DoctorDashboard(
            long todayAppointments,
            long pendingAccessRequests,
            long totalPatients,
            long monthAppointments,
            List<AppointmentDto> upcoming,
            List<PatientNoteDto> recentNotes) {}
}
