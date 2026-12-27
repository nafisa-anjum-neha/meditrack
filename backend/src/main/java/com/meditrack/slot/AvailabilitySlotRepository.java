package com.meditrack.slot;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AvailabilitySlotRepository extends JpaRepository<AvailabilitySlot, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from AvailabilitySlot s where s.id = :id")
    Optional<AvailabilitySlot> findByIdForUpdate(@Param("id") UUID id);

    List<AvailabilitySlot> findByOwnerIdAndStartTimeBetweenOrderByStartTimeAsc(
            UUID ownerId, Instant from, Instant to);

    List<AvailabilitySlot> findByOwnerIdAndStartTimeAfterOrderByStartTimeAsc(UUID ownerId, Instant after);

    long countByOwnerTypeAndOwnerIdAndStatus(SlotOwnerType ownerType, UUID ownerId, SlotStatus status);

    boolean existsByOwnerTypeAndOwnerIdAndStartTime(SlotOwnerType ownerType, UUID ownerId, Instant startTime);
}
