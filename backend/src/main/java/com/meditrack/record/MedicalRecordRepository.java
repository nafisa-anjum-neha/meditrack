package com.meditrack.record;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MedicalRecordRepository extends JpaRepository<MedicalRecord, UUID> {

    @Query("""
            select r from MedicalRecord r
            where r.deleted = false
              and (:patientId is null or r.patientId = :patientId)
              and (:category is null or r.category = :category)
              and (:search is null
                   or lower(r.title) like lower(concat('%', cast(:search as string), '%'))
                   or lower(r.description) like lower(concat('%', cast(:search as string), '%')))
            order by r.createdAt desc
            """)
    Page<MedicalRecord> search(
            @Param("patientId") UUID patientId,
            @Param("category") RecordCategory category,
            @Param("search") String search,
            Pageable pageable);

    /** Records shared with a doctor through any active permission (ALL or specific). */
    @Query("""
            select r from MedicalRecord r
            where r.deleted = false
              and exists (
                  select p from RecordPermission p
                  where p.patientId = r.patientId
                    and p.doctorId = :doctorId
                    and p.revokedAt is null
                    and (p.expiresAt is null or p.expiresAt > :now)
                    and (p.recordId is null or p.recordId = r.id))
            order by r.createdAt desc
            """)
    Page<MedicalRecord> findSharedWithDoctor(
            @Param("doctorId") UUID doctorId, @Param("now") Instant now, Pageable pageable);

    long countByPatientIdAndDeletedFalse(UUID patientId);

    List<MedicalRecord> findByPatientIdAndDeletedFalseOrderByCreatedAtDesc(UUID patientId);
}
