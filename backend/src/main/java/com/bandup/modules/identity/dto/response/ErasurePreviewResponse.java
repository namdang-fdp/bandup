package com.bandup.modules.identity.dto.response;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/** What goes when this account is deleted. */
public record ErasurePreviewResponse(
        @Schema(description = "Only what there is, in the order it goes") List<Item> items,
        @Schema(description = "Orders that stay, by id alone") long orders,
        @Schema(description = "A paid plan is still running; talk about the money first")
                boolean paidPlan) {
    public record Item(
            @Schema(description = "What is counted", example = "attempts") String name,
            long amount) {}
}
