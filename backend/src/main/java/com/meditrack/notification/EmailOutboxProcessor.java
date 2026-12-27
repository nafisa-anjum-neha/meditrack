package com.meditrack.notification;

import com.meditrack.auth.EmailService;
import com.meditrack.config.AppProperties;
import com.meditrack.user.User;
import com.meditrack.user.UserRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Background worker that delivers queued notification emails with a bounded
 * retry policy (max 5 attempts), satisfying the notification engine's
 * "background job processing + retry mechanism" requirement.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class EmailOutboxProcessor {

    private static final int MAX_ATTEMPTS = 5;

    private final NotificationRepository repository;
    private final UserRepository userRepository;
    private final EmailService emailService;
    private final AppProperties properties;

    @Scheduled(fixedDelay = 30_000, initialDelay = 15_000)
    @Transactional
    public void processPending() {
        if (!properties.email().enabled()) {
            return;
        }
        List<Notification> pending = repository.findByEmailSentFalseAndEmailAttemptsLessThan(MAX_ATTEMPTS);
        for (Notification notification : pending) {
            User user = userRepository.findById(notification.getUserId()).orElse(null);
            if (user == null) {
                notification.setEmailSent(true);
                continue;
            }
            notification.setEmailAttempts(notification.getEmailAttempts() + 1);
            boolean ok = emailService.sendNotificationEmail(
                    user.getEmail(), notification.getTitle(), notification.getMessage());
            if (ok) {
                notification.setEmailSent(true);
                notification.setEmailError(null);
            } else {
                String error = "delivery failed";
                notification.setEmailError(error);
                if (notification.getEmailAttempts() >= MAX_ATTEMPTS) {
                    log.warn("Email for notification {} dropped after {} attempts", notification.getId(),
                            notification.getEmailAttempts());
                }
            }
        }
    }
}
