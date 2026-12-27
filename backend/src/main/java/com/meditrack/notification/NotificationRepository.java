package com.meditrack.notification;

import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NotificationRepository extends JpaRepository<Notification, UUID> {

    Page<Notification> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);

    @Query("select n from Notification n where n.userId = :userId and n.readAt is null order by n.createdAt desc")
    List<Notification> findUnreadByUserId(@Param("userId") UUID userId);

    long countByUserIdAndReadAtIsNull(UUID userId);

    long countByReadAtIsNull();

    List<Notification> findByEmailSentFalseAndEmailAttemptsLessThan(int maxAttempts);

    void deleteByUserId(UUID userId);
}
