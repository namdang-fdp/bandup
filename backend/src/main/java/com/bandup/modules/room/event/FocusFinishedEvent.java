package com.bandup.modules.room.event;

import java.time.Instant;
import java.util.UUID;

/**
 * A learner focused from one moment to the other, in a room or alone. Published once, some minutes
 * after the end, when the stretch is final.
 *
 * @param id of the stretch, for counting it only once
 */
public record FocusFinishedEvent(UUID id, UUID userId, Instant startedAt, Instant endedAt) {}
