package com.bandup.modules.community.dto.response;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** Who wrote a comment. Visitors learn the name only. */
public record CommentAuthorResponse(
        @Schema(
                        types = {"string", "null"},
                        description = "Null for visitors")
                UUID id,
        String displayName,
        @Schema(
                        types = {"string", "null"},
                        description = "Null for visitors, and while the public page is off")
                String handle,
        @Schema(
                        types = {"string", "null"},
                        description = "Works for five minutes. Null for visitors")
                String avatarUrl) {}
