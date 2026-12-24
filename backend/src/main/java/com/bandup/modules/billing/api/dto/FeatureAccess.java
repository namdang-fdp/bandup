package com.bandup.modules.billing.api.dto;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

/** What one user can do with one AI feature right now. */
public record FeatureAccess(
        @Schema(example = "AI_WRITING_GRADING") String feature,
        @Schema(allowableValues = {"AVAILABLE", "EXHAUSTED", "CLAIM_REQUIRED", "LOCKED"})
                String status,
        @Schema(description = "Uses per period") int quota,
        @Schema(description = "Includes uses held by running requests") int used,
        @Schema(
                        types = {"string", "null"},
                        description = "Null when the quota never renews")
                Instant resetsAt) {
    public static final String AVAILABLE = "AVAILABLE";
    public static final String EXHAUSTED = "EXHAUSTED";
    public static final String LOCKED = "LOCKED";

    /** A free user has to claim the free AI uses first. */
    public static final String CLAIM_REQUIRED = "CLAIM_REQUIRED";
}
