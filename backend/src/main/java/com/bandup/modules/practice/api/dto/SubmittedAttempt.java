package com.bandup.modules.practice.api.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** A submitted attempt for whoever teaches its words. Notes and scratch never leave practice. */
public record SubmittedAttempt(
        UUID id, UUID userId, UUID testId, Instant submittedAt, List<Part> parts) {
    /**
     * @param passage its letters without Markdown; null for another skill, or when the test is gone
     * @param notes how many highlights have a note
     */
    public record Part(
            String partCode, String passage, List<Word> words, int highlights, int notes) {}

    /**
     * @param start where it stands in the passage
     */
    public record Word(String text, String sentence, int start) {}
}
