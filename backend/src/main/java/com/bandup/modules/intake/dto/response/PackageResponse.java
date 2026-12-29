package com.bandup.modules.intake.dto.response;

import com.bandup.modules.intake.enumType.ItemState;
import com.bandup.modules.intake.enumType.SourceKind;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "SentPackageResponse")
public record PackageResponse(
        UUID id,
        String type,
        String title,
        String senderRef,
        @Schema(types = {"object", "null"}) Source source,
        boolean submit,
        Instant createdAt,
        @Schema(description = "Some items are still waiting. Ask again in a few seconds")
                boolean processing,
        List<Item> items) {
    @Schema(name = "PackageSourceResponse")
    public record Source(
            SourceKind kind, String name, @Schema(types = {"string", "null"}) String url) {}

    @Schema(name = "PackageItemResponse")
    public record Item(
            UUID id,
            String ref,
            ItemState state,
            List<FindingResponse> findings,
            @Schema(
                            types = {"object", "null"},
                            description = "What it became. null when refused, or deleted since")
                    Content content) {}

    @Schema(name = "PackageContentResponse")
    public record Content(
            UUID contentId,
            String title,
            @Schema(
                            allowableValues = {"DRAFT", "IN_REVIEW", "PUBLISHED", "ARCHIVED"},
                            description = "What it is now")
                    String state,
            @Schema(
                            types = {"object", "null"},
                            description =
                                    "Changed since by its sender, and not published yet. null when there is none")
                    NewVersion newVersion) {}

    @Schema(name = "PackageNewVersionResponse")
    public record NewVersion(
            UUID contentId, @Schema(allowableValues = {"DRAFT", "IN_REVIEW"}) String state) {}
}
