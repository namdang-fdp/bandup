package com.bandup.modules.community.dto.response;

import com.bandup.modules.community.enumType.PostStatus;
import com.bandup.modules.community.enumType.PostVisibility;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** An article in the lists of authors and reviewers. */
public record MyPostResponse(
        UUID id,
        String title,
        PostStatus status,
        PostVisibility visibility,
        @Schema(description = "Whether everyone can read a version of it now") boolean published,
        @Schema(types = {"string", "null"}) String slug,
        String authorName,
        boolean featured,
        boolean commentsLocked,
        @Schema(types = {"object", "null"}) PostStepResponse lastStep,
        long viewCount,
        long reactionCount,
        long commentCount,
        Instant createdAt,
        Instant updatedAt) {}
