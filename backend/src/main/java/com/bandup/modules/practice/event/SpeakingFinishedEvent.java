package com.bandup.modules.practice.event;

import java.util.UUID;

/**
 * Nothing more happens to a speaking session: it was graded, or there was nothing to grade.
 * Published once for each try to grade.
 *
 * @param attemptSectionId the part of an attempt it answers, or null
 * @param graded whether it has a score
 */
public record SpeakingFinishedEvent(
        UUID sessionId, UUID userId, UUID attemptSectionId, boolean graded) {}
