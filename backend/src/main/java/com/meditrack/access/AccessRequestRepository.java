package com.meditrack.access;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AccessRequestRepository extends JpaRepository<AccessRequest, UUID> {

    @Query("""
            select r from AccessRequest r
            where (:status is null or r.status = :status)
              and (:patientId is null or r.patientId = :patientId)
              and (:doctorId is null or r.doctorId = :doctorId)
            order by r.requestedAt desc
            """)
    List<AccessRequest> search(
            @Param("status") AccessRequestStatus status,
            @Param("patientId") UUID patientId,
            @Param("doctorId") UUID doctorId);

    Optional<AccessRequest> findFirstByPatientIdAndDoctorIdAndStatus(
            UUID patientId, UUID doctorId, AccessRequestStatus status);

    long countByDoctorIdAndStatus(UUID doctorId, AccessRequestStatus status);

    long countByPatientIdAndStatus(UUID patientId, AccessRequestStatus status);
}
