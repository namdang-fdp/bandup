package com.bandup.modules.community.dto.response;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** A public article in a list. Nothing in it depends on who asks. */
public record PostSummaryResponse(
        UUID id,
        @Schema(description = "The current address") String slug,
        String title,
        @Schema(description = "The beginning of the text") String excerpt,
        @Schema(types = {"object", "null"}) PostPictureResponse cover,
        String authorName,
        List<Tag> tags,
        int readingMinutes,
        Instant publishedAt,
        Instant updatedAt,
        boolean featured,
        long reactionCount,
        long commentCount) {
    @Schema(name = "PostTag")
    public record Tag(String name, String slug) {}
}
