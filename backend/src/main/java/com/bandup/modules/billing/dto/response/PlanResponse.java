package com.bandup.modules.billing.dto.response;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record PlanResponse(
        @Schema(example = "PRO") String code,
        String name,
        @Schema(description = "For one month", example = "99000") long priceVnd,
        List<Feature> features) {

    @Schema(name = "PlanFeature")
    public record Feature(
            @Schema(example = "AI_WRITING_GRADING") String feature,
            @Schema(description = "Uses per month") int quota) {}
}
