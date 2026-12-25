package com.bandup.modules.practice.event;

import java.util.UUID;

/** Published once per grading, in the transaction that ends it. */
public record AiGradingFinishedEvent(UUID gradingId, UUID attemptId, boolean succeeded) {}
