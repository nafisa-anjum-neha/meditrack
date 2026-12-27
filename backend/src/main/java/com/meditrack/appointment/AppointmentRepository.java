package com.meditrack.appointment;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AppointmentRepository extends JpaRepository<Appointment, UUID> {

    /**
     * Role-scoped listing: pass the caller's id for PATIENT/DOCTOR scope, or
     * both null (admin) for the unscoped view. Slot association is joined for
     * time-range filtering and loaded lazily afterwards inside the transaction.
     * {@code from}/{@code to} are always non-null (service substitutes
     * EPOCH/9999 bounds): a {@code (? is null)} occurrence of a timestamp
     * parameter has no type context and PostgreSQL rejects the statement.
     */
    @Query("""
            select a from Appointment a
              join a.slot s
            where (:patientId is null or a.patientId = :patientId)
              and (:doctorId is null or a.doctorId = :doctorId)
              and (:status is null or a.status = :status)
              and s.startTime >= :from
              and s.startTime <= :to
            order by s.startTime desc
            """)
    Page<Appointment> search(
            @Param("patientId") UUID patientId,
            @Param("doctorId") UUID doctorId,
            @Param("status") AppointmentStatus status,
            @Param("from") Instant from,
            @Param("to") Instant to,
            Pageable pageable);

    List<Appointment> findByPatientIdAndStatus(UUID patientId, AppointmentStatus status);

    @Query("""
            select a from Appointment a
            where a.status = com.meditrack.appointment.AppointmentStatus.SCHEDULED
              and a.reminderSent = false
              and a.slot.startTime between :windowStart and :windowEnd
            """)
    List<Appointment> findDueReminders(@Param("windowStart") Instant windowStart,
            @Param("windowEnd") Instant windowEnd);

    long countByStatus(AppointmentStatus status);

    long countByDoctorIdAndStatus(UUID doctorId, AppointmentStatus status);

    long countByPatientId(UUID patientId);

    @Query("""
            select count(a) from Appointment a
            where a.slot.startTime >= :from and a.slot.startTime < :to
              and a.status <> com.meditrack.appointment.AppointmentStatus.CANCELLED
            """)
    long countBetweenExcludingCancelled(@Param("from") Instant from, @Param("to") Instant to);

    @Query("""
            select count(a) from Appointment a
            where a.slot.startTime >= :from
              and a.status <> com.meditrack.appointment.AppointmentStatus.CANCELLED
            """)
    long countFromExcludingCancelled(@Param("from") Instant from);

    @Query(value = """
            select to_char(s.start_time at time zone 'UTC', 'YYYY-MM-DD') as day, count(*) as cnt
              from appointments a
              join availability_slots s on s.id = a.slot_id
             where s.start_time >= :from
               and a.status <> 'CANCELLED'
             group by day
             order by day
            """, nativeQuery = true)
    List<Object[]> countAppointmentsByDay(@Param("from") Instant from);

    @Query("""
            select a from Appointment a join a.slot s
            where a.doctorId = :doctorId
              and a.status = com.meditrack.appointment.AppointmentStatus.SCHEDULED
              and s.startTime >= :now
            order by s.startTime asc
            """)
    List<Appointment> findUpcomingForDoctor(@Param("doctorId") UUID doctorId, @Param("now") Instant now,
            Pageable pageable);

    @Query("""
            select a from Appointment a join a.slot s
            where a.patientId = :patientId
              and a.status = com.meditrack.appointment.AppointmentStatus.SCHEDULED
              and s.startTime >= :now
            order by s.startTime asc
            """)
    List<Appointment> findUpcomingForPatient(@Param("patientId") UUID patientId, @Param("now") Instant now,
            Pageable pageable);

    @Query("""
            select count(a) from Appointment a
            where a.doctorId = :doctorId
              and a.status = com.meditrack.appointment.AppointmentStatus.SCHEDULED
              and a.slot.startTime >= :start and a.slot.startTime < :end
            """)
    long countScheduledBetween(@Param("doctorId") UUID doctorId, @Param("start") Instant start,
            @Param("end") Instant end);

    @Query("select distinct a.patientId from Appointment a where a.doctorId = :doctorId")
    List<UUID> findDistinctPatientIdsByDoctorId(@Param("doctorId") UUID doctorId);

    @Query("""
            select count(a) from Appointment a
            where a.patientId = :patientId
              and a.status = com.meditrack.appointment.AppointmentStatus.SCHEDULED
              and a.slot.startTime >= :now
            """)
    long countUpcomingForPatient(@Param("patientId") UUID patientId, @Param("now") Instant now);
}
