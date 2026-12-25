package com.bandup.modules.billing.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

public record RefundCheckResponse(
        @Schema(description = "Calendar days in Vietnam") long daysSincePaid,
        @Schema(description = "AI uses of the buyer since then, without those given back")
                long usesSincePaid,
        @Schema(description = "Within 7 days and nothing used. A refund outside it is allowed")
                boolean withinPolicy) {}
