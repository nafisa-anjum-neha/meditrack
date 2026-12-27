package com.meditrack.slot;

import java.time.Instant;
import java.util.UUID;

public record SlotDto(UUID id, Instant startTime, Instant endTime, String status, UUID ownerId) {}
