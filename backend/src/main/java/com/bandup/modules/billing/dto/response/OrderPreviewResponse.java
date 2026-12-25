package com.bandup.modules.billing.dto.response;

import java.time.Instant;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/** What buying a plan right now would do. */
public record OrderPreviewResponse(
        @Schema(example = "PRO") String planCode,
        String planName,
        @Schema(example = "99000") long priceVnd,
        @Schema(description = "When the plan would end") Instant endsAt,
        @Schema(description = "Whole days left on the current plan; 0 without one") long daysLeft,
        @Schema(description = "What those days are worth on the new plan") long daysKept,
        @Schema(description = "Unused AI uses of the current paid plan that would be gone")
                List<LostUse> lostUses) {
    public record LostUse(@Schema(example = "AI_WRITING_GRADING") String feature, int left) {}
}
