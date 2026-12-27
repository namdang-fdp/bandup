package com.bandup.modules.intake.api.dto;

import java.util.UUID;

/**
 * The content an item became, as its own module sees it now.
 *
 * @param state DRAFT, IN_REVIEW, PUBLISHED or ARCHIVED
 * @param revision which submission is waiting; null when none is
 * @param version grows with every edit
 */
public record IntakeContent(
        UUID contentId, String title, String state, UUID revision, int version) {}
