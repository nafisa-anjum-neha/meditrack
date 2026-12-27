package com.meditrack.appointment;

import static org.assertj.core.api.Assertions.assertThat;

import com.meditrack.AbstractIntegrationTest;
import com.meditrack.appointment.AppointmentDtos.AppointmentDto;
import com.meditrack.appointment.AppointmentDtos.CreateAppointmentRequest;
import com.meditrack.common.ApiException;
import com.meditrack.security.CurrentUser;
import com.meditrack.slot.AvailabilitySlot;
import com.meditrack.slot.SlotOwnerType;
import com.meditrack.slot.SlotStatus;
import com.meditrack.user.AccountStatus;
import com.meditrack.user.Role;
import com.meditrack.user.User;
import com.meditrack.user.UserRepository;
import com.meditrack.user.VerificationStatus;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.ActiveProfiles;

/**
 * Two (or more) patients racing to book the same slot: exactly one wins,
 * everyone else gets a conflict, and only one appointment row exists.
 */
@SpringBootTest
@ActiveProfiles("test")
class AppointmentConcurrencyTest extends AbstractIntegrationTest {

    @Autowired
    private AppointmentService appointmentService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private com.meditrack.slot.AvailabilitySlotRepository slotRepository;

    @Autowired
    private AppointmentRepository appointmentRepository;

    @Test
    void onlyOneConcurrentBookingSucceeds() throws Exception {
        User doctor = userRepository.save(User.builder()
                .email("doc-" + UUID.randomUUID() + "@test.dev")
                .passwordHash("x")
                .firstName("Conc")
                .lastName("Doctor")
                .role(Role.DOCTOR)
                .status(AccountStatus.ACTIVE)
                .emailVerified(true)
                .verificationStatus(VerificationStatus.APPROVED)
                .build());

        List<UUID> patientIds = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            User p = userRepository.save(User.builder()
                    .email("pat-" + i + "-" + UUID.randomUUID() + "@test.dev")
                    .passwordHash("x")
                    .firstName("Conc" + i)
                    .lastName("Patient")
                    .role(Role.PATIENT)
                    .status(AccountStatus.ACTIVE)
                    .emailVerified(true)
                    .build());
            patientIds.add(p.getId());
        }

        AvailabilitySlot slot = slotRepository.save(AvailabilitySlot.builder()
                .ownerType(SlotOwnerType.DOCTOR)
                .ownerId(doctor.getId())
                .startTime(Instant.now().plus(2, ChronoUnit.DAYS))
                .endTime(Instant.now().plus(2, ChronoUnit.DAYS).plus(30, ChronoUnit.MINUTES))
                .status(SlotStatus.AVAILABLE)
                .build());

        int participants = patientIds.size();
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(participants);
        try {
            List<Future<Object>> futures = new ArrayList<>();
            for (UUID patientId : patientIds) {
                futures.add(pool.submit(() -> {
                    start.await();
                    SecurityContextHolder.getContext().setAuthentication(
                            new UsernamePasswordAuthenticationToken(
                                    new CurrentUser(patientId, "pat@test.dev", Role.PATIENT), null, List.of()));
                    try {
                        return (Object) appointmentService.book(
                                new CreateAppointmentRequest(slot.getId(), "checkup"));
                    } catch (ApiException e) {
                        return (Object) e;
                    } finally {
                        SecurityContextHolder.clearContext();
                    }
                }));
            }
            start.countDown();

            int successes = 0;
            int conflicts = 0;
            for (Future<Object> f : futures) {
                Object result = f.get(30, TimeUnit.SECONDS);
                if (result instanceof AppointmentDto) {
                    successes++;
                } else if (result instanceof ApiException e) {
                    assertThat(e.getStatus().value()).isEqualTo(409);
                    conflicts++;
                } else {
                    throw new IllegalStateException("Unexpected result: " + result);
                }
            }

            assertThat(successes).isEqualTo(1);
            assertThat(conflicts).isEqualTo(participants - 1);
            assertThat(appointmentRepository.countByDoctorIdAndStatus(
                    doctor.getId(), AppointmentStatus.SCHEDULED)).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }
    }
}
