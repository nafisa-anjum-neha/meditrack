package com.meditrack.access;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RecordPermissionRepository extends JpaRepository<RecordPermission, UUID> {

    @Query("""
            select case when count(p) > 0 then true else false end
            from RecordPermission p
            where p.patientId = :patientId
              and p.doctorId = :doctorId
              and p.revokedAt is null
              and (p.expiresAt is null or p.expiresAt > :now)
              and p.recordId = :recordId
            """)
    boolean existsActiveForRecord(
            @Param("patientId") UUID patientId,
            @Param("doctorId") UUID doctorId,
            @Param("recordId") UUID recordId,
            @Param("now") Instant now);

    @Query("""
            select case when count(p) > 0 then true else false end
            from RecordPermission p
            where p.patientId = :patientId
              and p.doctorId = :doctorId
              and p.revokedAt is null
              and (p.expiresAt is null or p.expiresAt > :now)
            """)
    boolean existsActiveAny(
            @Param("patientId") UUID patientId,
            @Param("doctorId") UUID doctorId,
            @Param("now") Instant now);

    @Query("""
            select p from RecordPermission p
            where p.patientId = :patientId and p.revokedAt is null
            order by p.grantedAt desc
            """)
    List<RecordPermission> findActiveByPatient(@Param("patientId") UUID patientId);

    @Query("""
            select p from RecordPermission p
            where p.doctorId = :doctorId and p.revokedAt is null
              and (p.expiresAt is null or p.expiresAt > :now)
            order by p.grantedAt desc
            """)
    List<RecordPermission> findActiveByDoctor(@Param("doctorId") UUID doctorId, @Param("now") Instant now);

    long countByPatientIdAndRevokedAtIsNull(UUID patientId);

    long countByRevokedAtIsNull();
}
