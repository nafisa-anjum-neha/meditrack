package com.meditrack.diagnostic;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TestBookingRepository extends JpaRepository<TestBooking, UUID> {

    @Query("""
            select b from TestBooking b join b.slot s
            where (:patientId is null or b.patientId = :patientId)
              and (:centerId is null or b.centerId = :centerId)
              and (:status is null or b.status = :status)
            order by s.startTime desc
            """)
    Page<TestBooking> search(
            @Param("patientId") UUID patientId,
            @Param("centerId") UUID centerId,
            @Param("status") TestBookingStatus status,
            Pageable pageable);

    long countByCenterIdAndStatus(UUID centerId, TestBookingStatus status);

    long countByPatientId(UUID patientId);

    long countByCenterId(UUID centerId);

    long countByTestId(UUID testId);

    long countByStatus(TestBookingStatus status);

    @Query(value = """
            select to_char(s.start_time at time zone 'UTC', 'YYYY-MM-DD') as day, count(*) as cnt
              from test_bookings b
              join availability_slots s on s.id = b.slot_id
             where s.start_time >= :from
               and b.status <> 'CANCELLED'
               and b.status <> 'REJECTED'
             group by day
             order by day
            """, nativeQuery = true)
    List<Object[]> countBookingsByDay(@Param("from") Instant from);

    @Query("""
            select coalesce(sum(t.price), 0) from TestBooking b
              join DiagnosticTest t on t.id = b.testId
            where b.centerId = :centerId
              and b.status <> com.meditrack.diagnostic.TestBookingStatus.CANCELLED
              and b.status <> com.meditrack.diagnostic.TestBookingStatus.REJECTED
            """)
    java.math.BigDecimal revenueByCenterId(@Param("centerId") UUID centerId);

    @Query("""
            select b from TestBooking b
            where b.status <> com.meditrack.diagnostic.TestBookingStatus.CANCELLED
            """)
    List<TestBooking> findAllActive();
}
