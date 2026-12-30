package com.bandup.modules.practice.event;

import java.util.UUID;

/** Feedback on single answers that was missing is asked for again. */
public record SpeakingAnswersRequestedEvent(UUID gradingId, UUID requestId) {}
