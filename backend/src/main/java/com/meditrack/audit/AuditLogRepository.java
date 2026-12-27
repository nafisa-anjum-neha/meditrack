package com.meditrack.audit;

import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuditLogRepository extends JpaRepository<AuditLog, UUID> {

    Page<AuditLog> findAllByOrderByCreatedAtDesc(Pageable pageable);

    @Query("""
            select a from AuditLog a
            where (:action is null or a.action = :action)
              and (:userId is null or a.userId = :userId)
            order by a.createdAt desc
            """)
    Page<AuditLog> search(@Param("action") String action, @Param("userId") UUID userId, Pageable pageable);

    @Query("""
            select a from AuditLog a
            where (:action is null or a.action = :action)
              and (:entityType is null or a.entityType = :entityType)
              and (:userId is null or a.userId = :userId)
            order by a.createdAt desc
            """)
    Page<AuditLog> adminSearch(@Param("action") String action,
                               @Param("entityType") String entityType,
                               @Param("userId") UUID userId,
                               Pageable pageable);
}
