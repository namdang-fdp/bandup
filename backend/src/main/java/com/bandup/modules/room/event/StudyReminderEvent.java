package com.bandup.modules.room.event;

import java.time.Instant;
import java.util.UUID;

/** A room studies together in a few minutes, and this learner wanted to know. */
public record StudyReminderEvent(
        UUID id,
        UUID userId,
        UUID roomId,
        String roomName,
        UUID planId,
        String title,
        Instant startsAt) {}
