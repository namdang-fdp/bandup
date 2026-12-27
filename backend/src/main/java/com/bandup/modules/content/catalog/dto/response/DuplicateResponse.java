package com.bandup.modules.content.catalog.dto.response;

import java.util.UUID;

/**
 * Another test with some of the same questions.
 *
 * @param testId null for a test that was asked about in the same call and is not stored yet
 * @param same how many questions both have
 * @param total how many questions of the asked test could be compared
 */
public record DuplicateResponse(UUID testId, String title, int same, int total) {}
