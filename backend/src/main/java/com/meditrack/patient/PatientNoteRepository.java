package com.meditrack.patient;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PatientNoteRepository extends JpaRepository<PatientNote, UUID> {

    List<PatientNote> findByPatientIdOrderByCreatedAtDesc(UUID patientId, Pageable pageable);

    List<PatientNote> findByDoctorIdOrderByCreatedAtDesc(UUID doctorId, Pageable pageable);

    @Query("""
            select n from PatientNote n
            where n.followUpDate = :today and n.followUpReminded = false
            """)
    List<PatientNote> findDueFollowUps(@Param("today") LocalDate today);
}
