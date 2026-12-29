package com.bandup.modules.intake.api.dto;

import java.util.UUID;

/**
 * The content an item became, as its own module sees it now.
 *
 * @param state DRAFT, IN_REVIEW, PUBLISHED or ARCHIVED
 * @param revision which submission is waiting; null when none is
 * @param version grows with every edit, and from one published version to the next
 * @param newVersion what its sender made of published content and nobody published yet, or null
 */
public record IntakeContent(
        UUID contentId,
        String title,
        String state,
        UUID revision,
        int version,
        NewVersion newVersion) {
    /**
     * @param state DRAFT or IN_REVIEW
     */
    public record NewVersion(UUID contentId, String state, int version) {}

    /** For types whose published content is not changed at the gate. */
    public IntakeContent(UUID contentId, String title, String state, UUID revision, int version) {
        this(contentId, title, state, revision, version, null);
    }
}
