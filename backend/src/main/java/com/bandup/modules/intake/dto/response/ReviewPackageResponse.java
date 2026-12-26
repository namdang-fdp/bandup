package com.bandup.modules.intake.dto.response;

import com.bandup.modules.intake.enumType.ItemGroup;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record ReviewPackageResponse(
        UUID id,
        String type,
        String title,
        PackageResponse.Source source,
        @Schema(types = {"string", "null"}) String senderName,
        String tokenName,
        Instant createdAt,
        @Schema(description = "Some items are still waiting for the machine") boolean processing,
        @Schema(description = "You sent it") boolean own,
        @Schema(description = "You may publish this type, and this package is not your own")
                boolean mayPublish,
        @Schema(description = "You may take it down") boolean mayRetract,
        @Schema(description = "AI can solve items of this type again") boolean solvable,
        Samples samples,
        List<Item> items,
        @Schema(
                        types = {"object", "null"},
                        description = "The last thing done to many items at once")
                PackageActionResponse action) {
    @Schema(name = "PackageSamplesResponse", description = "What you must read before publishing")
    public record Samples(int needed, int read) {}

    @Schema(name = "ReviewPackageItemResponse")
    public record Item(
            UUID id,
            String ref,
            ItemGroup group,
            @Schema(description = "Somebody edited it after the machine looked") boolean edited,
            List<FindingResponse> findings,
            @Schema(
                            types = {"string", "null"},
                            description = "Send it back when you decide. Null when nothing waits")
                    UUID revision,
            @Schema(description = "One of your samples") boolean sample,
            @Schema(description = "You opened what waits now") boolean read,
            @Schema(description = "AI solved what waits now; its doubts are findings")
                    boolean solved,
            @Schema(
                            types = {"object", "null"},
                            description = "What it became. null when refused, or deleted since")
                    PackageResponse.Content content) {}
}
