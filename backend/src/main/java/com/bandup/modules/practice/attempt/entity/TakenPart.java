package com.bandup.modules.practice.attempt.entity;

import java.time.Instant;
import java.util.UUID;

/** Query result: a part somebody handed in. */
public record TakenPart(
        UUID attemptId, UUID testId, UUID sectionId, String partCode, Instant submittedAt) {}
