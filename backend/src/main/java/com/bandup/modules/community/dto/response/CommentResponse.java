package com.bandup.modules.community.dto.response;

import com.bandup.modules.community.enumType.CommentState;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record CommentResponse(
        UUID id,
        @Schema(
                        types = {"string", "null"},
                        description = "The comment this one answers")
                UUID parentId,
        CommentState state,
        @Schema(
                        types = {"object", "null"},
                        description = "Null when nobody may see who it was")
                CommentAuthorResponse author,
        @Schema(
                        types = {"string", "null"},
                        description =
                                "Plain text. Null when DELETED, and when HIDDEN except for its author and reviewers.")
                String text,
        boolean own,
        @Schema(
                        types = {"string", "null"},
                        description = "The part of the test, below a test")
                String partCode,
        @Schema(description = "Written below another version of the test") boolean otherVersion,
        Instant createdAt,
        @Schema(types = {"string", "null"}) Instant editedAt,
        @Schema(description = "All answers the reader can see") long answerCount,
        @Schema(description = "The first of them, at most three") List<CommentResponse> answers) {}
