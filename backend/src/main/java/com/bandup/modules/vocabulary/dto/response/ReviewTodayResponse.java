package com.bandup.modules.vocabulary.dto.response;

import com.bandup.modules.vocabulary.enumType.ReviewDirection;

import io.swagger.v3.oas.annotations.media.Schema;

/** What one direction asks for today, in the learner's time zone. */
public record ReviewTodayResponse(
        ReviewDirection direction,
        @Schema(description = "Words to review today, new ones included") int dueCount,
        @Schema(description = "How many of them are new") int newCount,
        @Schema(description = "Due as well, but over the limit of a day, so they wait")
                long waitingCount) {}
