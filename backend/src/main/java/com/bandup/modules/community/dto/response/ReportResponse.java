package com.bandup.modules.community.dto.response;

import com.bandup.modules.community.enumType.ReportReason;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** An open report, with what it is about. */
public record ReportResponse(
        UUID id,
        ReportReason reason,
        @Schema(
                        types = {"string", "null"},
                        description = "Plain text of a reader")
                String note,
        Instant createdAt,
        @Schema(description = "Who wrote what was reported") UUID authorId,
        String authorName,
        @Schema(
                        types = {"string", "null"},
                        description = "The article, also of a comment below it")
                UUID postId,
        @Schema(
                        types = {"string", "null"},
                        description = "Null while the article is not public")
                String postSlug,
        @Schema(
                        types = {"string", "null"},
                        description = "Of a comment below a test")
                UUID testId,
        @Schema(description = "Title of the article or the test") String title,
        @Schema(
                        types = {"object", "null"},
                        description = "Null when the article is reported")
                Quote comment) {
    @Schema(name = "ReportedComment")
    public record Quote(
            UUID id,
            @Schema(
                            types = {"string", "null"},
                            description = "Null while you take the test it is below as a mock exam")
                    String text) {}
}
