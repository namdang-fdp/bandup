package com.bandup.modules.room.entity;

import java.time.Instant;
import java.util.UUID;

/** One stretch of focus, without an end while it runs. */
public record FocusSpan(UUID userId, Instant startedAt, Instant endedAt) {}
