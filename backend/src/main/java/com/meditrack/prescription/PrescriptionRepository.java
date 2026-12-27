package com.meditrack.prescription;

import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PrescriptionRepository extends JpaRepository<Prescription, UUID> {

    @Query("""
            select p from Prescription p
            where (:patientId is null or p.patientId = :patientId)
              and (:doctorId is null or p.doctorId = :doctorId)
            order by p.createdAt desc
            """)
    Page<Prescription> search(
            @Param("patientId") UUID patientId,
            @Param("doctorId") UUID doctorId,
            Pageable pageable);

    Page<Prescription> findByPatientIdOrderByCreatedAtDesc(UUID patientId, Pageable pageable);

    Page<Prescription> findByDoctorIdOrderByCreatedAtDesc(UUID doctorId, Pageable pageable);

    long countByPatientId(UUID patientId);
}
