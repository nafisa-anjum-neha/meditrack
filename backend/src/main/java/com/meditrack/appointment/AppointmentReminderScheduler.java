package com.meditrack.appointment;

import com.meditrack.notification.NotificationService;
import com.meditrack.notification.NotificationType;
import com.meditrack.user.UserRepository;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Sends appointment reminders for consultations starting in the next 24h. */
@Slf4j
@Component
@RequiredArgsConstructor
public class AppointmentReminderScheduler {

    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("MMM d, yyyy HH:mm 'Dhaka time'")
            .withZone(ZoneId.of("Asia/Dhaka"));

    private final AppointmentRepository appointmentRepository;
    private final NotificationService notificationService;
    private final UserRepository userRepository;

    @Scheduled(fixedDelay = 300_000, initialDelay = 60_000)
    @Transactional
    public void sendReminders() {
        Instant now = Instant.now();
        List<Appointment> due = appointmentRepository.findDueReminders(now, now.plus(24, ChronoUnit.HOURS));
        for (Appointment appointment : due) {
            String start = TIME_FMT.format(appointment.getSlot().getStartTime());
            userRepository.findById(appointment.getDoctorId()).ifPresent(doctor ->
                    notificationService.notify(appointment.getPatientId(), NotificationType.APPOINTMENT_REMINDER,
                            "Appointment reminder",
                            "You have an appointment with Dr. " + doctor.getLastName() + " on " + start + ".",
                            "/app/appointments"));
            notificationService.notify(appointment.getDoctorId(), NotificationType.APPOINTMENT_REMINDER,
                    "Appointment reminder", "You have an appointment on " + start + ".", "/app/appointments");
            appointment.setReminderSent(true);
        }
        if (!due.isEmpty()) {
            log.info("Sent reminders for {} appointments", due.size());
        }
    }
}
