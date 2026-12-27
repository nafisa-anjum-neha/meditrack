package com.meditrack.notification;

import com.meditrack.common.PageResponse;
import com.meditrack.security.SecurityUtils;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;
    private final SseEmitterManager sseManager;

    @GetMapping
    public PageResponse<NotificationService.NotificationDto> list(
            @RequestParam(defaultValue = "false") boolean unreadOnly,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return notificationService.list(SecurityUtils.currentUserId(), unreadOnly, page, size);
    }

    @GetMapping("/unread-count")
    public NotificationService.UnreadCountResponse unreadCount() {
        return new NotificationService.UnreadCountResponse(notificationService.unreadCount(SecurityUtils.currentUserId()));
    }

    @PostMapping("/{id}/read")
    public void markRead(@PathVariable UUID id) {
        notificationService.markRead(id, SecurityUtils.currentUserId());
    }

    @PostMapping("/read-all")
    public void markAllRead() {
        notificationService.markAllRead(SecurityUtils.currentUserId());
    }

    /** Real-time notification stream (SSE). Auth via ?token= query parameter. */
    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream() {
        return sseManager.subscribe(SecurityUtils.currentUserId());
    }
}
