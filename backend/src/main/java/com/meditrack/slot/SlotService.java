package com.meditrack.slot;

import com.meditrack.common.ApiException;
import com.meditrack.config.AppProperties;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Shared slot creation/removal for doctors and diagnostic centers. Generates
 * fixed-duration slots in the configured zone, rejects overlapping ranges and
 * protects booked slots from deletion.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SlotService {

    private final AvailabilitySlotRepository slotRepository;
    private final AppProperties properties;

    public List<SlotDto> createSlots(UUID ownerId, SlotOwnerType ownerType, LocalDate date, String startTime,
            String endTime, Integer slotMinutes) {
        LocalTime start;
        LocalTime end;
        try {
            start = LocalTime.parse(startTime);
            end = LocalTime.parse(endTime);
        } catch (java.time.format.DateTimeParseException ex) {
            throw ApiException.badRequest("Times must be in HH:mm format");
        }
        if (!end.isAfter(start)) {
            throw ApiException.badRequest("End time must be after start time");
        }
        int duration = slotMinutes == null ? 30 : slotMinutes;
        if (duration < 5 || duration > 240) {
            throw ApiException.badRequest("Slot duration must be between 5 and 240 minutes");
        }

        ZoneId zone = ZoneId.of(properties.appointment().timeZone());
        Instant now = Instant.now();
        Instant rangeStart = date.atTime(start).atZone(zone).toInstant();
        Instant rangeEnd = date.atTime(end).atZone(zone).toInstant();
        Instant from = rangeStart.isBefore(now) ? now : rangeStart;
        if (!from.isBefore(rangeEnd)) {
            throw ApiException.badRequest("The requested time range is entirely in the past");
        }

        List<AvailabilitySlot> existing = slotRepository
                .findByOwnerIdAndStartTimeBetweenOrderByStartTimeAsc(ownerId, from, rangeEnd);
        if (!existing.isEmpty()) {
            throw ApiException.conflict("Slots already exist for part of this time range");
        }

        List<AvailabilitySlot> generated = new ArrayList<>();
        Instant cursor = from;
        while (!cursor.plus(duration, ChronoUnit.MINUTES).isAfter(rangeEnd)) {
            generated.add(AvailabilitySlot.builder()
                    .ownerType(ownerType)
                    .ownerId(ownerId)
                    .startTime(cursor)
                    .endTime(cursor.plus(duration, ChronoUnit.MINUTES))
                    .status(SlotStatus.AVAILABLE)
                    .build());
            cursor = cursor.plus(duration, ChronoUnit.MINUTES);
        }
        if (generated.isEmpty()) {
            throw ApiException.badRequest("Time range is too small for the requested slot duration");
        }

        try {
            slotRepository.saveAll(generated);
        } catch (DataIntegrityViolationException ex) {
            throw ApiException.conflict("Slots already exist for this time range");
        }
        return generated.stream().map(this::toDto).toList();
    }

    @Transactional
    public void deleteSlot(UUID ownerId, SlotOwnerType ownerType, UUID slotId) {
        AvailabilitySlot slot = slotRepository.findById(slotId)
                .orElseThrow(() -> ApiException.notFound("Slot not found"));
        if (slot.getOwnerType() != ownerType || !slot.getOwnerId().equals(ownerId)) {
            throw ApiException.forbidden("This slot does not belong to you");
        }
        if (slot.getStatus() == SlotStatus.BOOKED) {
            throw ApiException.conflict("Slot is booked — cancel the appointment before removing it");
        }
        try {
            slotRepository.delete(slot);
        } catch (DataIntegrityViolationException ex) {
            throw ApiException.conflict("Slot has appointment history and cannot be deleted");
        }
    }

    public List<SlotDto> listSlots(UUID ownerId, SlotOwnerType ownerType, Instant from, Instant to,
            SlotStatus status) {
        Instant effectiveFrom = from != null ? from : Instant.now();
        Instant effectiveTo = to != null ? to : effectiveFrom.plus(30, ChronoUnit.DAYS);
        return slotRepository.findByOwnerIdAndStartTimeBetweenOrderByStartTimeAsc(ownerId, effectiveFrom, effectiveTo)
                .stream()
                .filter(s -> s.getOwnerType() == ownerType)
                .filter(s -> status == null || s.getStatus() == status)
                .map(this::toDto)
                .toList();
    }

    private SlotDto toDto(AvailabilitySlot s) {
        return new SlotDto(s.getId(), s.getStartTime(), s.getEndTime(), s.getStatus().name(), s.getOwnerId());
    }
}
