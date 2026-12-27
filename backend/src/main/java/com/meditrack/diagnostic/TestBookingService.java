package com.meditrack.diagnostic;

import com.meditrack.audit.AuditService;
import com.meditrack.common.ApiException;
import com.meditrack.common.PageResponse;
import com.meditrack.diagnostic.CenterDto.CreateTestBookingRequest;
import com.meditrack.diagnostic.CenterDto.TestBookingDto;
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
import java.math.BigDecimal;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Patient-side test booking flows with the same concurrency guarantees as appointments. */
@Service
@RequiredArgsConstructor
public class TestBookingService {

    private final TestBookingRepository bookingRepository;
    private final DiagnosticTestRepository testRepository;
    private final DiagnosticCenterRepository centerRepository;
    private final AvailabilitySlotRepository slotRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final AuditService auditService;

    @Transactional
    public TestBookingDto create(CreateTestBookingRequest request) {
        CurrentUser caller = SecurityUtils.currentUser();
        if (caller.role() != Role.PATIENT) {
            throw ApiException.forbidden("Only patients can book diagnostic tests");
        }

        DiagnosticTest test = testRepository.findById(request.testId())
                .orElseThrow(() -> ApiException.notFound("Test not found"));
        if (!test.isActive()) {
            throw ApiException.unprocessable("This test is not currently available");
        }
        DiagnosticCenter center = centerRepository.findById(test.getCenterId())
                .orElseThrow(() -> ApiException.notFound("Center not found"));

        AvailabilitySlot slot = slotRepository.findByIdForUpdate(request.slotId())
                .orElseThrow(() -> ApiException.notFound("Slot not found"));
        if (slot.getOwnerType() != SlotOwnerType.CENTER) {
            throw ApiException.badRequest("Slot does not belong to a diagnostic center");
        }
        if (!slot.getOwnerId().equals(center.getUserId())) {
            throw ApiException.badRequest("Slot does not belong to this center");
        }
        if (!slot.isAvailable()) {
            throw ApiException.conflict("This slot has already been booked");
        }
        if (slot.getStartTime().isBefore(Instant.now())) {
            throw ApiException.conflict("Cannot book a slot in the past");
        }

        TestBooking booking = TestBooking.builder()
                .patientId(caller.id())
                .centerId(center.getId())
                .testId(test.getId())
                .slot(slot)
                .notes(request.notes())
                .build();
        try {
            bookingRepository.saveAndFlush(booking);
        } catch (DataIntegrityViolationException ex) {
            throw ApiException.conflict("This slot was just taken, please pick another one");
        }
        slot.setStatus(SlotStatus.BOOKED);

        String patientName = userRepository.findById(caller.id()).map(User::fullName).orElse("A patient");
        notificationService.notify(center.getUserId(), NotificationType.TEST_BOOKED,
                "New test booking",
                patientName + " booked " + test.getName() + " for "
                        + slot.getStartTime() + ".", "/app/bookings");
        notificationService.notify(caller.id(), NotificationType.TEST_BOOKED,
                "Test booking confirmed",
                "Your " + test.getName() + " booking at " + center.getCenterName() + " is confirmed for "
                        + slot.getStartTime() + ".", "/app/test-bookings");
        auditService.record("TEST_BOOKING.CREATED", "TestBooking", booking.getId().toString(),
                "test=" + test.getId());

        return toDto(booking, new HashMap<>());
    }

    @Transactional(readOnly = true)
    public PageResponse<TestBookingDto> list(TestBookingStatus status, int page, int size) {
        CurrentUser caller = SecurityUtils.currentUser();
        UUID patientId = null;
        UUID centerId = null;
        switch (caller.role()) {
            case PATIENT -> patientId = caller.id();
            case CENTER -> centerId = centerRepository.findByUserId(caller.id())
                    .map(DiagnosticCenter::getId)
                    .orElseThrow(() -> ApiException.notFound("Center profile not found"));
            case ADMIN -> { /* unscoped */ }
            default -> throw ApiException.forbidden("Test bookings are not available for this role");
        }
        var result = bookingRepository.search(patientId, centerId, status,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
        Map<UUID, String> names = new HashMap<>();
        return PageResponse.from(result, b -> toDto(b, names));
    }

    @Transactional(readOnly = true)
    public TestBookingDto get(UUID id) {
        TestBooking booking = requireBooking(id);
        requireParticipant(booking);
        return toDto(booking, new HashMap<>());
    }

    @Transactional
    public TestBookingDto cancel(UUID id) {
        CurrentUser caller = SecurityUtils.currentUser();
        TestBooking booking = requireBooking(id);
        if (caller.role() != Role.PATIENT || !booking.getPatientId().equals(caller.id())) {
            throw ApiException.forbidden("Only the booking patient can cancel this booking");
        }
        if (booking.getStatus() != TestBookingStatus.BOOKED) {
            throw ApiException.conflict("Only bookings that have not started can be cancelled");
        }
        booking.setStatus(TestBookingStatus.CANCELLED);
        booking.getSlot().setStatus(SlotStatus.AVAILABLE);

        notificationService.notify(booking.getCenterId() == null ? caller.id() : centerUserId(booking),
                NotificationType.TEST_BOOKED,
                "Test booking cancelled",
                "A patient cancelled their booking for " + testName(booking) + ".", "/app/bookings");
        auditService.record("TEST_BOOKING.CANCELLED", "TestBooking", id.toString(), null);
        return toDto(booking, new HashMap<>());
    }

    // ---------------------------------------------------------------- helpers

    private TestBooking requireBooking(UUID id) {
        return bookingRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Booking not found"));
    }

    private void requireParticipant(TestBooking booking) {
        CurrentUser caller = SecurityUtils.currentUser();
        if (caller.role() == Role.ADMIN) {
            return;
        }
        if (booking.getPatientId().equals(caller.id())) {
            return;
        }
        if (caller.role() == Role.CENTER && centerRepository.findByUserId(caller.id())
                .map(c -> c.getId().equals(booking.getCenterId())).orElse(false)) {
            return;
        }
        throw ApiException.forbidden("You are not part of this booking");
    }

    private UUID centerUserId(TestBooking booking) {
        return centerRepository.findById(booking.getCenterId())
                .map(DiagnosticCenter::getUserId)
                .orElse(null);
    }

    private String testName(TestBooking booking) {
        return testRepository.findById(booking.getTestId())
                .map(DiagnosticTest::getName)
                .orElse("this test");
    }

    private TestBookingDto toDto(TestBooking b, Map<UUID, String> nameCache) {
        String patientName = nameCache.computeIfAbsent(b.getPatientId(),
                id -> userRepository.findById(id).map(User::fullName).orElse("Unknown patient"));
        String centerName = centerRepository.findById(b.getCenterId())
                .map(DiagnosticCenter::getCenterName).orElse("Unknown center");
        DiagnosticTest test = testRepository.findById(b.getTestId()).orElse(null);
        String testName = test != null ? test.getName() : "Unknown test";
        BigDecimal price = test != null ? test.getPrice() : BigDecimal.ZERO;
        return new TestBookingDto(
                b.getId(), b.getPatientId(), patientName, b.getCenterId(), centerName, b.getTestId(), testName,
                price, b.getSlot().getId(), b.getSlot().getStartTime(), b.getSlot().getEndTime(),
                b.getStatus().name(), b.getNotes(), b.getReportObjectKey() != null, b.getCreatedAt());
    }
}
