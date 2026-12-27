package com.meditrack.notification;

import com.meditrack.common.ApiException;
import com.meditrack.common.PageResponse;
import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class NotificationService {

    public record NotificationDto(
            UUID id,
            NotificationType type,
            String title,
            String message,
            String link,
            boolean read,
            Instant createdAt) {}

    public record UnreadCountResponse(long count) {}

    private final NotificationRepository repository;
    private final SseEmitterManager sseManager;
    private final com.meditrack.config.AppProperties properties;

    /** Creates an in-app notification, pushes it over SSE and queues an email. */
    @Transactional
    public Notification notify(UUID userId, NotificationType type, String title, String message, String link) {
        Notification notification = Notification.builder()
                .userId(userId)
                .type(type)
                .title(title)
                .message(message)
                .link(link)
                .emailSent(!properties.email().enabled())
                .build();
        repository.save(notification);
        sseManager.push(userId, notification);
        return notification;
    }

    public Notification notify(UUID userId, NotificationType type, String title, String message) {
        return notify(userId, type, title, message, null);
    }

    @Transactional(readOnly = true)
    public PageResponse<NotificationDto> list(UUID userId, boolean unreadOnly, int page, int size) {
        var pageable = PageRequest.of(page, Math.min(size, 100));
        if (unreadOnly) {
            var unread = repository.findUnreadByUserId(userId);
            var slice = unread.stream().skip((long) page * size).limit(size).map(this::toDto).toList();
            long total = unread.size();
            return new PageResponse<>(slice, page, size, total, (int) Math.ceil(total / (double) size),
                    page * size + slice.size() >= total);
        }
        return PageResponse.from(repository.findByUserIdOrderByCreatedAtDesc(userId, pageable), this::toDto);
    }

    @Transactional(readOnly = true)
    public long unreadCount(UUID userId) {
        return repository.countByUserIdAndReadAtIsNull(userId);
    }

    @Transactional
    public void markRead(UUID id, UUID userId) {
        Notification notification = repository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Notification not found"));
        if (!notification.getUserId().equals(userId)) {
            throw ApiException.forbidden("Not your notification");
        }
        if (notification.getReadAt() == null) {
            notification.setReadAt(Instant.now());
        }
    }

    @Transactional
    public void markAllRead(UUID userId) {
        repository.findUnreadByUserId(userId).forEach(n -> n.setReadAt(Instant.now()));
    }

    private NotificationDto toDto(Notification n) {
        return new NotificationDto(n.getId(), n.getType(), n.getTitle(), n.getMessage(), n.getLink(), n.isRead(),
                n.getCreatedAt());
    }
}
