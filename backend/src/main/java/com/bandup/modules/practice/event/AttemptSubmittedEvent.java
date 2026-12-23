package com.bandup.modules.practice.event;

import java.time.Instant;
import java.util.UUID;

/** Published once per attempt, together with its listening and reading scores. */
public record AttemptSubmittedEvent(
        UUID attemptId, UUID userId, String examCode, String mode, Instant submittedAt) {}
